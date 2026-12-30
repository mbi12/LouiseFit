/**
 * Signing in, syncing, and getting the log back.
 *
 * She signs in once — on this phone, to switch it on; and again only if she ever
 * has to restore. After that the phone holds the data key and uploads quietly.
 * Keeping that key here is no more exposure than the log itself, which is
 * already on this phone in the clear; it is the server that never sees either.
 */

import {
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
  unwrapDataKey,
  wrapDataKey,
  b64,
} from './cloudCrypto';
import { CloudError, fetchVault, removeVault, rewrap, saveBody, signup, type Vault } from './cloud';
import { normaliseUsername } from './cloudConfig';
import type { PersistedState } from './types';

const SESSION_KEY = 'louisefit:cloud';

export interface CloudSession {
  username: string;
  /** Token the server checks before it will overwrite her row. */
  auth: string;
  /** The data key, base64, so syncing never asks for the password again. */
  dataKey: string;
  syncedAt: string | null;
}

export function readSession(): CloudSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudSession>;
    if (!parsed.username || !parsed.auth || !parsed.dataKey) return null;
    return {
      username: parsed.username,
      auth: parsed.auth,
      dataKey: parsed.dataKey,
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : null,
    };
  } catch {
    return null;
  }
}

export function writeSession(session: CloudSession | null): void {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage off: the app still works, it just cannot remember the sign-in.
  }
}

export function markSynced(session: CloudSession, at: string): CloudSession {
  const next = { ...session, syncedAt: at };
  writeSession(next);
  return next;
}

function usernameProblem(username: string): string | null {
  const name = normaliseUsername(username);
  if (name.length < 3) return 'Pick a username with at least 3 characters.';
  if (!/^[a-z0-9._-]+$/.test(name)) return 'Letters, numbers, dots and dashes only.';
  return null;
}

/**
 * Switches the cloud copy on for the first time. Returns the recovery code,
 * which is shown once and never stored anywhere — that is the point of it.
 */
export async function turnOn(
  { state, username, password }: { state: PersistedState; username: string; password: string },
  call?: typeof fetch,
): Promise<{ session: CloudSession; recoveryCode: string }> {
  const name = normaliseUsername(username);
  const problem = usernameProblem(name);
  if (problem) throw new CloudError(problem);
  const weak = passwordProblem(password);
  if (weak) throw new CloudError(weak);

  const recoveryCode = newRecoveryCode();
  const kdfSalt = b64(randomBytes(16));
  const rcSalt = b64(randomBytes(16));

  const passwordKey = await deriveKey(password, kdfSalt);
  const recoveryKey = await deriveKey(recoveryCode, rcSalt);
  const dataKey = await newDataKey();

  const wrapPw = await wrapDataKey(passwordKey.key, dataKey);
  const wrapRc = await wrapDataKey(recoveryKey.key, dataKey);
  const sealed = await encryptLog(dataKey, JSON.stringify(state));

  const created = await signup(
    {
      username: name,
      kdfSalt,
      rcSalt,
      sealed,
      wrapPw,
      wrapRc,
      auth: passwordKey.auth,
      authRc: recoveryKey.auth,
    },
    call,
  );
  if (!created) {
    throw new CloudError(
      'That username is already taken. If it is yours, sign in instead — or pick another name.',
    );
  }

  const session: CloudSession = {
    username: name,
    auth: passwordKey.auth,
    dataKey: await exportDataKey(dataKey),
    syncedAt: new Date().toISOString(),
  };
  writeSession(session);
  return { session, recoveryCode };
}

/** Uploads the current log. Called a few seconds after anything changes. */
export async function push(
  state: PersistedState,
  session: CloudSession,
  call?: typeof fetch,
): Promise<CloudSession> {
  const dataKey = await importDataKey(session.dataKey);
  const sealed = await encryptLog(dataKey, JSON.stringify(state));
  const ok = await saveBody(session.username, session.auth, sealed, call);
  if (!ok) {
    throw new CloudError(
      'The cloud copy would not accept this phone any more — the password may have been changed.',
    );
  }
  return markSynced(session, new Date().toISOString());
}

