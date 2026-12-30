import { describe, expect, it } from 'vitest';
import { NOTES, nextNote, noteHeading, readNotes } from './notes';
import { addDays, dayKey } from './date';
import type { Entry, Exam } from './types';

/**
 * A note arrives at the moment it means something and never comes back: no
 * repeats, nothing invented for something she did not do, and the time-sensitive
 * ones — the night before an exam — ahead of the rest.
 */

const NOW = new Date(2026, 11, 29, 9, 0);

function entry(daysAgo: number, minutes = 20): Entry {
  const date = addDays(NOW, -daysAgo);
  date.setHours(9, 0, 0, 0);
  return { id: `e${daysAgo}`, kind: 'study', title: 'Mathematics', date: date.toISOString(), minutes };
}

function exam(date: Date, done = false): Exam {
  return {
    id: `x${dayKey(date)}`,
    title: 'Mock',
    subject: 'Mathematics',
    date: dayKey(date),
    done,
    revision: [],
  };
}

const none = (props: Partial<{ entries: Entry[]; exams: Exam[]; seen: string[] }> = {}) =>
  nextNote({ entries: [], exams: [], now: NOW, seen: [], ...props });

describe('the moments that earn a note', () => {
  it('says nothing at all before she has logged anything', () => {
    expect(none()).toBeNull();
  });

  it('starts with the first session, then waits for the next moment', () => {
    const note = none({ entries: [entry(0)] });
    expect(note?.id).toBe('first-session');
    expect(note?.text).toBe(NOTES['first-session']);
    // Already read, and nothing else earned: nothing to say.
    expect(none({ entries: [entry(0)], seen: ['first-session', 'first-ten'] })).toBeNull();
  });

  it('does not congratulate her for starting when she started weeks ago', () => {
    expect(none({ entries: [entry(20)] })).toBeNull();
    expect(none({ entries: [entry(20), entry(19)] })).toBeNull();
  });

  it('notices ten minutes on the clock', () => {
    const note = none({ entries: [entry(0, 12)], seen: ['first-session'] });
    expect(note?.id).toBe('first-ten');
  });

  it('counts a run of days, three then seven then thirty', () => {
    const three = [entry(0), entry(1), entry(2)];
    expect(none({ entries: three, seen: ['first-session', 'first-ten'] })?.id).toBe('streak-3');

    const seven = Array.from({ length: 7 }, (_, i) => entry(i));
    expect(none({ entries: seven, seen: ['first-session', 'first-ten', 'streak-3'] })?.id).toBe(
      'streak-7',
    );

    const thirty = Array.from({ length: 30 }, (_, i) => entry(i));
    expect(
      none({ entries: thirty, seen: ['first-session', 'first-ten', 'streak-3', 'streak-7'] })?.id,
    ).toBe('streak-30');
  });
});

describe('the ones tied to a date', () => {
  it('speaks the night before an exam, and outranks a streak', () => {
    const seven = Array.from({ length: 7 }, (_, i) => entry(i));
    const note = none({
      entries: seven,
      exams: [exam(addDays(NOW, 1))],
      seen: ['first-session', 'first-ten'],
    });
    expect(note?.id).toBe('exam-tomorrow');
  });

  it('says nothing about an exam that is still two days away', () => {
    const note = none({ entries: [entry(0, 30)], exams: [exam(addDays(NOW, 2))] });
    expect(note?.id).toBe('first-session');
  });

  it('comes back the day after a finished exam, once', () => {
    const note = none({ exams: [exam(addDays(NOW, -1), true)] });
    expect(note?.id).toBe('after-exam');
    expect(none({ exams: [exam(addDays(NOW, -1), true)], seen: ['after-exam'] })).toBeNull();
  });
});

describe('what she has already read', () => {
  it('keeps every note, in one place, with its heading', () => {
    const read = readNotes(['streak-7', 'first-session']);
    expect(read.map((n) => n.id)).toEqual(['streak-7', 'first-session']);
    expect(read[0].text).toBe(NOTES['streak-7']);
    expect(noteHeading('streak-7')).toBe('A week');
  });

  it('gives each moment its own words — no note is a copy of another', () => {
    const texts = Object.values(NOTES);
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts.every((t) => t.trim().length > 20)).toBe(true);
  });
});
