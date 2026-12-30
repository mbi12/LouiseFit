// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { readSession, recoverAccount, signIn, turnOff, turnOn, push } from './cloudSession';
import { emptyState } from './storage';
import type { PersistedState } from './types';

/**
 * The whole round trip, against a stand-in that behaves like the six Postgres
 * functions: she turns it on, uses the app, loses the phone, signs in, and — in
 * the other case — forgets the password and comes back with the recovery code.
 *
 * The stand-in is deliberately strict about what it accepts, so a client that
 * stopped sending the auth token would fail here rather than at her expense.
 */

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

interface Row {
  username: string;
  kdf_salt: string;
  rc_salt: string;
  iv: string;
  body: string;
  wrap_pw: string;
  wrap_rc: string;
  auth: string;
  auth_rc: string;
  updated_at: string;
}

function fakeServer() {
  const rows = new Map<string, Row>();
  const calls: string[] = [];

  const reply = (payload: unknown) =>
    ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(payload),
    }) as unknown as Response;

  const call = (async (url: string, init?: RequestInit) => {
    const fn = String(url).split('/rpc/')[1];
    calls.push(fn);
    const args = JSON.parse(String(init?.body ?? '{}')) as Record<string, string>;
    const username = (args.p_username ?? '').toLowerCase().trim();
    const row = rows.get(username);

    switch (fn) {
      case 'louisefit_salts':
        return reply(row ? [{ kdf_salt: row.kdf_salt, rc_salt: row.rc_salt }] : []);
      case 'louisefit_signup':
        if (row) return reply(false);
        rows.set(username, {
          username,
          kdf_salt: args.p_kdf_salt,
          rc_salt: args.p_rc_salt,
          iv: args.p_iv,
          body: args.p_body,
          wrap_pw: args.p_wrap_pw,
          wrap_rc: args.p_wrap_rc,
          auth: args.p_auth,
          auth_rc: args.p_auth_rc,
          updated_at: new Date().toISOString(),
        });
        return reply(true);
      case 'louisefit_fetch':
        return reply(row ? [{ ...row }] : []);
      case 'louisefit_save':
        if (!row || row.auth !== args.p_auth) return reply(false);
        row.iv = args.p_iv;
        row.body = args.p_body;
        row.updated_at = new Date().toISOString();
        return reply(true);
      case 'louisefit_rewrap':
        if (!row || row.auth_rc !== args.p_auth_rc) return reply(false);
        row.kdf_salt = args.p_kdf_salt;
        row.wrap_pw = args.p_wrap_pw;
        row.auth = args.p_auth;
        return reply(true);
      case 'louisefit_delete':
        if (!row || row.auth !== args.p_auth) return reply(false);
        rows.delete(username);
        return reply(true);
      default:
        return reply(null);
    }
  }) as unknown as typeof fetch;

  return { call, rows, calls };
}

function stateWith(ids: string[]): PersistedState {
  const base = emptyState();
  return {
    ...base,
    entries: ids.map((id, i) => ({
      id,
      kind: 'study' as const,
      title: 'Mathematics',
      date: new Date(2026, 11, 20 + i, 9, 0).toISOString(),
      minutes: 25,
    })),
  };
}

beforeEach(() => {
  localStorage.clear();
});

