import { addDays, startOfWeek, DAY_MS } from './date';
import type { Entry } from './types';

/* ── Goals ───────────────────────────────────────────────── */

export interface GoalProgress {
  done: number;
  target: number;
  /** 0–1, clamped. */
  fraction: number;
  met: boolean;
}

export function goalProgress(done: number, target: number): GoalProgress {
  const safeTarget = Math.max(0, target);
  const safeDone = Math.max(0, done);
  return {
    done: safeDone,
    target: safeTarget,
    fraction: safeTarget === 0 ? 0 : Math.min(1, safeDone / safeTarget),
    met: safeTarget > 0 && safeDone >= safeTarget,
  };
}

/* ── Calorie estimate ────────────────────────────────────── */

/**
 * MET values, roughly: how many times harder than sitting still. They are
 * population averages, so the output is an estimate and is always labelled as
 * one. There is no attempt to guess body composition or effort.
 */
const MET: Record<string, number> = {
  running: 9.8,
  'easy run': 7.5,
  'tempo run': 9,
  'interval run': 11,
  walking: 3.5,
  cycling: 6.8,
  bike: 6.8,
  row: 7,
  rowing: 7,
  skipping: 11,
  'stair climb': 8.8,
  dance: 5.5,
  netball: 7,
  football: 8,
  yoga: 2.5,
  mobility: 2.5,
  'strength training': 5,
  pilates: 3,
  swimming: 7,
};

const FALLBACK_MET = 5;

export function metFor(activity: string): number {
  return MET[activity.trim().toLowerCase()] ?? FALLBACK_MET;
}

/**
 * kcal ≈ MET × 3.5 × kg / 200 × minutes. Null when there is no weight on file:
 * a made-up body weight would make a made-up number look measured.
 */
export function estimateCalories(opts: {
  activity: string;
  minutes: number;
  weightKg?: number;
}): number | null {
  const { activity, minutes, weightKg } = opts;
  if (!weightKg || weightKg < 25 || minutes <= 0) return null;
  const met = metFor(activity);
  const kcal = (met * 3.5 * weightKg) / 200 * minutes;
  // Round to the nearest 5: anything finer claims precision this does not have.
  return Math.max(5, Math.round(kcal / 5) * 5);
}

/* ── Trends ──────────────────────────────────────────────── */

export interface TrendPoint {
  label: string;
  value: number;
  isToday: boolean;
}

/**
 * One point per week, Monday-based, oldest first. `pick` decides what the week
 * is worth — the heaviest set, the total distance, the workout count.
 */
export function weeklyTrend(
  entries: Entry[],
  weeks: number,
  pick: (entries: Entry[]) => number,
  now: Date = new Date(),
): TrendPoint[] {
  const thisWeek = startOfWeek(now);
  const out: TrendPoint[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(thisWeek, -i * 7);
    const end = new Date(start.getTime() + 7 * DAY_MS);
    const inWeek = entries.filter((e) => {
      const t = new Date(e.date).getTime();
      return t >= start.getTime() && t < end.getTime();
    });
    out.push({
      label: start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
      value: pick(inWeek),
      isToday: i === 0,
    });
  }
  return out;
}

/** The heaviest working weight she lifted that week, or 0. */
export function heaviestSet(entries: Entry[]): number {
  return entries.reduce(
    (best, e) => (e.kind === 'workout' && e.weightKg ? Math.max(best, e.weightKg) : best),
    0,
  );
}

/** Total kilometres logged that week (any cardio entry with a distance). */
export function totalDistance(entries: Entry[]): number {
  const km = entries.reduce(
    (sum, e) => (e.kind === 'workout' && e.distanceKm ? sum + e.distanceKm : sum),
    0,
  );
  return Math.round(km * 10) / 10;
}

/** Total sets ticked that week. */
export function totalSets(entries: Entry[]): number {
  return entries.reduce((sum, e) => (e.kind === 'workout' && e.sets ? sum + e.sets : sum), 0);
}

export function theWeek(now: Date = new Date()): { start: Date; end: Date } {
  const start = startOfWeek(now);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
}

export function inWeek(iso: string, now: Date = new Date()): boolean {
  const t = new Date(iso).getTime();
  const { start, end } = theWeek(now);
  return t >= start.getTime() && t < end.getTime();
}
