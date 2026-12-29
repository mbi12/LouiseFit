import { dayKey } from './date';
import { describe, expect, it } from 'vitest';
import type { Checkin, CycleInfo, Habit } from './types';
import {
  activeHabits,
  average,
  checkinDays,
  cycleState,
  habitDoneToday,
  habitLine,
  habitWeek,
  lastSleep,
  moodAverage,
  moodSeries,
  openHabits,
  parseDay,
  sleepAverage,
  waterLine,
  waterOn,
  waterProgress,
  waterToday,
} from './wellness';

const now = new Date(2026, 4, 13, 9, 0); // Wed 13 May 2026

const checkin = (date: string, over: Partial<Checkin> = {}): Checkin => ({
  id: date,
  date,
  createdAt: `${date}T08:00:00.000Z`,
  ...over,
});

describe('days', () => {
  it('writes padded day keys and reads only real ones', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(parseDay('2026-01-05')?.getDate()).toBe(5);
    expect(parseDay('2026-02-31')).toBeNull();
    expect(parseDay('5 Jan')).toBeNull();
  });
});

describe('water', () => {
  it('adds up today only', () => {
    const list = [checkin('2026-05-13', { water: 3 }), checkin('2026-05-12', { water: 6 })];
    expect(waterToday(list, now)).toBe(3);
    expect(waterOn(list, '2026-05-12')).toBe(6);
    expect(waterOn(list, '2026-05-01')).toBe(0);
  });

  it('says how much without scolding her for going over', () => {
    expect(waterLine(0, 8)).toBe('0 of 8 glasses');
    expect(waterLine(3, 8)).toBe('3 of 8 glasses');
    expect(waterLine(8, 8)).toBe('8 of 8 glasses');
    expect(waterLine(11, 8)).toBe('11 glasses · goal 8');
    expect(waterLine(1, 1)).toBe('1 of 1 glass');
  });

  it('fills the meter without overflowing it', () => {
    expect(waterProgress(4, 8)).toBe(0.5);
    expect(waterProgress(12, 8)).toBe(1);
    expect(waterProgress(-1, 8)).toBe(0);
    expect(waterProgress(2, 0)).toBe(0);
  });
});

describe('mood and sleep', () => {
  const list = [
    checkin('2026-05-13', { mood: 4, sleepHours: 8 }),
    checkin('2026-05-12', { mood: 2, sleepHours: 7 }),
    checkin('2026-05-09', { mood: 5, sleepHours: 6.5 }),
  ];

  it('lays out the last n days with the gaps left empty', () => {
    const series = moodSeries(list, 5, now);
    expect(series).toHaveLength(5);
    expect(series[0].key).toBe('2026-05-09');
    expect(series[4].key).toBe('2026-05-13');
    expect(series[1].mood).toBeUndefined(); // 11 May was never filled in
    expect(series[4].mood).toBe(4);
  });

  it('averages only the days that were filled in', () => {
    expect(moodAverage(list, 5, now)).toBeCloseTo(11 / 3);
    expect(sleepAverage(list, 5, now)).toBeCloseTo(21.5 / 3);
    expect(average([])).toBeNull();
    expect(checkinDays(list, 5, now)).toBe(3);
  });

  it('finds the most recent night she recorded', () => {
    expect(lastSleep(list, now)).toBe(8);
    expect(lastSleep([checkin('2026-05-10', { sleepHours: 7.5 })], now)).toBe(7.5);
    expect(lastSleep([], now)).toBeNull();
  });
});

describe('habits', () => {
  const habit = (over: Partial<Habit> = {}): Habit => ({
    id: 'h1',
    name: 'Stretch',
    perWeek: 4,
    ticks: ['2026-05-11', '2026-05-12', '2026-05-13'],
    createdAt: '2026-05-01T00:00:00.000Z',
    ...over,
  });

  it('counts this week from Monday and knows what is still ahead', () => {
    const week = habitWeek(habit(), now);
    expect(week.days.map((d) => d.key)).toEqual([
      '2026-05-11',
      '2026-05-12',
      '2026-05-13',
      '2026-05-14',
      '2026-05-15',
      '2026-05-16',
      '2026-05-17',
    ]);
    expect(week.done).toBe(3);
    expect(week.elapsed).toBe(3);
    expect(week.met).toBe(false);
    expect(week.days[2].done).toBe(true);
    expect(week.days[4].ahead).toBe(true);
  });

  it('says when she has done enough, without a streak to lose', () => {
    expect(habitLine(habit(), now)).toBe('3 of 4 this week');
    expect(habitLine(habit({ ticks: ['2026-05-11', '2026-05-12', '2026-05-13', '2026-05-14'] }), now))
      .toBe('4 of 4 this week — done');
  });

  it('knows what is done today and what is still open', () => {
    const done = habit();
    const open = habit({ id: 'h2', name: 'Water', ticks: ['2026-05-11'] });
    const archived = habit({ id: 'h3', name: 'Old', archived: true });
    expect(habitDoneToday(done, now)).toBe(true);
    expect(habitDoneToday(open, now)).toBe(false);
    expect(openHabits([done, open, archived], now).map((h) => h.id)).toEqual(['h2']);
    expect(activeHabits([done, archived]).map((h) => h.id)).toEqual(['h1']);
  });
});

describe('cycle', () => {
  const base: CycleInfo = { enabled: true, lastStart: '2026-05-11', length: 28 };

  it('stays silent unless she turned it on and entered a date', () => {
    expect(cycleState({ ...base, enabled: false }, now)).toBeNull();
    expect(cycleState({ ...base, lastStart: undefined }, now)).toBeNull();
    expect(cycleState({ ...base, lastStart: '2026-06-01' }, now)).toBeNull();
  });

  it('counts the days from her own start date', () => {
    expect(cycleState(base, new Date(2026, 4, 11, 12))?.day).toBe(1);
    expect(cycleState(base, now)).toMatchObject({ day: 3, daysUntil: 26, length: 28 });
  });

  it('wraps to day one after a full length', () => {
    expect(cycleState(base, new Date(2026, 5, 7, 12))?.day).toBe(28);
    expect(cycleState(base, new Date(2026, 5, 8, 12))?.day).toBe(1);
    expect(cycleState({ ...base, length: 60 }, now)?.length).toBe(45);
  });
});
