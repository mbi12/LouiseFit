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

export interface Settings {
  name: string;
  dailyStudyGoal: number;
  remindersEnabled: boolean;
  reminderTime: string;
  /** ISO timestamp of the last export; drives the backup nudge in Profile. */
  lastBackupAt?: string;
}

export interface TimerState {
  subject: string;
  /** Epoch ms when the current run segment began; null when paused/idle. */
  startedAt: number | null;
  /** Milliseconds banked from previous run segments of this session. */
  accumulatedMs: number;
  running: boolean;
}

export interface PersistedState {
  version: number;
  entries: Entry[];
  settings: Settings;
  timer: TimerState;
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
