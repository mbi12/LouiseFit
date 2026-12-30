/**
 * Coming back.
 *
 * An app that sulks when you leave is an app you stop opening. If she has been
 * away a few days, Home says one true, kind thing and offers the smallest step —
 * never a broken streak, never a red number, never a count of what she owes.
 */

import { dayKey, startOfDay } from './date';
import type { Entry } from './types';

export interface SoftReturn {
  /** Whole days since the last thing she logged. */
  days: number;
  heading: string;
  body: string;
}

/** Days since her last entry, or null when she has never logged anything. */
export function daysAway(entries: Entry[], now: Date): number | null {
  if (entries.length === 0) return null;

  let latest = -Infinity;
  for (const entry of entries) {
    const at = new Date(entry.date).getTime();
    if (Number.isFinite(at) && at > latest) latest = at;
  }
  if (latest === -Infinity) return null;

  const today = startOfDay(now).getTime();
  const last = startOfDay(new Date(latest)).getTime();
  return Math.max(0, Math.round((today - last) / 86_400_000));
}

/**
 * The card worth showing, or null. Two quiet days is a weekend, not a gap, so it
 * waits until the third.
 */
export function softReturn(entries: Entry[], now: Date): SoftReturn | null {
  const days = daysAway(entries, now);
  if (days === null || days < 3) return null;

  return {
    days,
    heading: 'Nothing is broken',
    body:
      days === 3
        ? 'Three quiet days. That is allowed. Ten minutes today and you are back in it — nothing was lost.'
        : `${days} quiet days. Nothing to make up, nothing to explain. Ten minutes today and you are back in it.`,
  };
}

/** True when the day she is on already has something logged. */
export function loggedToday(entries: Entry[], now: Date): boolean {
  const today = dayKey(now);
  return entries.some((entry) => dayKey(new Date(entry.date)) === today);
}
