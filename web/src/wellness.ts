/**
 * Wellness and habits: the daily check-in, water, mood and sleep trends, the
 * habits she is keeping, and — only if she turns it on — the day of her cycle.
 *
 * Two rules run through all of it. Nothing is invented about her, and nothing is
 * scored: a missed day is a missed day, not a failure, so there are no streaks to
 * break and no comparison against anybody else.
 */

import { DAY_MS, addDays, startOfDay, startOfWeek } from './date';
import type { Checkin, CycleInfo, Habit, Scale } from './types';

/** yyyy-mm-dd in her own calendar, zero-padded so it sorts and compares safely. */
export function isoDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** Local midnight for a yyyy-mm-dd key. */
export function parseDay(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const x = new Date(y, m - 1, d);
  return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? x : null;
}

export function checkinOn(checkins: Checkin[], key: string): Checkin | undefined {
  return checkins.find((c) => c.date === key);
}

export function todayCheckin(checkins: Checkin[], now: Date = new Date()): Checkin | undefined {
  return checkinOn(checkins, isoDay(now));
}

export function waterOn(checkins: Checkin[], key: string): number {
  return checkinOn(checkins, key)?.water ?? 0;
}

export function waterToday(checkins: Checkin[], now: Date = new Date()): number {
  return waterOn(checkins, isoDay(now));
}

/**
 * "3 of 8 glasses", or a plain count once she is past her goal — going over is
 * not something to be told off for, and "11 of 8" reads like a mistake.
 */
export function waterLine(glasses: number, goal: number): string {
  const g = Math.max(0, Math.round(glasses));
  const target = Math.max(1, Math.round(goal));
  const word = (n: number) => (n === 1 ? 'glass' : 'glasses');
  if (g > target) return `${g} glasses · goal ${target}`;
  return `${g} of ${target} ${word(target)}`;
}

/** How full the water row is, 0–1, clamped. */
export function waterProgress(glasses: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(1, glasses / goal));
}

export interface DayMood {
  key: string;
  date: Date;
  mood?: Scale;
  energy?: Scale;
  sleepHours?: number;
  water?: number;
}

/** The last n days, oldest first, gaps included as empty days. */
export function moodSeries(checkins: Checkin[], days: number, now: Date = new Date()): DayMood[] {
  const today = startOfDay(now);
  const out: DayMood[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = addDays(today, -i);
    const key = isoDay(date);
    const c = checkinOn(checkins, key);
    out.push({
      key,
      date,
      mood: c?.mood,
      energy: c?.energy,
      sleepHours: c?.sleepHours,
      water: c?.water,
    });
  }
  return out;
}

export function average(values: (number | undefined)[]): number | null {
  const real = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (real.length === 0) return null;
  return real.reduce((a, b) => a + b, 0) / real.length;
}

export function moodAverage(checkins: Checkin[], days: number, now: Date = new Date()): number | null {
  return average(moodSeries(checkins, days, now).map((d) => d.mood));
}

export function sleepAverage(checkins: Checkin[], days: number, now: Date = new Date()): number | null {
  return average(moodSeries(checkins, days, now).map((d) => d.sleepHours));
}

export function lastSleep(checkins: Checkin[], now: Date = new Date()): number | null {
  const today = startOfDay(now);
  for (let i = 0; i < 7; i += 1) {
    const c = checkinOn(checkins, isoDay(addDays(today, -i)));
    if (typeof c?.sleepHours === 'number') return c.sleepHours;
  }
  return null;
}

/** How many of the last n days she wrote anything down for. */
export function checkinDays(checkins: Checkin[], days: number, now: Date = new Date()): number {
  return moodSeries(checkins, days, now).filter(
    (d) =>
      d.mood !== undefined ||
      d.energy !== undefined ||
      d.sleepHours !== undefined ||
      (d.water ?? 0) > 0,
  ).length;
}

export interface HabitDay {
  key: string;
  date: Date;
  done: boolean;
  /** Today or in the future: not yet a missed day. */
  ahead: boolean;
}

export interface HabitWeek {
  days: HabitDay[];
  done: number;
  target: number;
  /** Reached the number of days she set for herself. */
  met: boolean;
  /** Days of the week that have already gone by, so "3 of 4 so far" is honest. */
  elapsed: number;
}

/** This week, Monday first, with what she has ticked and what is still open. */
export function habitWeek(habit: Habit, now: Date = new Date()): HabitWeek {
  const monday = startOfWeek(now);
  const today = startOfDay(now);
  const ticks = new Set(habit.ticks);
  const days: HabitDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(monday, i);
    const key = isoDay(date);
    days.push({ key, date, done: ticks.has(key), ahead: date.getTime() > today.getTime() });
  }
  const done = days.filter((d) => d.done).length;
  return {
    days,
    done,
    target: habit.perWeek,
    met: done >= habit.perWeek,
    elapsed: days.filter((d) => !d.ahead).length,
  };
}

export function habitDoneToday(habit: Habit, now: Date = new Date()): boolean {
  return habit.ticks.includes(isoDay(now));
}

/** Habits she has not ticked yet today, in the order she added them. */
export function openHabits(habits: Habit[], now: Date = new Date()): Habit[] {
  return habits.filter((h) => !h.archived && !habitDoneToday(h, now));
}

export function activeHabits(habits: Habit[]): Habit[] {
  return habits.filter((h) => !h.archived);
}

/** "2 of 5 this week", or just what she has done when she set no target. */
export function habitLine(habit: Habit, now: Date = new Date()): string {
  const week = habitWeek(habit, now);
  if (week.met) return `${week.done} of ${week.target} this week — done`;
  if (week.target >= 7) return `${week.done} of the last 7 days`;
  return `${week.done} of ${week.target} this week`;
}

export interface CycleState {
  /** 1 on the first day she recorded, counting up. */
  day: number;
  /** Days until the next expected start, by her own usual length. */
  daysUntil: number;
  length: number;
}

/**
 * Where she is by her own dates: no symptom predictions, no colour coding, just
 * arithmetic on the start date she entered.
 */
export function cycleState(cycle: CycleInfo, now: Date = new Date()): CycleState | null {
  if (!cycle.enabled || !cycle.lastStart) return null;
  const start = parseDay(cycle.lastStart);
  if (!start) return null;
  const today = startOfDay(now);
  const elapsed = Math.round((today.getTime() - start.getTime()) / DAY_MS);
  if (elapsed < 0) return null;
  const length = Math.max(20, Math.min(45, cycle.length));
  const inCycle = elapsed % length;
  return { day: inCycle + 1, daysUntil: length - inCycle, length };
}
