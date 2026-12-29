import { dayKey } from './date';

const KEY = 'louisefit:goalParty';

/** True the first time in a day that today's study has met the goal. */
export function shouldCelebrate(
  todayMinutes: number,
  goal: number,
  now = new Date(),
): boolean {
  if (goal <= 0 || todayMinutes <= 0 || todayMinutes < goal) return false;
  try {
    return localStorage.getItem(KEY) !== dayKey(now);
  } catch {
    return false;
  }
}

export function markCelebrated(now = new Date()): void {
  try {
    localStorage.setItem(KEY, dayKey(now));
  } catch {
    // Private mode: it may fire more than once. Never an error.
  }
}
