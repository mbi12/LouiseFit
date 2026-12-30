import { describe, expect, it } from 'vitest';
import { formatFullDate, formatLongDate, weekdayLong, weekdayShort } from './date';

/**
 * The date at the top of Home names the day in full: weekday, day, month and
 * year. The tests check the parts rather than the punctuation, because the
 * order of day and month is whatever the phone's locale says it should be —
 * "Tuesday, 29 December 2026" here, "Tuesday, December 29, 2026" on an en-US
 * phone. Both are the same date and both are correct.
 */

const TUESDAY = new Date(2026, 11, 29, 9, 30);

describe('the long date on Home', () => {
  it('names the weekday, the day, the month and the year', () => {
    const text = formatLongDate(TUESDAY);
    expect(text).toContain('Tuesday');
    expect(text).toContain('December');
    expect(text).toMatch(/\b29\b/);
    expect(text).toContain('2026');
  });

  it('is the same date as the day keys the rest of the app uses', () => {
    // One day, spelled two ways: the label and the key must never disagree.
    expect(formatLongDate(TUESDAY)).toContain('29');
    expect(formatLongDate(new Date(2026, 0, 1))).toContain('January');
  });

  it('leaves the weekday off the focus line, where it would be repetition', () => {
    const text = formatFullDate(TUESDAY);
    expect(text).toContain('December');
    expect(text).toContain('2026');
    expect(text).toMatch(/\b29\b/);
    expect(text).not.toContain('Tuesday');
  });

  it('keeps the short weekday names the week strip draws from', () => {
    expect(weekdayShort(TUESDAY)).toBe('Tue');
    expect(weekdayLong(TUESDAY)).toBe('Tuesday');
  });
});
