export type EntryKind = 'study' | 'workout';

export type WorkoutMode = 'strength' | 'cardio';

export interface Entry {
  id: string;
  kind: EntryKind;
  /** Subject for study, activity name for workouts. */
  title: string;
  /** ISO 8601 timestamp of when the activity happened. */
  date: string;
  /** Study minutes, or cardio duration in minutes. */
  minutes?: number;
  sets?: number;
  reps?: number;
  distanceKm?: number;
  notes?: string;
}

/** Something she does that isn't in the built-in list, and how she logs it. */
export interface CustomActivity {
  name: string;
  mode: WorkoutMode;
}

export interface Settings {
  name: string;
  dailyStudyGoal: number;
  remindersEnabled: boolean;
  reminderTime: string;
  /** ISO timestamp of the last export; drives the backup nudge in Profile. */
  lastBackupAt?: string;
  /** Her own study subjects, beyond the defaults. */
  subjects: string[];
  /** Her own activities, beyond the defaults, each with its own logging mode. */
  activities: CustomActivity[];
}

export interface TimerState {
  subject: string;
  /** Epoch ms when the current run segment began; null when paused/idle. */
  startedAt: number | null;
  /** Milliseconds banked from previous run segments of this session. */
  accumulatedMs: number;
  running: boolean;
}

/** A live workout, tracked the same way as the study timer: from timestamps. */
export interface WorkoutSession {
  activity: string;
  /** Epoch ms when the current run segment began; null while paused. */
  startedAt: number | null;
  accumulatedMs: number;
  running: boolean;
  /** Sets ticked off in this session. */
  setsDone: number;
  /** Epoch ms when the rest between sets ends; null when not resting. */
  restUntil: number | null;
}

export interface PersistedState {
  version: number;
  entries: Entry[];
  settings: Settings;
  timer: TimerState;
  workout: WorkoutSession;
}

export interface EntryDraft {
  kind: EntryKind;
  title: string;
  minutes?: number;
  sets?: number;
  reps?: number;
  distanceKm?: number;
  notes?: string;
}

export const STUDY_SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'History',
  'Geography',
  'Other',
] as const;

export const WORKOUT_ACTIVITIES = [
  'Strength training',
  'Running',
  'Walking',
  'Yoga',
  'Dance',
  'Netball',
  'Football',
  'Other',
] as const;

export const CARDIO_ACTIVITIES = new Set(['Running', 'Walking', 'Dance', 'Netball', 'Football']);

export function workoutModeFor(activity: string): WorkoutMode {
  return CARDIO_ACTIVITIES.has(activity) ? 'cardio' : 'strength';
}

/**
 * How to log a given activity: her own definition wins, otherwise the built-in
 * list decides. A custom "Hockey" set to cardio is logged as cardio everywhere,
 * including when she edits it later.
 */
export function activityMode(activity: string, custom: CustomActivity[] = []): WorkoutMode {
  const found = custom.find((a) => a.name === activity);
  return found ? found.mode : workoutModeFor(activity);
}

/** Defaults plus hers, de-duplicated, in the order she'll reach for them. */
export function subjectOptions(custom: string[] = []): string[] {
  return [...STUDY_SUBJECTS, ...custom];
}

export function activityOptions(custom: CustomActivity[] = []): string[] {
  return [...WORKOUT_ACTIVITIES, ...custom.map((a) => a.name)];
}
