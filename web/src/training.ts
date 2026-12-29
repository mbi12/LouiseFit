import { dayKey, isSameDay, startOfWeek } from './date';
import { PLAN_DAYS } from './types';
import type { Entry, PlanDay, Routine, WeekPlan, WorkoutMode } from './types';

/* ── Personal bests ──────────────────────────────────────── */

export interface RecordBest {
  value: number;
  title: string;
  date: string;
}

export interface Records {
  /** Heaviest working weight she has logged, in kg. */
  weight: RecordBest | null;
  /** Most reps in a set. */
  reps: RecordBest | null;
  /** Longest distance, in km. */
  distance: RecordBest | null;
  /** Longest single session, in minutes. */
  duration: RecordBest | null;
}

const EMPTY: Records = { weight: null, reps: null, distance: null, duration: null };

/**
 * Bests are worked out from the entries themselves, never stored. That way a
 * deleted entry stops being a record, and there is no second source of truth to
 * drift.
 */
export function recordsFor(entries: Entry[]): Records {
  const out: Records = { ...EMPTY };
  const keep = (which: keyof Records, value: number | undefined, e: Entry) => {
    if (value === undefined || !Number.isFinite(value) || value <= 0) return;
    const current = out[which];
    if (!current || value > current.value) {
      out[which] = { value, title: e.title, date: e.date };
    }
  };
  for (const e of entries) {
    if (e.kind !== 'workout') continue;
    keep('weight', e.weightKg, e);
    keep('reps', e.reps, e);
    keep('distance', e.distanceKm, e);
    keep('duration', e.minutes, e);
  }
  return out;
}

const trim = (n: number) => String(Math.round(n * 10) / 10);

/** Everything she just beat, in her words, ready for a toast. */
export function beaten(before: Records, after: Records): string[] {
  const out: string[] = [];
  const line = (label: string, a: RecordBest | null, b: RecordBest | null, unit: string) => {
    if (!a || !b) return;
    if (b.value > a.value) out.push(label.replace('{v}', `${trim(b.value)}${unit}`));
  };
  line('Heaviest set yet — {v}', before.weight, after.weight, ' kg');
  line('Most reps yet — {v}', before.reps, after.reps, '');
  line('Furthest you have gone — {v}', before.distance, after.distance, ' km');
  line('Longest session yet — {v}', before.duration, after.duration, ' min');
  return out;
}

/* ── Movement history ────────────────────────────────────── */

export interface MovementStat {
  name: string;
  sessions: number;
  totalSets: number;
  lastDate: string;
  lastSets: number;
  lastReps: number;
  lastWeightKg?: number;
  bestWeightKg?: number;
}

/**
 * What she has actually done, movement by movement, from the sessions that
 * recorded them. Built from the entries every time, oldest read last.
 */
