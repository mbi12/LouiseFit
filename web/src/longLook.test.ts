import { describe, expect, it } from 'vitest';
import { MAX_WEEKS, longLook } from './longLook';
import { formatFullDate } from './date';
import type { Entry } from './types';

/**
 * The long look is the one screen that is meant to make her feel the size of
 * what she has done, so every number on it has to be hers: her first session,
 * her real totals, her best week — and nothing at all when there is nothing.
 */

const NOW = new Date(2026, 11, 30, 18, 0); // Wednesday 30 December 2026

function entry(date: Date, minutes = 30, kind: Entry['kind'] = 'study'): Entry {
  return {
    id: `${kind}-${date.toISOString()}-${minutes}`,
    kind,
    title: kind === 'study' ? 'Mathematics' : 'Run',
    date: date.toISOString(),
    minutes,
  };
}

const day = (month: number, date: number, hour = 9) => new Date(2026, month, date, hour);

describe('nothing to look back on', () => {
  it('is null on a fresh phone, and for entries with unusable dates', () => {
    expect(longLook([], NOW)).toBeNull();
    expect(longLook([{ ...entry(day(11, 1)), date: 'nope' }], NOW)).toBeNull();
  });
});

describe('her first session, and the totals since', () => {
  const entries = [
    entry(day(9, 12), 45), // 12 October
    entry(day(11, 14), 30),
    entry(day(11, 30), 20),
    entry(day(11, 30), 40, 'workout'),
  ];

  it('counts the days since she began, from her earliest entry', () => {
    const look = longLook([entry(day(9, 12), 45)], NOW);
    // 12 October to 30 December 2026 is 79 days.
    expect(look?.days).toBe(79);
  });

  it('remembers when it started, spelled out in full', () => {
    const look = longLook(entries, NOW);
    // Written the way the rest of the app writes dates, so it matches the phone.
    expect(look?.firstLabel).toBe(formatFullDate(day(9, 12)));
    expect(look?.firstLabel).toContain('2026');
    expect(look?.firstDate).toBe('2026-10-12');
  });

  it('adds up every study minute and every workout she logged', () => {
    const look = longLook(entries, NOW);
    expect(look?.minutes).toBe(95);
    expect(look?.workouts).toBe(1);
    expect(look?.sessions).toBe(3); // the workout is a workout, not a study session
  });

  it('names her best week, and only a week that exists', () => {
    const look = longLook(entries, NOW);
    expect(look?.best?.minutes).toBe(45); // the week of 12 October
    expect(look?.best?.label).toBe('12 Oct');

    // A quiet week does not win by default when every week is empty of study.
    const onlyWorkouts = longLook([entry(day(11, 30), 40, 'workout')], NOW);
    expect(onlyWorkouts?.best).toBeNull();
  });
});

describe('the bars', () => {
  it('run oldest to newest and end on the week she is in', () => {
    const look = longLook([entry(day(9, 12), 45)], NOW);
    const weeks = look!.weeks;
    expect(weeks.length).toBeGreaterThan(1);
    expect(weeks[weeks.length - 1].start).toBe('2026-12-28');
    expect(weeks[0].start).toBe('2026-10-12');
    // Strictly increasing by a week each time.
    for (let i = 1; i < weeks.length; i += 1) {
      const gap = new Date(weeks[i].start).getTime() - new Date(weeks[i - 1].start).getTime();
      expect(gap).toBe(7 * 86_400_000);
    }
  });

  it('never start before her first session', () => {
    const look = longLook([entry(day(11, 28), 30)], NOW); // started two days ago
    expect(look!.weeks).toHaveLength(1);
    expect(look!.weeks[0].start).toBe('2026-12-28');
  });

  it('stop at the readable limit, still ending on this week', () => {
    const longAgo = new Date(2024, 0, 6, 9, 0); // ~2 years back
    const look = longLook([entry(longAgo, 20)], NOW);
    expect(look!.weeks).toHaveLength(MAX_WEEKS);
    expect(look!.weeks[look!.weeks.length - 1].start).toBe('2026-12-28');
  });

  it('put her minutes in the right week, and zero where there is nothing', () => {
    const look = longLook([entry(day(11, 30), 50), entry(day(11, 16), 25)], NOW);
    const byStart = Object.fromEntries(look!.weeks.map((w) => [w.start, w.minutes]));
    expect(byStart['2026-12-28']).toBe(50);
    expect(byStart['2026-12-14']).toBe(25);
    expect(byStart['2026-12-21']).toBe(0);
  });
});
