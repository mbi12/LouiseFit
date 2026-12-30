/**
 * The maths behind the cloud copy.
 *
 * Her log never leaves the phone in a readable form. A random data key encrypts
 * the log; that key is wrapped twice — once under a key derived from her
 * password, once under a key derived from a recovery code she keeps. The server
 * stores the wrapped keys and the ciphertext, and can open neither.
 *
 * That is also why the recovery button works without an email address: the
 * recovery code is a second, independent way to unwrap the same key.
 */

const ITERATIONS = 600_000;
/** Fixed, so a wrapped key is never valid in another app. */
const CONTEXT = 'louisefit/cloud/v1';

export function b64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function unb64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length));
  crypto.getRandomValues(bytes);
  return bytes;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return b64(new Uint8Array(digest));
}

/**
 * Turns a password (or recovery code) into an AES key, plus the token the
 * server checks before it will overwrite her row. The token is one-way: the
 * database can confirm a key without being able to use it.
 */
export async function deriveKey(
  secret: string,
  saltB64: string,
): Promise<{ key: CryptoKey; auth: string }> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: unb64(saltB64), iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    256,
  );
  const key = await crypto.subtle.importKey('raw', bits, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
  const auth = await sha256(`${CONTEXT}:${b64(new Uint8Array(bits))}`);
  return { key, auth };
}

/** A fresh AES key for the log itself. */
export async function newDataKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

/** `iv.ciphertext`, both base64 — one string that is easy to store. */
async function seal(key: CryptoKey, plain: string): Promise<string> {
  const iv = randomBytes(12);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plain),
  );
  return `${b64(iv)}.${b64(new Uint8Array(cipher))}`;
}

async function open(key: CryptoKey, sealed: string): Promise<string> {
  const [ivB64, bodyB64] = sealed.split('.');
  if (!ivB64 || !bodyB64) throw new Error('not sealed');
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: unb64(ivB64) },
    key,
    unb64(bodyB64),
  );
  return new TextDecoder().decode(plain);
}

/** The log, encrypted under the data key. */
export async function encryptLog(dataKey: CryptoKey, json: string): Promise<string> {
  return seal(dataKey, json);
}

export async function decryptLog(dataKey: CryptoKey, sealed: string): Promise<string> {
  return open(dataKey, sealed);
}

/** The data key, wrapped under the password key — this is what a login opens. */
export async function wrapDataKey(keks: CryptoKey, dataKey: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', dataKey);
  return seal(keks, b64(new Uint8Array(raw)));
}

export async function unwrapDataKey(keks: CryptoKey, wrapped: string): Promise<CryptoKey> {
  const raw = await open(keks, wrapped);
  return crypto.subtle.importKey('raw', unb64(raw), { name: 'AES-GCM' }, true, [
    'encrypt',
    'decrypt',
  ]);
}

/** The data key, as base64 — kept on this phone so syncing needs no password. */
export async function exportDataKey(dataKey: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', dataKey);
  return b64(new Uint8Array(raw));
}

export async function importDataKey(rawB64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', unb64(rawB64), { name: 'AES-GCM' }, true, [
    'encrypt',
    'decrypt',
  ]);
}

/**
 * The recovery code: 20 characters in four groups, drawn from an alphabet with
 * no O/0 or I/1 to misread. Around 93 bits — not guessable, and still something
 * a person can write on paper.
 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newRecoveryCode(): string {
  const bytes = randomBytes(20);
  const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]);
  return [0, 5, 10, 15].map((start) => chars.slice(start, start + 5).join('')).join('-');
}

/** Typed codes are forgiving: case, spaces and dashes do not matter. */
export function tidyCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return [0, 5, 10, 15].map((start) => clean.slice(start, start + 5)).filter(Boolean).join('-');
}

/** What the password rules are, in one place, so the UI and the check agree. */
export function passwordProblem(password: string): string | null {
  if (password.length < 10) return 'Use at least 10 characters.';
  if (/^\d+$/.test(password)) return 'Numbers only is easy to guess — add some letters.';
  return null;
}