export function movementHistory(entries: Entry[]): MovementStat[] {
  const map = new Map<string, MovementStat>();
  const sorted = [...entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
  for (const e of sorted) {
    if (e.kind !== 'workout' || !e.moves) continue;
    for (const m of e.moves) {
      const found = map.get(m.name);
      if (!found) {
        map.set(m.name, {
          name: m.name,
          sessions: 1,
          totalSets: m.sets,
          lastDate: e.date,
          lastSets: m.sets,
          lastReps: m.reps,
          lastWeightKg: m.weightKg,
          bestWeightKg: m.weightKg,
        });
        continue;
      }
      found.sessions += 1;
      found.totalSets += m.sets;
      if (m.weightKg && (!found.bestWeightKg || m.weightKg > found.bestWeightKg)) {
        found.bestWeightKg = m.weightKg;
      }
    }
  }
  return [...map.values()].sort(
    (a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name),
  );
}

/* ── Progressive overload ────────────────────────────────── */

export interface LastPerformance {
  date: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
  minutes?: number;
  distanceKm?: number;
}

/** What she did last time she logged this activity, if she has. */
export function lastPerformance(entries: Entry[], title: string): LastPerformance | null {
  let best: Entry | null = null;
  for (const e of entries) {
    if (e.kind !== 'workout' || e.title !== title) continue;
    if (!best || new Date(e.date).getTime() > new Date(best.date).getTime()) best = e;
  }
  if (!best) return null;
  return {
    date: best.date,
    sets: best.sets,
    reps: best.reps,
    weightKg: best.weightKg,
    minutes: best.minutes,
    distanceKm: best.distanceKm,
  };
}

/**
 * The next nudge: a specific number, not "push yourself". Deliberately small —
 * one rep or the next plate up — because the point is to keep going, not to
 * make her fail.
 */
export function nextTarget(last: LastPerformance | null, mode: WorkoutMode): string | null {
  if (!last) return null;
  if (mode === 'cardio') {
    if (last.distanceKm && last.minutes) {
      return `Last time ${trim(last.distanceKm)} km in ${Math.round(last.minutes)} min — same pace, a little further.`;
    }
    if (last.minutes) return `Last time ${Math.round(last.minutes)} min — add five today.`;
    return null;
  }
  const sets = last.sets ? `${last.sets} × ` : '';
  const reps = last.reps ?? 0;
  if (!reps) return null;
  const base = `Last time ${sets}${reps}${last.weightKg ? ` at ${trim(last.weightKg)} kg` : ''}`;
  if (last.weightKg) {
    return `${base} — go for ${reps + 1} reps, or ${trim(last.weightKg + 2.5)} kg.`;
  }
  return `${base} — go for ${reps + 1} today.`;
}

/* ── Routines ────────────────────────────────────────────── */

export function routineSets(routine: Routine): number {
  return routine.exercises.reduce((n, e) => n + e.sets, 0);
}

/** "3 moves · 11 sets" */
export function routineSummary(routine: Routine): string {
  const moves = routine.exercises.length;
  if (moves === 0) return 'No moves yet';
  const sets = routineSets(routine);
  return `${moves} ${moves === 1 ? 'move' : 'moves'} · ${sets} ${sets === 1 ? 'set' : 'sets'}`;
}

/** The rest she chose most often, which the live session then uses. */
export function routineRest(routine: Routine): number {
  if (routine.exercises.length === 0) return 60;
  const counts = new Map<number, number>();
  for (const e of routine.exercises) {
    counts.set(e.restSeconds, (counts.get(e.restSeconds) ?? 0) + 1);
  }
  let best = 60;
  let bestCount = -1;
  for (const [seconds, count] of counts) {
    if (count > bestCount) {
      best = seconds;
      bestCount = count;
    }
  }
  return best;
}

/* ── The week's plan ─────────────────────────────────────── */

/** 0 = Monday, to match PLAN_DAYS. */
export function planIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function planDay(d: Date): PlanDay {
  return PLAN_DAYS[planIndex(d)];
}

export function plannedRoutine(plan: WeekPlan, routines: Routine[], d: Date): Routine | null {
  const id = plan[planDay(d)];
  if (!id) return null;
  return routines.find((r) => r.id === id) ?? null;
}

/* ── The month, for the training calendar ────────────────── */

export interface CalCell {
  date: Date;
  inMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  studied: boolean;
  trained: boolean;
  /** The name of the routine she planned for that day, if any. */
  planned: string | null;
}

export interface CalMonth {
  label: string;
  weeks: CalCell[][];
}

/**
 * Six weeks of cells, Monday first, so the grid never jumps height as months
 * change. Days outside the month are dimmed, not hidden: they are how she sees
 * that a streak runs across a month boundary.
 */
export function monthGrid(opts: {
  year: number;
  month: number;
  entries: Entry[];
  plan: WeekPlan;
  routines: Routine[];
  today?: Date;
}): CalMonth {
  const { year, month, entries, plan, routines } = opts;
  const today = opts.today ?? new Date();
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);

  const studied = new Set<string>();
  const trained = new Set<string>();
  for (const e of entries) {
    const d = new Date(e.date);
    if (Number.isNaN(d.getTime())) continue;
    if (e.kind === 'study') studied.add(dayKey(d));
    else trained.add(dayKey(d));
  }

  const weeks: CalCell[][] = [];
  for (let w = 0; w < 6; w += 1) {
    const row: CalCell[] = [];
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + i);
      const key = dayKey(date);
      const routine = plannedRoutine(plan, routines, date);
      row.push({
        date,
        inMonth: date.getMonth() === month && date.getFullYear() === year,
        isToday: isSameDay(date, today),
        isFuture: date.getTime() > today.getTime() && !isSameDay(date, today),
        studied: studied.has(key),
        trained: trained.has(key),
        planned: routine ? routine.name : null,
      });
    }
    weeks.push(row);
  }

  return {
    label: first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    weeks,
  };
}
