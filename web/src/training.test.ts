import { describe, expect, it } from 'vitest';
import type { Entry, Routine } from './types';
import {
  beaten,
  movementHistory,
  lastPerformance,
  monthGrid,
  nextTarget,
  plannedRoutine,
  recordsFor,
  routineRest,
  routineSets,
  routineSummary,
} from './training';

const entry = (over: Partial<Entry>): Entry => ({
  id: over.id ?? Math.random().toString(36),
  kind: 'workout',
  title: over.title ?? 'Strength training',
  date: over.date ?? '2026-03-02T10:00:00.000Z',
  ...over,
});

const routine: Routine = {
  id: 'r1',
  name: 'Glutes & Legs',
  activity: 'Strength training',
  mode: 'strength',
  exercises: [
    { name: 'Hip thrust', sets: 4, reps: 12, weightKg: 40, restSeconds: 90 },
    { name: 'Squat', sets: 3, reps: 8, restSeconds: 90 },
    { name: 'Calf raise', sets: 3, reps: 15, restSeconds: 45 },
  ],
};

describe('personal bests', () => {
  it('is empty with no workouts', () => {
    expect(recordsFor([])).toEqual({ weight: null, reps: null, distance: null, duration: null });
  });

  it('ignores study entries and zero weights', () => {
    const records = recordsFor([
      { id: 'a', kind: 'study', title: 'Maths', date: '2026-03-02T10:00:00.000Z', minutes: 300 },
      entry({ id: 'b', weightKg: 0, reps: 3 }),
    ]);
    expect(records.weight).toBeNull();
    expect(records.reps?.value).toBe(3);
    expect(records.duration).toBeNull();
  });

  it('keeps the heaviest, longest and furthest', () => {
    const records = recordsFor([
      entry({ id: '1', weightKg: 20, reps: 12, distanceKm: 3, minutes: 30 }),
      entry({ id: '2', weightKg: 30, reps: 8, distanceKm: 5, minutes: 45 }),
    ]);
    expect(records.weight?.value).toBe(30);
    expect(records.reps?.value).toBe(12);
    expect(records.distance?.value).toBe(5);
    expect(records.duration?.value).toBe(45);
  });

  it('only reports what actually improved', () => {
    const before = recordsFor([entry({ weightKg: 20, reps: 12 })]);
    const same = beaten(before, recordsFor([entry({ weightKg: 20, reps: 12 })]));
    expect(same).toEqual([]);

    const after = recordsFor([entry({ weightKg: 20, reps: 12 }), entry({ weightKg: 25, reps: 10 })]);
    expect(beaten(before, after)).toEqual(['Heaviest set yet — 25 kg']);
  });

  it('says nothing when there was no previous best', () => {
    const empty = recordsFor([]);
    expect(beaten(empty, recordsFor([entry({ weightKg: 20 })]))).toEqual([]);
  });
});

describe('progressive overload', () => {
  it('finds the most recent session for that activity only', () => {
    const entries = [
      entry({ title: 'Running', date: '2026-03-05T10:00:00.000Z', minutes: 25 }),
      entry({ title: 'Running', date: '2026-03-01T10:00:00.000Z', minutes: 40 }),
      entry({ title: 'Squat club', date: '2026-03-09T10:00:00.000Z', minutes: 5 }),
    ];
    expect(lastPerformance(entries, 'Running')?.minutes).toBe(25);
    expect(lastPerformance(entries, 'Yoga')).toBeNull();
  });

  it('asks for one more rep, not a heroic jump', () => {
    expect(
      nextTarget({ date: '', sets: 3, reps: 12, weightKg: 20 }, 'strength'),
    ).toBe('Last time 3 × 12 at 20 kg — go for 13 reps, or 22.5 kg.');
    expect(nextTarget({ date: '', sets: 3, reps: 12 }, 'strength')).toBe(
      'Last time 3 × 12 — go for 13 today.',
    );
  });

  it('asks for pace or five more minutes on cardio', () => {
    expect(nextTarget({ date: '', minutes: 30, distanceKm: 5 }, 'cardio')).toBe(
      'Last time 5 km in 30 min — same pace, a little further.',
    );
    expect(nextTarget({ date: '', minutes: 30 }, 'cardio')).toBe(
      'Last time 30 min — add five today.',
    );
  });

  it('says nothing on a first ever session', () => {
    expect(nextTarget(null, 'strength')).toBeNull();
  });
});

