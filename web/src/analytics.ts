/**
 * The long view: whole months rather than single weeks, and totals that only
 * count what she actually logged. Everything here is derived on the spot, so
 * deleting an entry honestly removes its totals.
 */

import { DAY_MS, addDays, startOfDay } from './date';
import type { Checkin, Entry, Habit } from './types';
import { parseDay } from './wellness';

export interface MonthBucket {
  /** yyyy-mm — stable and sortable. */
  key: string;
  /** Short month name, for a label under a bar. */
  label: string;
  start: Date;
  /** Exclusive. */
  end: Date;
  studyMinutes: number;
  workouts: number;
  moveMinutes: number;
  /** Days in the month where anything was logged. */
  activeDays: number;
  /** Days in the month with a check-in. */
  checkinDays: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The last n calendar months, oldest first, ending with the one we are in. */
export function monthKeys(n: number, now: Date = new Date()): { key: string; label: string; start: Date; end: Date }[] {
  const out: { key: string; label: string; start: Date; end: Date }[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
    out.push({ key, label: MONTHS[start.getMonth()], start, end });
  }
  return out;
}

function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function monthBuckets(
  entries: Entry[],
  checkins: Checkin[] = [],
  n = 6,
  now: Date = new Date(),
): MonthBucket[] {
  return monthKeys(n, now).map(({ key, label, start, end }) => {
    const inMonth = entries.filter((e) => {
      const t = new Date(e.date).getTime();
      return !Number.isNaN(t) && t >= start.getTime() && t < end.getTime();
    });
    const days = new Set(inMonth.map((e) => localDayKey(new Date(e.date))));
    const checked = new Set(
      checkins
        .filter((c) => c.date >= localDayKey(start) && c.date < localDayKey(end))
        .map((c) => c.date),
    );
    return {
      key,
      label,
      start,
      end,
      studyMinutes: inMonth.reduce((sum, e) => (e.kind === 'study' ? sum + (e.minutes ?? 0) : sum), 0),
      workouts: inMonth.filter((e) => e.kind === 'workout').length,
      moveMinutes: inMonth.reduce((sum, e) => (e.kind === 'workout' ? sum + (e.minutes ?? 0) : sum), 0),
      activeDays: days.size,
      checkinDays: checked.size,
    };
  });
}

/**
 * A bar's height as a percentage of the chart, clamped to the chart.
 *
 * This exists because a plain percentage is not safe here: the two series share
 * one scale, and a month with far more training than the busiest study month
 * would otherwise ask for thousands of percent. That is not a rounding problem —
 * the bar grows to thousands of pixels, leaves the card and paints a nine-pixel
 * lavender stripe down the whole screen. Clamping keeps a bar a bar.
 */
export function barPercent(value: number, peak: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(peak) || peak <= 0) return 0;
  return Math.max(2, Math.min(100, Math.round((value / peak) * 100)));
}

/** The tallest month on either series, so study and training share one scale. */
export function monthPeak(buckets: MonthBucket[]): number {
  return Math.max(1, ...buckets.map((b) => Math.max(b.studyMinutes, b.moveMinutes)));
}

/** The month with the most study, or null when nothing is logged at all. */
export function bestStudyMonth(buckets: MonthBucket[]): MonthBucket | null {
  const real = buckets.filter((b) => b.studyMinutes > 0);
  if (real.length === 0) return null;
  return real.reduce((best, b) => (b.studyMinutes > best.studyMinutes ? b : best));
}

export interface AllTime {
  sessions: number;
  studyMinutes: number;
  workouts: number;
  moveMinutes: number;
  distanceKm: number;
  activeDays: number;
  /** The first thing she ever logged, if she has logged anything. */
  firstEntry: string | null;
}

export function allTime(entries: Entry[]): AllTime {
  const study = entries.filter((e) => e.kind === 'study');
  const workouts = entries.filter((e) => e.kind === 'workout');
  const days = new Set(entries.map((e) => localDayKey(new Date(e.date))));
  const dates = entries
    .map((e) => new Date(e.date).getTime())
    .filter((t) => !Number.isNaN(t));
  return {
    sessions: entries.length,
    studyMinutes: study.reduce((s, e) => s + (e.minutes ?? 0), 0),
    workouts: workouts.length,
    moveMinutes: workouts.reduce((s, e) => s + (e.minutes ?? 0), 0),
    distanceKm: workouts.reduce((s, e) => s + (e.distanceKm ?? 0), 0),
    activeDays: days.size,
    firstEntry: dates.length > 0 ? new Date(Math.min(...dates)).toISOString() : null,
  };
}

/**
 * The longest run of consecutive days with anything logged, anywhere in her
 * history — the same definition the Home streak uses, but over all time.
 */
export function bestRunOfDays(entries: Entry[]): number {
  const keys = [...new Set(entries.map((e) => localDayKey(new Date(e.date))))].sort();
  if (keys.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < keys.length; i += 1) {
    const prev = parseDay(keys[i - 1]);
    const here = parseDay(keys[i]);
    if (!prev || !here) continue;
    const gap = Math.round((here.getTime() - prev.getTime()) / DAY_MS);
    run = gap === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

export interface HabitHistory {
  /** Weeks, oldest first, where the habit met its target. */
  weeksMet: number;
  /** Total days ticked, ever. */
  daysTicked: number;
  /** The most days ticked in any one week. */
  bestWeek: number;
}

export function habitHistory(habit: Habit): HabitHistory {
  const ticks = [...habit.ticks].sort();
  const weekStart = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
  const counts = new Map<string, number>();
  for (const t of ticks) {
    const day = parseDay(t);
    if (!day) continue;
    const key = localDayKey(weekStart(day));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let weeksMet = 0;
  let bestWeek = 0;
  for (const count of counts.values()) {
    if (count >= habit.perWeek) weeksMet += 1;
    if (count > bestWeek) bestWeek = count;
  }
  return { weeksMet, daysTicked: ticks.length, bestWeek };
}
