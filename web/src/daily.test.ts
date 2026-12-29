import { describe, expect, it } from 'vitest';
import { DAILY_LINE_COUNT, dailyLine } from './daily';

describe('daily line', () => {
  it('is the same all day and at different times of that day', () => {
    const morning = dailyLine(new Date(2026, 4, 12, 7, 30));
    const night = dailyLine(new Date(2026, 4, 12, 23, 15));
    expect(morning).toBe(night);
    expect(morning.length).toBeGreaterThan(10);
  });

  it('changes from one day to the next', () => {
    const a = dailyLine(new Date(2026, 4, 12));
    const b = dailyLine(new Date(2026, 4, 13));
    expect(a).not.toBe(b);
  });

  it('cycles through every line before repeating', () => {
    const seen = new Set<string>();
    for (let i = 0; i < DAILY_LINE_COUNT; i += 1) {
      seen.add(dailyLine(new Date(2026, 0, 1 + i)));
    }
    expect(seen.size).toBe(DAILY_LINE_COUNT);
  });

  it('is always one of the lines, across a whole year', () => {
    for (let i = 0; i < 365; i += 1) {
      const line = dailyLine(new Date(2026, 0, 1 + i));
      expect(typeof line).toBe('string');
      expect(line.length).toBeGreaterThan(10);
      expect(line.endsWith('!')).toBe(false);
    }
  });
});