describe('routines', () => {
  it('counts the sets she will actually do', () => {
    expect(routineSets(routine)).toBe(10);
    expect(routineSummary(routine)).toBe('3 moves · 10 sets');
  });

  it('uses the rest she chose most often', () => {
    expect(routineRest(routine)).toBe(90);
    expect(routineRest({ ...routine, exercises: [] })).toBe(60);
  });

  it('plans a routine onto the right weekday', () => {
    // 2026-03-02 is a Monday.
    const monday = new Date(2026, 2, 2, 12);
    expect(plannedRoutine({ mon: 'r1' }, [routine], monday)?.name).toBe('Glutes & Legs');
    expect(plannedRoutine({ tue: 'r1' }, [routine], monday)).toBeNull();
    expect(plannedRoutine({ mon: 'gone' }, [routine], monday)).toBeNull();
  });
});

describe('month grid', () => {
  const grid = monthGrid({
    year: 2026,
    month: 2, // March
    entries: [
      entry({ date: '2026-03-03T09:00:00.000Z', minutes: 30 }),
      { id: 'x', kind: 'study', title: 'Maths', date: '2026-03-04T09:00:00.000Z', minutes: 45 },
    ],
    plan: { mon: 'r1' },
    routines: [routine],
    today: new Date(2026, 2, 10, 12),
  });

  it('is six Monday-first weeks', () => {
    expect(grid.weeks).toHaveLength(6);
    expect(grid.weeks.every((w) => w.length === 7)).toBe(true);
    expect(grid.weeks[0][0].date.getDay()).toBe(1);
  });

  it('marks trained, studied, planned and today', () => {
    const cells = grid.weeks.flat();
    const studied = cells.find((c) => c.date.getDate() === 4 && c.inMonth);
    const trained = cells.find((c) => c.date.getDate() === 3 && c.inMonth);
    const today = cells.find((c) => c.isToday);
    expect(studied?.studied).toBe(true);
    expect(trained?.trained).toBe(true);
    expect(today?.date.getDate()).toBe(10);
    // Six Mondays fall inside the six-week grid, including the two that belong
    // to the neighbouring months — the plan shows there too.
    expect(cells.filter((c) => c.planned).length).toBe(6);
  });

  it('dims the days that belong to another month', () => {
    const cells = grid.weeks.flat();
    expect(cells.some((c) => !c.inMonth)).toBe(true);
    expect(cells.every((c) => c.inMonth || !c.planned || c.planned === 'Glutes & Legs')).toBe(true);
  });
});

describe('movement history', () => {
  it('counts sessions and keeps the most recent numbers', () => {
    const stats = movementHistory([
      entry({
        date: '2026-03-02T10:00:00.000Z',
        moves: [
          { name: 'Hip thrust', sets: 4, reps: 12, weightKg: 40 },
          { name: 'Squat', sets: 3, reps: 8, weightKg: 30 },
        ],
      }),
      entry({
        date: '2026-03-09T10:00:00.000Z',
        moves: [{ name: 'Hip thrust', sets: 4, reps: 10, weightKg: 45 }],
      }),
    ]);
    const hip = stats.find((s) => s.name === 'Hip thrust')!;
    expect(hip.sessions).toBe(2);
    expect(hip.totalSets).toBe(8);
    expect(hip.lastReps).toBe(10);
    expect(hip.lastWeightKg).toBe(45);
    expect(hip.bestWeightKg).toBe(45);
    expect(stats[0].name).toBe('Hip thrust');
  });

  it('ignores entries without movements', () => {
    expect(movementHistory([entry({ sets: 3, reps: 10 })])).toEqual([]);
  });
});
