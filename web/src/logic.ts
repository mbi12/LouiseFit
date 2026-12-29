import {
  DAY_MS,
  addDays,
  dayKey,
  inRange,
  startOfDay,
  startOfWeek,
  weekdayShort,
  type Range,
} from './date';
import type { Entry, EntryDraft, TimerState } from './types';

/** Study minutes logged inside a range. Date-scoped — this is the fix for the all-time totals bug. */
export function studyMinutes(entries: Entry[], range: Range): number {
  return entries.reduce((sum, e) => {
    if (e.kind !== 'study') return sum;
    return inRange(new Date(e.date), range) ? sum + (e.minutes ?? 0) : sum;
  }, 0);
}

export function workoutCount(entries: Entry[], range: Range): number {
  return entries.reduce(
    (n, e) =>
      e.kind === 'workout' && inRange(new Date(e.date), range) ? n + 1 : n,
    0,
  );
}

/** Cardio + strength volume is not comparable, so sports show count plus minutes moved. */
export function workoutMinutes(entries: Entry[], range: Range): number {
  return entries.reduce((sum, e) => {
    if (e.kind !== 'workout') return sum;
    if (!inRange(new Date(e.date), range)) return sum;
    return sum + (e.minutes ?? 0);
  }, 0);
}

export interface DayBucket {
  date: Date;
  label: string;
  studyMin: number;
  workouts: number;
  isToday: boolean;
}

export function dayBuckets(entries: Entry[], weekStart: Date, today: Date = new Date()): DayBucket[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(startOfDay(weekStart), i);
    const range = { start: date, end: addDays(date, 1) };
    return {
      date,
      label: weekdayShort(date),
      studyMin: studyMinutes(entries, range),
      workouts: workoutCount(entries, range),
      isToday:
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate(),
    };
  });
}

export function entriesInRange(entries: Entry[], range: Range): Entry[] {
  return entries
    .filter((e) => inRange(new Date(e.date), range))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function recentEntries(entries: Entry[], limit = 4): Entry[] {
  return [...entries]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
}

export function goalFraction(minutes: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min(1, Math.max(0, minutes / goal));
}

export function timerElapsedMs(timer: TimerState, now: number): number {
  if (!timer.running || timer.startedAt === null) return Math.max(0, timer.accumulatedMs);
  return Math.max(0, timer.accumulatedMs + (now - timer.startedAt));
}

export function timerIsActive(timer: TimerState): boolean {
  return timer.running || timer.accumulatedMs > 0;
}

/**
 * Builds a study entry from a finished timer session.
 * Returns null when there is nothing worth logging, which is what stops
 * a double-tap on "Finish" from writing two sessions.
 */
export function sessionFromTimer(
  timer: TimerState,
  now: number,
  id: string,
): Entry | null {
  const elapsed = timerElapsedMs(timer, now);
  if (elapsed < 5_000) return null;
  return {
    id,
    kind: 'study',
    title: timer.subject,
    date: new Date(now).toISOString(),
    minutes: Math.max(1, Math.round(elapsed / 60_000)),
  };
}

export function draftToEntry(draft: EntryDraft, id: string, date: Date = new Date()): Entry {
  return { id, date: date.toISOString(), ...draft };
}

/** Returns an error string, or null when the draft is valid. */
export function validateDraft(draft: EntryDraft): string | null {
  if (!draft.title.trim()) return 'Pick a subject or activity first.';
  if (draft.kind === 'study') {
    const m = draft.minutes ?? 0;
    if (!Number.isFinite(m) || m < 1) return 'Study time must be at least 1 minute.';
    if (m > 720) return 'That is over 12 hours — check the duration.';
    return null;
  }
  if (draft.minutes !== undefined) {
    const m = draft.minutes;
    if (!Number.isFinite(m) || m < 1) return 'Duration must be at least 1 minute.';
    if (m > 600) return 'That is over 10 hours — check the duration.';
    if (draft.distanceKm !== undefined && (draft.distanceKm < 0 || draft.distanceKm > 200)) {
      return 'Distance looks wrong.';
    }
    return null;
  }
  const sets = draft.sets ?? 0;
  const reps = draft.reps ?? 0;
  if (sets < 1) return 'Add at least one set.';
  if (sets > 50) return 'That is a lot of sets — double-check.';
  if (reps < 1) return 'Add at least one rep.';
  if (reps > 200) return 'That is a lot of reps — double-check.';
  return null;
}

export function summaryLine(entry: Entry): string {
  if (entry.kind === 'study') return `${entry.minutes ?? 0} min focus`;
  const parts: string[] = [];
  if (entry.sets && entry.reps) {
    const weight = entry.weightKg ? ` · ${Math.round(entry.weightKg * 10) / 10} kg` : '';
    parts.push(`${entry.sets} × ${entry.reps}${weight}`);
  }
  if (entry.minutes) parts.push(`${entry.minutes} min`);
  if (entry.distanceKm) parts.push(`${entry.distanceKm} km`);
  return parts.join(' · ') || 'Logged';
}

/* ── Momentum ────────────────────────────────────────────── */

export interface Streaks {
  /** Days in a row up to today. Yesterday still counts until today is logged. */
  current: number;
  /** The longest run she has ever had. */
  best: number;
}

/** A day counts if anything at all was logged on it. */
function activeDayKeys(entries: Entry[]): Set<string> {
  const keys = new Set<string>();
  for (const e of entries) {
    const d = new Date(e.date);
    if (!Number.isNaN(d.getTime())) keys.add(dayKey(d));
  }
  return keys;
}

export function streaks(entries: Entry[], now: Date = new Date()): Streaks {
  const keys = activeDayKeys(entries);
  if (keys.size === 0) return { current: 0, best: 0 };

  // Today stretching back: if today is still empty, the run she is on is the
  // one that ended yesterday — showing 0 at 9am would be a lie.
  let current = 0;
  let cursor = keys.has(dayKey(now)) ? now : addDays(now, -1);
  while (keys.has(dayKey(cursor))) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  // Best: walk every active day in order and count consecutive ones.
  const days = [...keys]
    .map((k) => {
      const [y, m, d] = k.split('-').map(Number);
      return new Date(y, m - 1, d);
    })
    .sort((a, b) => a.getTime() - b.getTime());

  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i += 1) {
    const gap = Math.round((days[i].getTime() - days[i - 1].getTime()) / DAY_MS);
    run = gap === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }

  return { current, best: Math.max(best, current) };
}

/** Minutes per kilometre, as a runner would say it. */
export function formatPace(minutes: number, km: number): string {
  if (!(minutes > 0) || !(km > 0)) return '';
  const perKm = minutes / km;
  const whole = Math.floor(perKm);
  const secs = Math.round((perKm - whole) * 60);
  const carry = secs === 60 ? 1 : 0;
  return `${whole + carry}:${String((secs + carry) % 60).padStart(2, '0')} /km`;
}

/** Logged-on days in the last `weeks` full weeks, oldest first (for the bars). */
export function weekBuckets(entries: Entry[], weeks: number, now: Date = new Date()) {
  const out: { label: string; value: number; workouts: number; isToday: boolean }[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(startOfWeek(now), -7 * i);
    const end = addDays(start, 7);
    const range = { start, end };
    const minutes = studyMinutes(entries, range);
    out.push({
      label: i === 0 ? 'Now' : `−${i}`,
      value: minutes,
      workouts: workoutCount(entries, range),
      isToday: i === 0,
    });
  }
  return out;
}
