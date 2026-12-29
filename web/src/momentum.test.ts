import { describe, expect, it } from 'vitest';
import { formatPace, streaks, weekBuckets } from './logic';
import type { Entry } from './types';

const study = (id: string, iso: string, minutes = 30): Entry => ({
  id,
  kind: 'study',
  title: 'Biology',
  date: iso,
  minutes,
});

const now = new Date(2026, 11, 29, 12, 0); // Tue 29 Dec 2026, local

describe('streaks', () => {
  it('counts consecutive days back from today', () => {
    const entries = [
      study('a', new Date(2026, 11, 29, 8).toISOString()),
      study('b', new Date(2026, 11, 28, 8).toISOString()),
      study('c', new Date(2026, 11, 27, 8).toISOString()),
    ];
    expect(streaks(entries, now).current).toBe(3);
  });

  it('does not break the run just because today is still empty', () => {
    const entries = [
      study('b', new Date(2026, 11, 28, 8).toISOString()),
      study('c', new Date(2026, 11, 27, 8).toISOString()),
    ];
    expect(streaks(entries, now).current).toBe(2);
  });

  it('breaks on a missed day', () => {
    const entries = [
      study('a', new Date(2026, 11, 29, 8).toISOString()),
      study('c', new Date(2026, 11, 27, 8).toISOString()),
    ];
    expect(streaks(entries, now).current).toBe(1);
    expect(streaks(entries, now).best).toBe(1);
  });

  it('remembers the best run even after it ends', () => {
    const entries = [
      study('a', new Date(2026, 11, 10, 8).toISOString()),
      study('b', new Date(2026, 11, 11, 8).toISOString()),
      study('c', new Date(2026, 11, 12, 8).toISOString()),
      study('d', new Date(2026, 11, 13, 8).toISOString()),
      study('e', new Date(2026, 11, 29, 8).toISOString()),
    ];
    const run = streaks(entries, now);
    expect(run.current).toBe(1);
    expect(run.best).toBe(4);
  });

  it('is zero with nothing logged', () => {
    expect(streaks([], now)).toEqual({ current: 0, best: 0 });
  });

  it('counts workouts as a day with something on it', () => {
    const entries: Entry[] = [
      { id: 'w', kind: 'workout', title: 'Running', date: new Date(2026, 11, 29, 7).toISOString() },
    ];
    expect(streaks(entries, now).current).toBe(1);
  });
});

describe('pace', () => {
  it('reads like a runner would say it', () => {
    expect(formatPace(30, 5)).toBe('6:00 /km');
    expect(formatPace(25, 4)).toBe('6:15 /km');
    expect(formatPace(57, 10)).toBe('5:42 /km');
  });

  it('is blank without both numbers', () => {
    expect(formatPace(30, 0)).toBe('');
    expect(formatPace(0, 5)).toBe('');
  });
});

describe('weekly buckets', () => {
  it('returns one bucket per week, newest last', () => {
    const entries = [study('a', new Date(2026, 11, 29, 8).toISOString(), 45)];
    const buckets = weekBuckets(entries, 8, now);
    expect(buckets).toHaveLength(8);
    expect(buckets[7].label).toBe('Now');
    expect(buckets[7].value).toBe(45);
    expect(buckets[0].value).toBe(0);
  });
});
