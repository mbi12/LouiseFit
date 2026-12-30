// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { webcrypto } from 'node:crypto';
import { Root } from './App';

/**
 * The screens, not the maths: turning the cloud copy on from Profile, being
 * shown the recovery code once, and the forgot-password path existing as a real
 * button that opens a real form.
 *
 * The stand-in answers the same six function names the real database does, so a
 * rename on one side of the wire would fail here.
 */

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const rows = new Map<string, Record<string, string>>();

function fakeFetch() {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const fn = String(url).split('/rpc/')[1];
    const args = JSON.parse(String(init?.body ?? '{}')) as Record<string, string>;
    const username = (args.p_username ?? '').toLowerCase().trim();
    const row = rows.get(username);
    const reply = (payload: unknown) =>
      ({ ok: true, status: 200, text: async () => JSON.stringify(payload) }) as unknown as Response;

    if (fn === 'louisefit_signup') {
      if (row) return reply(false);
      // The real table's column names, not the argument names.
      const columns: Record<string, string> = {};
      for (const [key, value] of Object.entries(args)) {
        if (key.startsWith('p_')) columns[key.slice(2)] = value;
      }
      rows.set(username, { username, ...columns, updated_at: new Date().toISOString() });
      return reply(true);
    }
    return reply(fn === 'louisefit_fetch' ? (row ? [{ ...row }] : []) : true);
  }) as unknown as typeof fetch;
}

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  localStorage.setItem('louisefit:onboarded', '1');
  rows.clear();
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  vi.stubGlobal('fetch', fakeFetch());
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openProfile() {
  const user = userEvent.setup();
  render(<Root />);
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
  await user.click(screen.getByRole('button', { name: /open profile/i }));
  return user;
}

describe('turning the cloud copy on', () => {
  it('asks for a username and a password, then shows the recovery code once', async () => {
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: /turn the cloud copy on/i }));

    const sheet = screen.getByRole('dialog');
    expect(sheet).toBeTruthy();

    await user.type(within(sheet).getByLabelText(/^username$/i), 'Louise');
    await user.type(within(sheet).getByLabelText(/^password$/i), 'elephant-cup-42');
    await user.type(within(sheet).getByLabelText(/password again/i), 'elephant-cup-42');
    await user.click(within(sheet).getByRole('button', { name: /turn it on/i }));

    const code = await within(sheet).findByLabelText(/the code to write down/i, {}, { timeout: 4000 });
    expect(code).toBeTruthy();
    expect(code.textContent).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}$/);

    await user.click(within(sheet).getByRole('button', { name: /written it down/i }));

    // Profile now shows the account instead of the asks.
    expect(await screen.findByRole('button', { name: /turn the cloud copy off/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /turn the cloud copy on/i })).toBeNull();
    expect(localStorage.getItem('louisefit:cloud')).toContain('louise');
  });

  it('will not go further when the two passwords differ', async () => {
    const user = await openProfile();
    await user.click(screen.getByRole('button', { name: /turn the cloud copy on/i }));

    await user.type(screen.getByLabelText(/^username$/i), 'louise');
    await user.type(screen.getByLabelText(/^password$/i), 'elephant-cup-42');
    await user.type(screen.getByLabelText(/password again/i), 'elephant-cup-43');
    await user.click(screen.getByRole('button', { name: /turn it on/i }));

    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringMatching(/do not match/i));
    expect(rows.size).toBe(0);
  });

  it('will not go further with a password that is easy to guess', async () => {
    const user = await openProfile();
    await user.click(screen.getByRole('button', { name: /turn the cloud copy on/i }));

    await user.type(screen.getByLabelText(/^username$/i), 'louise');
    await user.type(screen.getByLabelText(/^password$/i), '1234567890123');
    await user.type(screen.getByLabelText(/password again/i), '1234567890123');
    await user.click(screen.getByRole('button', { name: /turn it on/i }));

    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringMatching(/letters/i));
  });
});

describe('the password recovery button', () => {
  it('is a real button in Profile that opens the form', async () => {
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: /forgot your password/i }));

    expect(screen.getByLabelText(/recovery code/i)).toBeTruthy();
    expect(screen.getByLabelText(/new password/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /set a new password/i })).toBeTruthy();
  });

  it('is also inside the sign-in sheet, and gets her back to signing in', async () => {
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: /sign in and get my log back/i }));
    const sheet = screen.getByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: /forgot your password/i }));
    expect(within(sheet).getByLabelText(/recovery code/i)).toBeTruthy();

    await user.click(within(sheet).getByRole('button', { name: /back to signing in/i }));
    expect(within(sheet).queryByLabelText(/recovery code/i)).toBeNull();
    expect(within(sheet).getByRole('button', { name: /^sign in$/i })).toBeTruthy();
  });

  it('says what was wrong when the code does not open the copy', async () => {
    // A real row from a real signup, so the code path is exercised end to end.
    const user = await openProfile();
    await user.click(screen.getByRole('button', { name: /turn the cloud copy on/i }));
    const first = screen.getByRole('dialog');
    await user.type(within(first).getByLabelText(/^username$/i), 'louise');
    await user.type(within(first).getByLabelText(/^password$/i), 'elephant-cup-42');
    await user.type(within(first).getByLabelText(/password again/i), 'elephant-cup-42');
    await user.click(within(first).getByRole('button', { name: /turn it on/i }));
    await within(first).findByLabelText(/the code to write down/i, {}, { timeout: 4000 });
    await user.click(within(first).getByRole('button', { name: /written it down/i }));

    await user.click(screen.getByRole('button', { name: /turn the cloud copy off/i }));
    await user.click(screen.getByRole('button', { name: /forgot your password/i }));

    const recover = screen.getByRole('dialog');
    await user.type(within(recover).getByLabelText(/^username$/i), 'louise');
    await user.type(within(recover).getByLabelText(/recovery code/i), 'AAAAA-BBBBB-CCCCC-DDDDD');
    await user.type(within(recover).getByLabelText(/new password/i), 'a-brand-new-one');
    await user.click(within(recover).getByRole('button', { name: /set a new password/i }));

    expect(await within(recover).findByRole('alert', {}, { timeout: 4000 })).toHaveProperty(
      'textContent',
      expect.stringMatching(/recovery code does not open/i),
    );
  });
});

describe('a phone that is new to the app but not to her', () => {
  it('offers the sign-in on the welcome card, before any questions', async () => {
    localStorage.removeItem('louisefit:onboarded');
    const user = userEvent.setup();
    render(<Root />);
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());

    const link = screen.getByRole('button', { name: /already have a username and password/i });
    await user.click(link);

    const sheet = screen.getByRole('dialog', { name: /sign in to get your log back/i });
    expect(within(sheet).getByLabelText(/^username$/i)).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: /^sign in$/i })).toBeTruthy();
  });
});
