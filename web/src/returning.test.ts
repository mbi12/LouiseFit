import { describe, expect, it } from 'vitest';
import { daysAway, loggedToday, softReturn } from './returning';
import type { Entry } from './types';

/**
 * The rule that matters: the app never tells her off. It says nothing at all
 * until three days have gone by, it counts only real entries, and it has no
 * vocabulary for a broken streak.
 */

const NOW = new Date(2026, 11, 29, 20, 0);

function entry(daysAgo: number, hour = 9): Entry {
  const date = new Date(2026, 11, 29 - daysAgo, hour, 0);
  return {
    id: `e${daysAgo}`,
    kind: 'study',
    title: 'Mathematics',
    date: date.toISOString(),
    minutes: 25,
  };
}

describe('how long she has been away', () => {
  it('counts nothing when there is nothing to count', () => {
    expect(daysAway([], NOW)).toBeNull();
    expect(softReturn([], NOW)).toBeNull();
  });

  it('measures from the newest entry, not the oldest', () => {
    expect(daysAway([entry(9), entry(1), entry(4)], NOW)).toBe(1);
  });

  it('survives a broken date instead of throwing', () => {
    const broken: Entry = { ...entry(0), id: 'bad', date: 'not a date' };
    expect(daysAway([broken], NOW)).toBeNull();
    expect(daysAway([broken, entry(5)], NOW)).toBe(5);
  });
});

describe('when it says something', () => {
  it('stays quiet for a normal gap — today, yesterday, two days', () => {
    for (const days of [0, 1, 2]) {
      expect(softReturn([entry(days)], NOW)).toBeNull();
    }
  });

  it('speaks on the third quiet day, and keeps counting', () => {
    const three = softReturn([entry(3)], NOW);
    expect(three?.days).toBe(3);
    expect(three?.heading).toBe('Nothing is broken');
    expect(three?.body).toContain('Three quiet days');

    const ten = softReturn([entry(10)], NOW);
    expect(ten?.days).toBe(10);
    expect(ten?.body).toContain('10 quiet days');
  });

  it('never mentions a streak, a loss, or anything she owes', () => {
    const body = softReturn([entry(6)], NOW)?.body ?? '';
    expect(body).not.toMatch(/streak|lost|missed|failed|owe|should/i);
    expect(body).toContain('back in it');
  });

  it('knows when today is already logged, so the card can go', () => {
    expect(loggedToday([entry(4)], NOW)).toBe(false);
    expect(loggedToday([entry(4), entry(0)], NOW)).toBe(true);
  });
});
