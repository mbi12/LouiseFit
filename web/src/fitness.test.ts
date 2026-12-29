import { describe, expect, it } from 'vitest';
import type { Entry } from './types';
import {
  estimateCalories,
  goalProgress,
  heaviestSet,
  metFor,
  totalDistance,
  totalSets,
  weeklyTrend,
} from './fitness';

const entry = (over: Partial<Entry>): Entry => ({
  id: Math.random().toString(36),
  kind: 'workout',
  title: 'Running',
  date: new Date(2026, 2, 2, 12).toISOString(),
  ...over,
});

describe('goals', () => {
  it('never exceeds a full bar, and knows when it is met', () => {
    expect(goalProgress(2, 4)).toMatchObject({ done: 2, target: 4, fraction: 0.5, met: false });
    expect(goalProgress(6, 4)).toMatchObject({ fraction: 1, met: true });
  });

  it('treats a zero target as no target, not as an instant win', () => {
    expect(goalProgress(3, 0)).toMatchObject({ fraction: 0, met: false });
  });

  it('ignores negative numbers', () => {
    expect(goalProgress(-2, 4).done).toBe(0);
  });
});

describe('calorie estimate', () => {
  it('gives nothing without a weight', () => {
    expect(estimateCalories({ activity: 'Running', minutes: 30 })).toBeNull();
    expect(estimateCalories({ activity: 'Running', minutes: 30, weightKg: 0 })).toBeNull();
  });

  it('rounds to five and stays plausible for a 60 kg person', () => {
    // Running 30 min at MET 9.8, 60 kg -> ~309 kcal.
    const kcal = estimateCalories({ activity: 'Running', minutes: 30, weightKg: 60 });
    expect(kcal).not.toBeNull();
    expect(kcal! % 5).toBe(0);
    expect(kcal!).toBeGreaterThan(250);
    expect(kcal!).toBeLessThan(400);
  });

  it('puts walking below running for the same time', () => {
    const walk = estimateCalories({ activity: 'Walking', minutes: 30, weightKg: 60 })!;
    const run = estimateCalories({ activity: 'Running', minutes: 30, weightKg: 60 })!;
    expect(walk).toBeLessThan(run);
  });

  it('falls back for an activity it does not know', () => {
    expect(metFor('Underwater hockey')).toBe(5);
    expect(estimateCalories({ activity: 'Underwater hockey', minutes: 30, weightKg: 60 })).toBe(160);
  });
});

describe('trends', () => {
  const now = new Date(2026, 2, 11, 12); // a Wednesday

  it('gives one point per week, oldest first, the last one this week', () => {
    const points = weeklyTrend([], 8, totalSets, now);
    expect(points).toHaveLength(8);
    expect(points[7].isToday).toBe(true);
    expect(points[0].isToday).toBe(false);
  });

  it('buckets a value into the week it happened in', () => {
    const points = weeklyTrend(
      [entry({ weightKg: 40, date: new Date(2026, 2, 10, 9).toISOString() })],
      3,
      heaviestSet,
      now,
    );
    expect(points[2].value).toBe(40);
    expect(points[0].value).toBe(0);
  });

  it('sums sets and distance, and takes the heaviest set', () => {
    const week = [
      entry({ sets: 3, distanceKm: 3, weightKg: 20 }),
      entry({ sets: 4, distanceKm: 2.5, weightKg: 32.5 }),
      { id: 's', kind: 'study' as const, title: 'Maths', date: '2026-03-01T10:00:00.000Z', minutes: 50 },
    ];
    expect(totalSets(week)).toBe(7);
    expect(totalDistance(week)).toBe(5.5);
    expect(heaviestSet(week)).toBe(32.5);
  });
});
