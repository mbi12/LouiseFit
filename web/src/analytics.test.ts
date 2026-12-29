import { describe, expect, it } from 'vitest';
import type { Checkin, Entry, Habit } from './types';
import {
  allTime,
  barPercent,
  bestRunOfDays,
  bestStudyMonth,
  habitHistory,
  monthBuckets,
  monthKeys,
  monthPeak,
} from './analytics';

const entry = (iso: string, over: Partial<Entry> = {}): Entry => ({
  id: `${iso}-${over.id ?? ''}`,
  kind: 'study',
  title: 'Maths',
  date: iso,
  minutes: 30,
  ...over,
});

describe('month keys', () => {
  it('walks back across a year boundary', () => {
    const keys = monthKeys(3, new Date(2026, 0, 15));
    expect(keys.map((k) => k.key)).toEqual(['2025-11', '2025-12', '2026-01']);
    expect(keys.map((k) => k.label)).toEqual(['Nov', 'Dec', 'Jan']);
  });
});

describe('month buckets', () => {
  const entries = [
    entry(new Date(2026, 4, 2, 10).toISOString(), { id: 'a', minutes: 60 }),
    entry(new Date(2026, 4, 2, 18).toISOString(), { id: 'b', minutes: 30 }),
    entry(new Date(2026, 4, 5, 10).toISOString(), { id: 'c', kind: 'workout', minutes: 45, distanceKm: 6 }),
    entry(new Date(2026, 2, 5, 10).toISOString(), { id: 'd', minutes: 20 }),
    entry(new Date(2025, 11, 31, 10).toISOString(), { id: 'e', minutes: 500 }),
  ];
  const checkins: Checkin[] = [
    { id: '2026-05-02', date: '2026-05-02', mood: 4, createdAt: '2026-05-02T09:00:00.000Z' },
    { id: '2026-05-05', date: '2026-05-05', water: 3, createdAt: '2026-05-05T09:00:00.000Z' },
    { id: '2026-03-01', date: '2026-03-01', mood: 3, createdAt: '2026-03-01T09:00:00.000Z' },
  ];

  it('sums the right month, and only that month', () => {
    const buckets = monthBuckets(entries, checkins, 6, new Date(2026, 4, 13));
    expect(buckets).toHaveLength(6);
    const may = buckets[5];
    expect(may.key).toBe('2026-05');
    expect(may.studyMinutes).toBe(90);
    expect(may.workouts).toBe(1);
    expect(may.moveMinutes).toBe(45);
    expect(may.activeDays).toBe(2);
    expect(may.checkinDays).toBe(2);

    const mar = buckets[3];
    expect(mar.key).toBe('2026-03');
    expect(mar.studyMinutes).toBe(20);
    expect(mar.checkinDays).toBe(1);

    // Six months back from May is December, so the 500 minute December session
    // is inside this window.
    expect(buckets[0].key).toBe('2025-12');
    expect(buckets.reduce((sum, b) => sum + b.studyMinutes, 0)).toBe(610);

    // Four months back starts in February, and December drops out.
    const shorter = monthBuckets(entries, checkins, 4, new Date(2026, 4, 13));
    expect(shorter.map((b) => b.key)).toEqual(['2026-02', '2026-03', '2026-04', '2026-05']);
    expect(shorter.reduce((sum, b) => sum + b.studyMinutes, 0)).toBe(110);
  });

  it('picks the biggest study month, and says nothing when there is none', () => {
    const buckets = monthBuckets(entries, checkins, 6, new Date(2026, 4, 13));
    expect(bestStudyMonth(buckets)?.key).toBe('2025-12');
    expect(bestStudyMonth(monthBuckets(entries, checkins, 4, new Date(2026, 4, 13)))?.key).toBe(
      '2026-05',
    );
    expect(bestStudyMonth(monthBuckets([], [], 6, new Date(2026, 4, 13)))).toBeNull();
  });
});

describe('all time', () => {
  it('adds up everything and finds the first day', () => {
    const entries = [
      entry(new Date(2026, 4, 2, 10).toISOString(), { id: 'a', minutes: 60 }),
      entry(new Date(2026, 3, 10, 10).toISOString(), {
        id: 'b',
        kind: 'workout',
        minutes: 40,
        distanceKm: 5,
      }),
      entry(new Date(2026, 3, 10, 18).toISOString(), {
        id: 'c',
        kind: 'workout',
        minutes: 20,
        distanceKm: 2.5,
      }),
    ];
    const totals = allTime(entries);
    expect(totals).toMatchObject({
      sessions: 3,
      studyMinutes: 60,
      workouts: 2,
      moveMinutes: 60,
      distanceKm: 7.5,
      activeDays: 2,
    });
    expect(totals.firstEntry).toBe(new Date(2026, 3, 10, 10).toISOString());
    expect(allTime([])).toMatchObject({ sessions: 0, firstEntry: null });
  });

  it('finds the longest run of days anywhere in the history', () => {
    const run = [0, 1, 2, 3].map((i) =>
      entry(new Date(2026, 4, 1 + i, 10).toISOString(), { id: `r${i}` }),
    );
    expect(bestRunOfDays(run)).toBe(4);
    expect(bestRunOfDays([])).toBe(0);
    // Two separate runs: the longer one wins even if it is older.
    const split = [
      ...run,
      entry(new Date(2026, 5, 1, 10).toISOString(), { id: 'x' }),
      entry(new Date(2026, 5, 2, 10).toISOString(), { id: 'y' }),
    ];
    expect(bestRunOfDays(split)).toBe(4);
  });
});

describe('habit history', () => {
  it('counts weeks that reached the target, not ticks', () => {
    const habit: Habit = {
      id: 'h1',
      name: 'Stretch',
      perWeek: 3,
      ticks: [
        // Week of 4 May: three days, met.
        '2026-05-04', '2026-05-05', '2026-05-06',
        // Week of 11 May: two days, not met.
        '2026-05-11', '2026-05-12',
      ],
      createdAt: '2026-05-01T00:00:00.000Z',
    };
    expect(habitHistory(habit)).toEqual({ weeksMet: 1, daysTicked: 5, bestWeek: 3 });
    expect(habitHistory({ ...habit, ticks: [] })).toEqual({ weeksMet: 0, daysTicked: 0, bestWeek: 0 });
  });
});

describe('bar heights', () => {
  it('never asks for more than the chart', () => {
    expect(barPercent(30, 60)).toBe(50);
    expect(barPercent(60, 60)).toBe(100);
    // The bug this exists for: training minutes against a small study peak.
    expect(barPercent(4_800, 60)).toBe(100);
    expect(barPercent(0.4, 60)).toBe(2);
    expect(barPercent(10, 0)).toBe(0);
    expect(barPercent(Number.NaN, 60)).toBe(0);
  });

  it('scales both series against the same peak', () => {
    const buckets = monthBuckets(
      [
        { id: 'a', kind: 'study', title: 'Maths', date: new Date(2026, 4, 3, 10).toISOString(), minutes: 60 },
        { id: 'b', kind: 'workout', title: 'Running', date: new Date(2026, 4, 4, 10).toISOString(), minutes: 600 },
      ],
      [],
      3,
      new Date(2026, 4, 13),
    );
    expect(monthPeak(buckets)).toBe(600);
    expect(monthPeak([])).toBe(1);
  });
});
