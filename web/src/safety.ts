/**
 * Keeping her log alive.
 *
 * There is no server: the entries live in this browser. That is the point of the
 * app, and it is also its one fragility — so the app keeps more than one copy of
 * it, on the device, without her having to think about it.
 *
 * What this can and cannot do, honestly:
 *  - It survives a bad write, a failed save, a corrupted key, a broken upgrade:
 *    there is always an older copy to come back to.
 *  - It asks the browser for persistent storage, so the entry is less likely to
 *    be evicted when the phone runs out of room.
 *  - It cannot survive her clearing Safari's website data or changing phones.
 *    Only a copy off the phone does that, which is what the backup button is
 *    for — and why the app nags about it.
 *
 * Deleting her data on purpose removes every one of these keys (clearState
 * deletes everything under `louisefit:`), so nothing she deleted ever comes
 * back from a copy.
 */

import { dayKey } from './date';
import type { PersistedState } from './types';

const MIRROR_KEY = 'louisefit:state:backup';
/** One copy per day, three days kept. */
const SLOTS = [
  'louisefit:state:copy1',
  'louisefit:state:copy2',
  'louisefit:state:copy3',
] as const;
/** Whatever was on disk before an upgrade touched it. */
const PRE_MIGRATION_KEY = 'louisefit:state:premigration';

export interface Copy {
  at: string;
  version: number;
  state: unknown;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Out of room: drop this copy rather than break the save that matters.
    return false;
  }
}

/**
 * Called after every save. The mirror follows the current state; the dated
 * slots move once a day, so a bug that starts writing rubbish today cannot
 * reach yesterday's copy.
 */
export function keepCopy(state: PersistedState, now: Date = new Date()): void {
  const at = now.toISOString();
  const payload: Copy = { at, version: state.version, state };

  let serialised: string;
  try {
    serialised = JSON.stringify(payload);
  } catch {
    return;
  }

  write(MIRROR_KEY, serialised);

  const today = dayKey(now);
  const newest = read(SLOTS[0]);
  let newestDay: string | null = null;
  if (newest) {
    try {
      const parsed = JSON.parse(newest) as Copy;
      newestDay = dayKey(new Date(parsed.at));
    } catch {
      newestDay = null;
    }
  }
  if (newestDay === today) return;

  // Shift the older days along, oldest falling off the end.
  for (let i = SLOTS.length - 1; i > 0; i -= 1) {
    const previous = read(SLOTS[i - 1]);
    if (previous) write(SLOTS[i], previous);
  }
  write(SLOTS[0], serialised);
}

/**
 * The best copy still on the device — the mirror first, then the dated ones,
 * newest first. Anything unreadable is skipped rather than thrown on.
 */
export function recoverCopy(): Copy | null {
  for (const key of [MIRROR_KEY, ...SLOTS, PRE_MIGRATION_KEY]) {
    const raw = read(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as Partial<Copy>;
      if (!parsed || typeof parsed !== 'object' || !parsed.state) continue;
      return {
        at: typeof parsed.at === 'string' ? parsed.at : new Date(0).toISOString(),
        version: typeof parsed.version === 'number' ? parsed.version : 0,
        state: parsed.state,
      };
    } catch {
      // A half-written key: try the next one.
    }
  }
  return null;
}

/** Keeps the exact bytes an upgrade was about to rewrite. */
export function keepPreMigration(rawText: string, version: unknown): void {
  try {
    write(
      PRE_MIGRATION_KEY,
      JSON.stringify({ at: new Date().toISOString(), version: Number(version) || 0, state: JSON.parse(rawText) }),
    );
  } catch {
    // Unreadable to begin with: there is nothing worth keeping.
  }
}

/**
 * Asks the browser to stop treating this data as disposable. iOS support is
 * patchy, so the answer is reported rather than assumed.
 */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** How many dated copies exist — used by the test, and by nothing else. */
export function copyCount(): number {
  return SLOTS.filter((key) => read(key) !== null).length;
}
