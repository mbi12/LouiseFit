/**
 * Whether the welcome questions have been answered, kept beside the state rather
 * than inside it: an app that already holds her log still gets asked once, and a
 * state file restored from a backup cannot silently swallow the questions.
 *
 * One flag, no personal data. Cleared with everything else by "clear all data",
 * which is the point: an empty app should introduce itself again.
 */
const KEY = 'louisefit:onboarded';

export function hasOnboarded(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // Private mode: ask every open rather than crash.
    return false;
  }
}

export function markOnboarded(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Private mode: the questions come back next time. Harmless.
  }
}

/** The key, so the privacy card can name it without guessing. */
export const ONBOARDING_KEY = KEY;

/** Forget that she answered, so the questions come back on the next open. */
export function clearOnboarded(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to do: without storage the questions were asked on every open anyway.
  }
}