/** A row that came back without its parts cannot be trusted to fail politely. */
function intact(vault: Vault): void {
  if (!vault.kdf_salt || !vault.rc_salt || !vault.iv || !vault.body || !vault.wrap_pw || !vault.wrap_rc) {
    throw new CloudError('That cloud copy has been damaged. Nothing on this phone was changed.');
  }
}

/** Signing in on a phone that has nothing: username, password, everything back. */
export async function signIn(
  { username, password }: { username: string; password: string },
  call?: typeof fetch,
): Promise<{ state: PersistedState; session: CloudSession }> {
  const name = normaliseUsername(username);
  const vault = await fetchVault(name, call);
  if (!vault) throw new CloudError('There is no cloud copy under that username.');
  intact(vault);

  const passwordKey = await deriveKey(password, vault.kdf_salt);
  let dataKey;
  try {
    dataKey = await unwrapDataKey(passwordKey.key, vault.wrap_pw);
  } catch {
    throw new CloudError('That password does not open this copy.');
  }

  let state: PersistedState;
  try {
    state = JSON.parse(await decryptLog(dataKey, vault.body)) as PersistedState;
  } catch {
    throw new CloudError('The copy opened, but the contents were unreadable.');
  }

  const session: CloudSession = {
    username: name,
    auth: passwordKey.auth,
    dataKey: await exportDataKey(dataKey),
    syncedAt: vault.updated_at ?? new Date().toISOString(),
  };
  writeSession(session);
  return { state, session };
}

/**
 * The password-recovery button. Her recovery code unwraps the same data key, so
 * a new password can be set without an email and without anyone at the server
 * ever being able to read the log.
 */
export async function recoverAccount(
  { username, code, newPassword }: { username: string; code: string; newPassword: string },
  call?: typeof fetch,
): Promise<{ state: PersistedState; session: CloudSession }> {
  const name = normaliseUsername(username);
  const weak = passwordProblem(newPassword);
  if (weak) throw new CloudError(weak);

  const vault = await fetchVault(name, call);
  if (!vault) throw new CloudError('There is no cloud copy under that username.');

  const recoveryKey = await deriveKey(tidyCode(code), vault.rc_salt);
  let dataKey;
  try {
    dataKey = await unwrapDataKey(recoveryKey.key, vault.wrap_rc);
  } catch {
    throw new CloudError('That recovery code does not open this copy.');
  }

  const kdfSalt = b64(randomBytes(16));
  const passwordKey = await deriveKey(newPassword, kdfSalt);
  const wrapPw = await wrapDataKey(passwordKey.key, dataKey);
  const ok = await rewrap(name, recoveryKey.auth, kdfSalt, wrapPw, passwordKey.auth, call);
  if (!ok) throw new CloudError('The cloud refused the new password. Nothing was changed.');

  let state: PersistedState;
  try {
    state = JSON.parse(await decryptLog(dataKey, vault.body)) as PersistedState;
  } catch {
    throw new CloudError('The copy opened, but the contents were unreadable.');
  }

  const session: CloudSession = {
    username: name,
    auth: passwordKey.auth,
    dataKey: await exportDataKey(dataKey),
    syncedAt: new Date().toISOString(),
  };
  writeSession(session);
  return { state, session };
}

/**
 * Turning it off deletes the row, not just the sign-in — an old copy that she
 * cannot reach is a copy that can still leak.
 */
export async function turnOff(session: CloudSession, call?: typeof fetch): Promise<void> {
  const gone = await removeVault(session.username, session.auth, call);
  writeSession(null);
  if (!gone) {
    throw new CloudError('The copy on this phone is off, but the cloud copy could not be deleted.');
  }
}
