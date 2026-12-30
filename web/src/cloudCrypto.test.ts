import { describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import {
  b64,
  decryptLog,
  deriveKey,
  encryptLog,
  exportDataKey,
  importDataKey,
  newDataKey,
  newRecoveryCode,
  passwordProblem,
  randomBytes,
  tidyCode,
  unb64,
  unwrapDataKey,
  wrapDataKey,
} from './cloudCrypto';

/**
 * Everything the cloud copy promises rests on these few operations, so they are
 * tested against the real WebCrypto rather than a stand-in: a key that opens
 * someone else's log, or a password that opens the wrong one, would be the end
 * of the promise.
 */

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const salt = () => b64(randomBytes(16));

describe('the recovery code', () => {
  it('is twenty characters in four readable groups', () => {
    const code = newRecoveryCode();
    expect(code).toMatch(/^[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}$/);
    expect(code.replace(/-/g, '')).toHaveLength(20);
    // No O/0 or I/1 to misread off a piece of paper.
    expect(code).not.toMatch(/[O0I1]/);
  });

  it('is different every time', () => {
    const codes = new Set(Array.from({ length: 200 }, () => newRecoveryCode()));
    expect(codes.size).toBe(200);
  });

  it('forgives how it is typed back in', () => {
    const code = newRecoveryCode();
    expect(tidyCode(code.toLowerCase())).toBe(code);
    expect(tidyCode(` ${code.replace(/-/g, ' ')} `)).toBe(code);
    expect(tidyCode(code.replace(/-/g, ''))).toBe(code);
  });
});

describe('the password rules', () => {
  it('refuses short and digits-only passwords, and nothing else', () => {
    expect(passwordProblem('short')).toMatch(/10 characters/);
    expect(passwordProblem('1234567890123')).toMatch(/letters/);
    expect(passwordProblem('elephant-cup')).toBeNull();
  });
});

describe('the keys', () => {
  it('wraps the data key and opens it again with the same password', async () => {
    const s = salt();
    const { key } = await deriveKey('correct horse battery', s);
    const dataKey = await newDataKey();

    const wrapped = await wrapDataKey(key, dataKey);
    const reopened = await unwrapDataKey(key, wrapped);

    const sealed = await encryptLog(dataKey, '{"entries":[1]}');
    expect(await decryptLog(reopened, sealed)).toBe('{"entries":[1]}');
  });

  it('does not open with the wrong password', async () => {
    const s = salt();
    const { key } = await deriveKey('correct horse battery', s);
    const dataKey = await newDataKey();
    const wrapped = await wrapDataKey(key, dataKey);

    const wrong = await deriveKey('incorrect horse battery', s);
    await expect(unwrapDataKey(wrong.key, wrapped)).rejects.toBeTruthy();
  });

  it('does not open with the right password but the wrong salt', async () => {
    const dataKey = await newDataKey();
    const wrapped = await wrapDataKey((await deriveKey('same password', salt())).key, dataKey);
    const elsewhere = await deriveKey('same password', salt());
    await expect(unwrapDataKey(elsewhere.key, wrapped)).rejects.toBeTruthy();
  });

  it('gives the same auth token for the same password and salt, and a different one otherwise', async () => {
    const s = salt();
    const a = await deriveKey('shared secret 1', s);
    const b = await deriveKey('shared secret 1', s);
    const c = await deriveKey('shared secret 2', s);
    expect(a.auth).toBe(b.auth);
    expect(a.auth).not.toBe(c.auth);
    // A one-way token, 32 bytes of SHA-256 — the database can check a key
    // without ever holding one.
    expect(a.auth).toHaveLength(44);
    expect(a.auth).not.toContain('shared');
  });

  it('survives a trip through base64', async () => {
    const dataKey = await newDataKey();
    const again = await importDataKey(await exportDataKey(dataKey));
    expect(await decryptLog(again, await encryptLog(dataKey, 'hello'))).toBe('hello');
  });
});

describe('base64', () => {
  it('round-trips bytes exactly, including high values', () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 200, 255]);
    expect(Array.from(unb64(b64(bytes)))).toEqual([0, 1, 127, 128, 200, 255]);
  });
});
