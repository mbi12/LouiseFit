/**
 * The notes from him, delivered at the moment they mean something.
 *
 * Each one is written here, in the source, next to the moment that earns it —
 * the same rule as the note on Home: nothing to edit, nothing stored but the
 * fact that she has already read it. A moment that has passed is not replayed,
 * and a note is never invented for something she did not do.
 */

import { addDays, dayKey, dayRange } from './date';
import { streaks, studyMinutes } from './logic';
import type { Entry, Exam } from './types';

export type NoteMoment =
  | 'exam-tomorrow'
  | 'after-exam'
  | 'streak-30'
  | 'streak-7'
  | 'streak-3'
  | 'first-ten'
  | 'first-session';

export interface PersonalNote {
  id: NoteMoment;
  /** The line under the heading, in his voice. */
  text: string;
}

/**
 * Drafted here so the feature has something to say the first day it ships.
 * They are the only words in the app that are not final: send replacements and
 * this table is the one place to edit.
 */
export const NOTES: Record<NoteMoment, string> = {
  'exam-tomorrow':
    'Your exam is tomorrow. You have done the work — tonight is for sleep, not for cramming. I am proud of you either way.',
  'after-exam':
    'That one is behind you now, whatever it says. Put it down for a day. You can pick the next thing up tomorrow.',
  'streak-30':
    'Thirty days in a row. I do not think you realise how rare that is. Something in you keeps showing up.',
  'streak-7':
    'A full week without missing. Not because it was easy — because you decided it mattered.',
  'streak-3':
    'Three days running. This is how it starts: not with a big day, with a few small ones that do not stop.',
  'first-ten':
    'Ten minutes in. That is the hardest ten there are — everything after this is easier.',
  'first-session':
    'You started. Whatever the numbers say tonight, you opened it and you did something. That is the whole trick.',
};

const HEADINGS: Record<NoteMoment, string> = {
  'exam-tomorrow': 'Before tomorrow',
  'after-exam': 'That one is done',
  'streak-30': 'Thirty days',
  'streak-7': 'A week',
  'streak-3': 'Three days',
  'first-ten': 'First ten minutes',
  'first-session': 'You started',
};

export function noteHeading(id: NoteMoment): string {
  return HEADINGS[id];
}

export interface NoteInput {
  entries: Entry[];
  exams: Exam[];
  now: Date;
  /** Ids she has already been shown. */
  seen: string[];
}

/**
 * The one note worth showing right now, or null. Time-sensitive moments come
 * first: a note about tomorrow's exam is useless the day after.
 */
export function nextNote({ entries, exams, now, seen }: NoteInput): PersonalNote | null {
  const has = (id: NoteMoment) => seen.includes(id);
  const offer = (id: NoteMoment): PersonalNote | null =>
    has(id) ? null : { id, text: NOTES[id] };

  const tomorrow = dayKey(addDays(now, 1));
  const yesterday = dayKey(addDays(now, -1));

  const openExams = exams.filter((exam) => !exam.done);
  if (openExams.some((exam) => exam.date === tomorrow)) return offer('exam-tomorrow');
  if (exams.some((exam) => exam.done && exam.date === yesterday)) return offer('after-exam');

  const run = streaks(entries, now).current;
  if (run >= 30 && !has('streak-30')) return offer('streak-30');
  if (run >= 7 && !has('streak-7')) return offer('streak-7');
  if (run >= 3 && !has('streak-3')) return offer('streak-3');

  // "You started" comes before "ten minutes in": on the first day both are true,
  // and the first one is the moment that actually matters. It is only true on the
  // day she actually began — she must not be congratulated for starting months ago.
  const beganToday =
    entries.length > 0 &&
    entries.every((entry) => dayKey(new Date(entry.date)) >= dayKey(now)) &&
    entries.some((entry) => dayKey(new Date(entry.date)) === dayKey(now));
  if (beganToday && !has('first-session')) return offer('first-session');
  if (studyMinutes(entries, dayRange(now)) >= 10 && !has('first-ten')) return offer('first-ten');

  return null;
}

/**
 * The notes she has already read, newest last — so Profile can show them again
 * instead of a message that appeared once and vanished for good.
 */
export function readNotes(seen: string[]): PersonalNote[] {
  return (Object.keys(NOTES) as NoteMoment[])
    .filter((id) => seen.includes(id))
    .map((id) => ({ id, text: NOTES[id] }));
}
