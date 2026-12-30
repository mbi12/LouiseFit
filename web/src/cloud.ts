/**
 * Talking to the cloud copy.
 *
 * Every call is one of the six Postgres functions; there is no table access from
 * here at all. `fetch` is not a typo — it is the browser's, and a test hands in
 * its own.
 */

import { CLOUD, normaliseUsername } from './cloudConfig';

export interface Salts {
  kdf_salt: string;
  rc_salt: string;
}

export interface Vault {
  iv: string;
  body: string;
  wrap_pw: string;
  wrap_rc: string;
  kdf_salt: string;
  rc_salt: string;
  updated_at: string;
}

export interface SignupPayload {
  username: string;
  kdfSalt: string;
  rcSalt: string;
  sealed: string;
  wrapPw: string;
  wrapRc: string;
  auth: string;
  authRc: string;
}

export class CloudError extends Error {}

async function rpc<T>(
  fn: string,
  args: Record<string, unknown>,
  call: typeof fetch = fetch,
): Promise<T> {
  let response: Response;
  try {
    response = await call(`${CLOUD.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: CLOUD.key,
        Authorization: `Bearer ${CLOUD.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
  } catch {
    throw new CloudError('No connection. The copy will go up when you are online.');
  }

  if (response.status === 404) {
    throw new CloudError('The cloud copy service is not answering. Nothing was changed.');
  }
  if (!response.ok) {
    throw new CloudError(`The cloud refused that (${response.status}).`);
  }

  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new CloudError('The cloud answered with something unexpected.');
  }
}

export async function salts(username: string, call?: typeof fetch): Promise<Salts | null> {
  const rows = await rpc<Salts[]>('louisefit_salts', { p_username: normaliseUsername(username) }, call);
  return rows && rows.length > 0 ? rows[0] : null;
}

export async function signup(payload: SignupPayload, call?: typeof fetch): Promise<boolean> {
  return (
    (await rpc<boolean>(
      'louisefit_signup',
      {
        p_username: normaliseUsername(payload.username),
        p_kdf_salt: payload.kdfSalt,
        p_rc_salt: payload.rcSalt,
        p_iv: payload.sealed.split('.')[0],
        p_body: payload.sealed,
        p_wrap_pw: payload.wrapPw,
        p_wrap_rc: payload.wrapRc,
        p_auth: payload.auth,
        p_auth_rc: payload.authRc,
      },
      call,
    )) === true
  );
}

export async function fetchVault(username: string, call?: typeof fetch): Promise<Vault | null> {
  const rows = await rpc<Vault[]>('louisefit_fetch', { p_username: normaliseUsername(username) }, call);
  return rows && rows.length > 0 ? rows[0] : null;
}

export async function saveBody(
  username: string,
  auth: string,
  sealed: string,
  call?: typeof fetch,
): Promise<boolean> {
  return (
    (await rpc<boolean>(
      'louisefit_save',
      {
        p_username: normaliseUsername(username),
        p_auth: auth,
        p_iv: sealed.split('.')[0],
        p_body: sealed,
      },
      call,
    )) === true
  );
}

/** The recovery button's call: new salt, new wrapped key, proof is the code. */
export async function rewrap(
  username: string,
  authRc: string,
  kdfSalt: string,
  wrapPw: string,
  auth: string,
  call?: typeof fetch,
): Promise<boolean> {
  return (
    (await rpc<boolean>(
      'louisefit_rewrap',
      {
        p_username: normaliseUsername(username),
        p_auth_rc: authRc,
        p_kdf_salt: kdfSalt,
        p_wrap_pw: wrapPw,
        p_auth: auth,
      },
      call,
    )) === true
  );
}

export async function removeVault(
  username: string,
  auth: string,
  call?: typeof fetch,
): Promise<boolean> {
  return (
    (await rpc<boolean>(
      'louisefit_delete',
      { p_username: normaliseUsername(username), p_auth: auth },
      call,
    )) === true
  );
}