describe('turning it on', () => {
  it('signs her in once and hands back a recovery code', async () => {
    const server = fakeServer();
    const { session, recoveryCode } = await turnOn(
      { state: stateWith(['a']), username: 'Louise', password: 'elephant-cup-42' },
      server.call,
    );

    expect(session.username).toBe('louise');
    expect(recoveryCode).toMatch(/^[A-Z2-9]{5}-/);
    expect(readSession()?.username).toBe('louise');
    // The row holds ciphertext, never an entry title in the clear.
    const row = server.rows.get('louise')!;
    expect(row.body).not.toContain('Mathematics');
    expect(row.body).toContain('.');
  });

  it('refuses a weak password before it touches the network', async () => {
    const server = fakeServer();
    await expect(
      turnOn({ state: stateWith(['a']), username: 'louise', password: 'short' }, server.call),
    ).rejects.toThrow(/10 characters/);
    expect(server.calls).toHaveLength(0);
  });

  it('says so plainly when the username is taken', async () => {
    const server = fakeServer();
    await turnOn({ state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' }, server.call);
    await expect(
      turnOn({ state: stateWith(['b']), username: 'louise', password: 'another-good-one', }, server.call),
    ).rejects.toThrow(/already taken/i);
  });
});

describe('using the app, then losing the phone', () => {
  it('uploads quietly, and every entry is there after signing in elsewhere', async () => {
    const server = fakeServer();
    const { session, recoveryCode } = await turnOn(
      { state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );

    const later = stateWith(['a', 'b']);
    await push(later, session, server.call);

    // A different phone: nothing here, no session, just the two credentials.
    localStorage.clear();
    const { state, session: fresh } = await signIn(
      { username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );

    expect(state.entries.map((e) => e.id)).toEqual(['a', 'b']);
    expect(fresh.auth).toBe(session.auth);
    expect(readSession()?.username).toBe('louise');
    expect(recoveryCode).toBeTruthy();
  });

  it('will not open with the wrong password', async () => {
    const server = fakeServer();
    await turnOn({ state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' }, server.call);
    await expect(
      signIn({ username: 'louise', password: 'not-the-password' }, server.call),
    ).rejects.toThrow(/does not open this copy/i);
  });

  it('says there is nothing under a username it has never seen', async () => {
    const server = fakeServer();
    await expect(signIn({ username: 'nobody', password: 'anything-at-all' }, server.call)).rejects.toThrow(
      /no cloud copy/i,
    );
  });

  it('needs the right token to overwrite the copy', async () => {
    const server = fakeServer();
    const { session } = await turnOn(
      { state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );
    await expect(push(stateWith(['x']), { ...session, auth: 'forged' }, server.call)).rejects.toThrow(
      /would not accept/i,
    );
  });
});

describe('forgetting the password', () => {
  it('sets a new one with the recovery code, and the log comes back', async () => {
    const server = fakeServer();
    const { recoveryCode } = await turnOn(
      { state: stateWith(['a', 'b']), username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );
    await push(stateWith(['a', 'b', 'c']), readSession()!, server.call);

    localStorage.clear();
    const { state, session } = await recoverAccount(
      // Typed back the way a person types: lower case, spaces for dashes.
      { username: 'Louise', code: recoveryCode.toLowerCase().replace(/-/g, ' '), newPassword: 'a-brand-new-one' },
      server.call,
    );

    expect(state.entries.map((e) => e.id)).toEqual(['a', 'b', 'c']);
    expect(readSession()?.auth).toBe(session.auth);

    // The old password is dead, the new one works, from scratch.
    localStorage.clear();
    await expect(
      signIn({ username: 'louise', password: 'elephant-cup-42' }, server.call),
    ).rejects.toThrow(/does not open/i);
    const back = await signIn({ username: 'louise', password: 'a-brand-new-one' }, server.call);
    expect(back.state.entries.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('refuses the wrong recovery code and changes nothing', async () => {
    const server = fakeServer();
    await turnOn({ state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' }, server.call);
    const before = { ...server.rows.get('louise')! };

    await expect(
      recoverAccount(
        { username: 'louise', code: 'AAAAA-BBBBB-CCCCC-DDDDD', newPassword: 'a-brand-new-one' },
        server.call,
      ),
    ).rejects.toThrow(/recovery code does not open/i);

    expect(server.rows.get('louise')).toEqual(before);
    // The original password still works.
    const still = await signIn({ username: 'louise', password: 'elephant-cup-42' }, server.call);
    expect(still.state.entries.map((e) => e.id)).toEqual(['a']);
  });

  it('still applies the password rules on the new password', async () => {
    const server = fakeServer();
    const { recoveryCode } = await turnOn(
      { state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );
    await expect(
      recoverAccount({ username: 'louise', code: recoveryCode, newPassword: '12345' }, server.call),
    ).rejects.toThrow(/10 characters/);
  });
});

describe('turning it off', () => {
  it('deletes the cloud copy and forgets the sign-in', async () => {
    const server = fakeServer();
    const { session } = await turnOn(
      { state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );
    await turnOff(session, server.call);

    expect(server.rows.size).toBe(0);
    expect(readSession()).toBeNull();
    await expect(signIn({ username: 'louise', password: 'elephant-cup-42' }, server.call)).rejects.toThrow(
      /no cloud copy/i,
    );
  });

  it('reports the truth when the row could not be deleted', async () => {
    const server = fakeServer();
    const { session } = await turnOn(
      { state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' },
      server.call,
    );
    await expect(turnOff({ ...session, auth: 'forged' }, server.call)).rejects.toThrow(/could not be deleted/i);
    expect(readSession()).toBeNull();
    expect(server.rows.size).toBe(1);
  });
});

describe('a phone with no connection', () => {
  it('says so, rather than claiming the copy went up', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch;

    await expect(
      turnOn({ state: stateWith(['a']), username: 'louise', password: 'elephant-cup-42' }, offline),
    ).rejects.toThrow(/No connection/i);
    expect(readSession()).toBeNull();
  });
});
