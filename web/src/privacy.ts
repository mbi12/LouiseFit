/**
 * What is on the phone, in plain numbers, so the privacy claim in Profile is
 * something she can check rather than something the app asserts.
 *
 * This file is deliberately boring: it counts what exists and names the storage
 * keys the app writes. Nothing here talks to a network, because nothing in the
 * app does.
 */

import type {
  Assignment,
  Checkin,
  Entry,
  Exam,
  Habit,
  Reminder,
  Settings,
  Slot,
  StudyNote,
} from './types';

/** Only the parts of the app's state that hold something about her. */
export interface PrivacyInput {
  entries: Entry[];
  settings: Settings;
  checkins: Checkin[];
  habits: Habit[];
  assignments: Assignment[];
  exams: Exam[];
  notes: StudyNote[];
  slots: Slot[];
  reminders: Reminder[];
}

/** Every key this app writes. Kept here so the claim can be verified in one place. */
export const STORAGE_KEYS = [
  'louisefit:state',
  'louisefit:goalParty',
  'louisefit:onboarded',
] as const;

export interface InventoryRow {
  label: string;
  value: string;
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Everything personal in the app, counted. Empty things are listed as "none"
 * rather than hidden, because "nothing" is also worth knowing.
 */
export function privacyInventory(state: PrivacyInput): InventoryRow[] {
  const { settings, entries } = state;
  const study = entries.filter((e) => e.kind === 'study').length;
  const workouts = entries.filter((e) => e.kind === 'workout').length;
  const withNotes = entries.filter((e) => (e.notes ?? '').trim()).length;

  return [
    { label: 'Study sessions', value: plural(study, 'session') },
    { label: 'Workouts', value: plural(workouts, 'workout') },
    { label: 'Sessions with a note on them', value: plural(withNotes, 'session') },
    { label: 'Days checked in', value: plural(state.checkins.length, 'day') },
    { label: 'Habits', value: plural(state.habits.length, 'habit') },
    { label: 'Assignments', value: plural(state.assignments.length, 'assignment') },
    { label: 'Exams', value: plural(state.exams.length, 'exam') },
    { label: 'Notes', value: plural(state.notes.length, 'note') },
    { label: 'Timetable slots', value: plural(state.slots.length, 'slot') },
    { label: 'Subjects', value: plural(settings.subjects.length, 'subject') },
    { label: 'Saved routines', value: plural(settings.routines.length, 'routine') },
    { label: 'Her name', value: settings.name.trim() ? 'saved' : 'not entered' },
    { label: 'Her photo', value: settings.avatar ? 'saved' : 'none' },
    { label: 'Your message', value: settings.letter?.trim() ? 'saved' : 'none' },
    {
      label: 'Cycle dates',
      value: settings.cycle.lastStart ? 'saved' : 'none',
    },
    { label: 'Body weight', value: settings.bodyWeightKg ? 'saved' : 'none' },
    { label: 'Reminders', value: plural(state.reminders.length, 'reminder') },
  ];
}

export interface Sensitive {
  photo: boolean;
  letter: boolean;
  cycle: boolean;
}

/** The three things most worth being able to delete on their own. */
export function sensitiveThings(state: PrivacyInput): Sensitive {
  return {
    photo: Boolean(state.settings.avatar),
    letter: Boolean(state.settings.letter?.trim()),
    cycle: Boolean(state.settings.cycle.lastStart),
  };
}

/** Which of this app's keys are actually present in this browser right now. */
export function presentKeys(store: Pick<Storage, 'getItem'>): string[] {
  return STORAGE_KEYS.filter((key) => {
    try {
      return store.getItem(key) !== null;
    } catch {
      return false;
    }
  });
}
