import { describe, expect, it } from 'vitest';
import {
  defaultTitle,
  describeDate,
  describeDays,
  describeNext,
  describeTime,
  describeWhen,
  dueNow,
  nextUp,
  noticeKey,
  pruneFired,
  reminderBody,
  reminderRunsOn,
  validTime,
} from './reminders';
import type { Reminder } from './types';
import { dayKey } from './date';

/** Wednesday 13 May 2026, 10:00 — a plain local time, no timezone games. */
const NOW = new Date(2026, 4, 13, 10, 0, 0, 0);

const make = (over: Partial<Reminder> = {}): Reminder => ({
  id: 'r1',
  kind: 'water',
  title: 'Water',
  time: '09:00',
  days: [],
  enabled: true,
  ...over,
});

describe('times and days, in words', () => {
  it('writes the local day zero-padded, not as UTC', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(dayKey(NOW)).toBe('2026-05-13');
  });

  it('only accepts a real 24-hour time', () => {
    expect(validTime('18:00')).toBe(true);
    expect(validTime('00:00')).toBe(true);
    expect(validTime('23:59')).toBe(true);
    expect(validTime('24:00')).toBe(false);
    expect(validTime('7:30')).toBe(false);
    expect(validTime('evening')).toBe(false);
  });

  it('says the time the way she would', () => {
    expect(describeTime('18:00')).toBe('6:00 pm');
    expect(describeTime('07:05')).toBe('7:05 am');
    expect(describeTime('12:00')).toBe('12:00 pm');
    expect(describeTime('00:30')).toBe('12:30 am');
    expect(describeTime('nonsense')).toBe('nonsense');
  });

  it('names a pattern rather than listing seven days', () => {
    expect(describeDays([])).toBe('Every day');
    expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(describeDays([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(describeDays([0, 6])).toBe('Weekends');
    expect(describeDays([1])).toBe('Mon');
    expect(describeDays([1, 3])).toBe('Mon & Wed');
    expect(describeDays([3, 1, 5])).toBe('Mon, Wed & Fri');
  });

  it('puts a day and a time on one line', () => {
    expect(describeWhen(make({ days: [1, 3], time: '18:30' }))).toBe('Mon & Wed · 6:30 pm');
    expect(describeWhen(make({ date: '2026-06-04', time: '07:00' }))).toBe('4 Jun · 7:00 am');
    expect(describeDate('2026-12-31')).toBe('31 Dec');
  });

  it('knows what each kind is called and what it says', () => {
    expect(defaultTitle('workout')).toBe('Workout');
    expect(defaultTitle('custom')).toBe('Reminder');
    for (const kind of ['workout', 'study', 'assignment', 'exam', 'habit', 'water', 'custom'] as const) {
      expect(reminderBody(make({ kind })).length).toBeGreaterThan(10);
    }
  });
});

describe('when a reminder belongs to a day', () => {
  it('runs every day when no days are chosen', () => {
    expect(reminderRunsOn(make(), '2026-05-13')).toBe(true);
    expect(reminderRunsOn(make(), '2026-05-17')).toBe(true);
  });

  it('only runs on the weekdays she picked', () => {
    const mondays = make({ days: [1] });
    expect(reminderRunsOn(mondays, '2026-05-11')).toBe(true); // Monday
    expect(reminderRunsOn(mondays, '2026-05-13')).toBe(false); // Wednesday
  });

  it('a one-off date beats the weekday list', () => {
    expect(reminderRunsOn(make({ date: '2026-05-13', days: [] }), '2026-05-13')).toBe(true);
    expect(reminderRunsOn(make({ date: '2026-05-14' }), '2026-05-13')).toBe(false);
  });

  it('ignores a date key it cannot read instead of throwing', () => {
    expect(reminderRunsOn(make({ days: [1] }), 'not-a-day')).toBe(false);
  });
});

describe('what is due right now', () => {
  it('is due once its time has passed', () => {
    expect(dueNow([make({ time: '11:00' })], NOW, [])).toEqual([]);
    const due = dueNow([make({ time: '09:00' })], NOW, []);
    expect(due).toHaveLength(1);
    expect(due[0].key).toBe('water:r1:2026-05-13');
  });

  it('is due exactly at its time, not a minute before', () => {
    const at = new Date(2026, 4, 13, 18, 0, 0, 0);
    expect(dueNow([make({ time: '18:00' })], at, [])).toHaveLength(1);
    expect(dueNow([make({ time: '18:01' })], at, [])).toHaveLength(0);
  });

  it('leaves a switched-off reminder alone', () => {
    expect(dueNow([make({ enabled: false })], NOW, [])).toEqual([]);
  });

  it('leaves the wrong day alone', () => {
    expect(dueNow([make({ days: [1] })], NOW, [])).toEqual([]);
  });

  it('says it once a day', () => {
    const key = noticeKey(make(), '2026-05-13');
    expect(dueNow([make()], NOW, [key])).toEqual([]);
    // Yesterday's notice does not silence today's.
    expect(dueNow([make()], NOW, [noticeKey(make(), '2026-05-12')])).toHaveLength(1);
  });

  it('skips a reminder with a time it cannot honour', () => {
    expect(dueNow([make({ time: '9am' })], NOW, [])).toEqual([]);
  });

  it('fires a one-off on its own day only', () => {
    expect(dueNow([make({ date: '2026-05-13', time: '08:00' })], NOW, [])).toHaveLength(1);
    expect(dueNow([make({ date: '2026-05-20', time: '08:00' })], NOW, [])).toEqual([]);
  });
});

describe('what comes next', () => {
  it('finds the next occurrence of a weekday reminder', () => {
    const next = nextUp([make({ days: [1], time: '07:00' })], NOW);
    expect(next?.at.getDay()).toBe(1);
    expect(next?.at.getDate()).toBe(18);
    expect(describeNext(next!.reminder, next!.at, NOW)).toBe('on 18 May at 7:00 am');
  });

  it('says today and tomorrow in words', () => {
    const soon = nextUp([make({ time: '10:20' })], NOW);
    expect(describeNext(soon!.reminder, soon!.at, NOW)).toBe('in 20 min');

    const today = nextUp([make({ time: '17:00' })], NOW);
    expect(describeNext(today!.reminder, today!.at, NOW)).toBe('today at 5:00 pm');

    const tomorrow = nextUp([make({ time: '07:00' })], new Date(2026, 4, 13, 23, 0));
    expect(describeNext(tomorrow!.reminder, tomorrow!.at, new Date(2026, 4, 13, 23, 0))).toBe(
      'tomorrow at 7:00 am',
    );
  });

  it('has nothing to say when nothing is switched on', () => {
    expect(nextUp([], NOW)).toBeNull();
    expect(nextUp([make({ enabled: false })], NOW)).toBeNull();
  });

  it('skips a time that has already gone by today', () => {
    const next = nextUp([make({ time: '09:00' })], NOW);
    expect(next?.at.getDate()).toBe(14);
  });
});

describe('the "already shown" log', () => {
  it('forgets anything older than three weeks and keeps the rest', () => {
    const kept = 'water:r1:2026-05-12';
    const stale = 'water:r1:2026-04-01';
    expect(pruneFired([kept, stale], NOW)).toEqual([kept]);
  });

  it('drops keys it cannot read rather than keeping junk forever', () => {
    expect(pruneFired(['nonsense', 'water:r1:2026-05-12'], NOW)).toEqual(['water:r1:2026-05-12']);
  });
});
