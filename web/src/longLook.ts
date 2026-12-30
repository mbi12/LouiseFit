/**
 * The long look.
 *
 * A single week is easy to judge and easy to be discouraged by. This is the
 * other view: every week since her first session, side by side, with the totals
 * that only exist because she kept going. All of it counted from her own
 * entries — nothing is estimated, nothing is projected.
 */

import { addDays, formatFullDate, startOfWeek } from './date';
import { studyMinutes, workoutCount } from './logic';
import type { Entry } from './types';

export interface LongLookWeek {
  /** The Monday it starts on, as yyyy-mm-dd. */
  start: string;
  /** "12 Oct" — short enough to sit under a thin bar. */
  label: string;
  minutes: number;
}

export interface LongLook {
  firstDate: string;
  /** "29 December 2026", spelled out. */
  firstLabel: string;
  /** Study sessions she actually sat through. */
  sessions: number;
  minutes: number;
  workouts: number;
  /** Oldest to newest, ending with the week she is in. */
  weeks: LongLookWeek[];
  /** Her best week so far, or null when every week is empty. */
  best: { label: string; minutes: number } | null;
  /** Whole days between her first session and today. */
  days: number;
}

/** How many weeks of bars fit before they stop being readable. */
export const MAX_WEEKS = 26;

/* Spelled here rather than by the phone's locale: the app's words are English,
   and a label under a bar has to be the same width on every device. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

export function longLook(entries: Entry[], now: Date = new Date(), maxWeeks = MAX_WEEKS): LongLook | null {
  const dated = entries
    .map((entry) => ({ entry, at: new Date(entry.date) }))
    .filter(({ at }) => Number.isFinite(at.getTime()));
  if (dated.length === 0) return null;

  const first = dated.reduce((a, b) => (a.at <= b.at ? a : b)).at;
  const thisWeek = startOfWeek(now);

  // Oldest first, ending with the week she is in — but never starting before
  // her first session, so the chart does not open with empty months.
  const firstWeek = startOfWeek(first);
  const weeks: LongLookWeek[] = [];
  for (let i = maxWeeks - 1; i >= 0; i -= 1) {
    const start = addDays(thisWeek, -7 * i);
    if (start < firstWeek) continue;
    const range = { start, end: addDays(start, 7) };
    weeks.push({ start: start.toISOString().slice(0, 10), label: short(start), minutes: studyMinutes(entries, range) });
  }

  const everything = { start: addDays(firstWeek, -1), end: addDays(thisWeek, 7) };
  const bestWeek = weeks.reduce<LongLookWeek | null>(
    (best, week) => (week.minutes > 0 && (!best || week.minutes > best.minutes) ? week : best),
    null,
  );

  return {
    firstDate: first.toISOString().slice(0, 10),
    firstLabel: formatFullDate(first),
    sessions: dated.filter(({ entry }) => entry.kind === 'study' && (entry.minutes ?? 0) > 0).length,
    minutes: studyMinutes(entries, everything),
    workouts: workoutCount(entries, everything),
    weeks,
    best: bestWeek ? { label: bestWeek.label, minutes: bestWeek.minutes } : null,
    days: Math.max(0, Math.round((now.getTime() - first.getTime()) / 86_400_000)),
  };
}
