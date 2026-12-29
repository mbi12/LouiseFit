import { describe, expect, it } from 'vitest';
import {
  dayBuckets,
  goalFraction,
  sessionFromTimer,
  studyMinutes,
  summaryLine,
  timerElapsedMs,
  validateDraft,
  workoutCount,
} from './logic';
import { dayRange, formatClock, formatMinutes, startOfWeek, weekRange } from './date';
import { IDLE_TIMER } from './storage';
import type { Entry } from './types';

const at = (iso: string): string => new Date(iso).toISOString();

const study = (iso: string, minutes: number): Entry => ({
  id: `s-${iso}`,
  kind: 'study',
  title: 'Mathematics',
  date: at(iso),
  minutes,
});

const workout = (iso: string): Entry => ({
  id: `w-${iso}`,
  kind: 'workout',
  title: 'Running',
  date: at(iso),
  minutes: 30,
});

describe('range scoping', () => {
  it('only counts study minutes inside the requested range', () => {
    // Regression: the SwiftUI version summed every entry ever logged, so a daily
    // goal filled up permanently after day one.
    const entries = [study('2026-03-02T10:00:00', 30), study('2026-03-05T10:00:00', 45)];
    const monday = new Date('2026-03-02T00:00:00');
    const tuesday = new Date('2026-03-03T00:00:00');

    expect(studyMinutes(entries, { start: monday, end: new Date('2026-03-09T00:00:00') })).toBe(75);
    expect(studyMinutes(entries, dayRange(tuesday))).toBe(0);
  });

  it('counts workouts per range and ignores other kinds', () => {
    const entries = [workout('2026-03-02T07:00:00'), study('2026-03-02T09:00:00', 20)];
    const range = { start: new Date('2026-03-02T00:00:00'), end: new Date('2026-03-03T00:00:00') };
    expect(workoutCount(entries, range)).toBe(1);
  });

  it('weekRange(-1) covers the previous Monday to Sunday', () => {
    const wednesday = new Date('2026-03-04T12:00:00');
    const prev = weekRange(-1, wednesday);
    expect(prev.start.getDate()).toBe(23); // Mon 23 Feb 2026
    expect(prev.start.getMonth()).toBe(1);
    expect(prev.end.getTime() - prev.start.getTime()).toBe(7 * 86_400_000);
  });

  it('startOfWeek snaps to Monday', () => {
    const sunday = new Date('2026-03-08T23:00:00');
    expect(startOfWeek(sunday).getDay()).toBe(1);
  });

  it('builds seven day buckets and flags today', () => {
    const today = new Date('2026-03-04T12:00:00');
    const buckets = dayBuckets([study('2026-03-04T09:00:00', 25)], startOfWeek(today), today);
    expect(buckets).toHaveLength(7);
    expect(buckets[2].studyMin).toBe(25);
    expect(buckets[2].isToday).toBe(true);
    expect(buckets.filter((b) => b.isToday)).toHaveLength(1);
  });
});

describe('timer', () => {
  it('derives elapsed time from timestamps while running', () => {
    const timer = { ...IDLE_TIMER, running: true, startedAt: 1_000, accumulatedMs: 5_000 };
    expect(timerElapsedMs(timer, 4_000)).toBe(8_000);
  });

  it('freezes elapsed time while paused', () => {
    const timer = { ...IDLE_TIMER, running: false, startedAt: null, accumulatedMs: 61_000 };
    expect(timerElapsedMs(timer, 999_999)).toBe(61_000);
  });

  it('does not log a session that never ran', () => {
    expect(sessionFromTimer(IDLE_TIMER, Date.now(), 'x')).toBeNull();
  });

  it('rounds a finished session up to at least one minute', () => {
    const timer = { ...IDLE_TIMER, running: false, startedAt: null, accumulatedMs: 31_000 };
    const entry = sessionFromTimer(timer, new Date('2026-03-04T10:00:00').getTime(), 'abc');
    expect(entry).not.toBeNull();
    expect(entry?.minutes).toBe(1);
    expect(entry?.kind).toBe('study');
    expect(entry?.id).toBe('abc');
  });

  it('turns a 25 minute focus block into 25 minutes', () => {
    const timer = {
      ...IDLE_TIMER,
      running: false,
      startedAt: null,
      accumulatedMs: 25 * 60_000,
    };
    expect(sessionFromTimer(timer, Date.now(), 'x')?.minutes).toBe(25);
  });
});

describe('validation', () => {
  it('rejects a zero-set workout', () => {
    expect(validateDraft({ kind: 'workout', title: 'Strength training', sets: 0, reps: 10 })).toBeTruthy();
  });

  it('accepts a normal workout', () => {
    expect(validateDraft({ kind: 'workout', title: 'Strength training', sets: 3, reps: 12 })).toBeNull();
  });

  it('rejects an implausible study duration', () => {
    expect(validateDraft({ kind: 'study', title: 'Science', minutes: 900 })).toBeTruthy();
  });

  it('rejects an empty title', () => {
    expect(validateDraft({ kind: 'study', title: '   ', minutes: 30 })).toBeTruthy();
  });

  it('accepts cardio with distance', () => {
    expect(
      validateDraft({ kind: 'workout', title: 'Running', minutes: 30, distanceKm: 4.2 }),
    ).toBeNull();
  });
});

describe('formatting', () => {
  it('formats minutes under and over an hour', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(95)).toBe('1 h 35 m');
  });

  it('formats a clock', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(65_000)).toBe('01:05');
  });

  it('clamps the goal fraction', () => {
    expect(goalFraction(30, 60)).toBe(0.5);
    expect(goalFraction(120, 60)).toBe(1);
    expect(goalFraction(10, 0)).toBe(0);
  });

  it('summarises entries', () => {
    expect(summaryLine(study('2026-03-02T10:00:00', 30))).toBe('30 min focus');
    expect(
      summaryLine({
        id: 'x',
        kind: 'workout',
        title: 'Strength training',
        date: at('2026-03-02T10:00:00'),
        sets: 3,
        reps: 12,
      }),
    ).toBe('3 × 12');
  });
});
