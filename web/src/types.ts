import type { Equipment, GroupName } from './library';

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
  /** The working weight of the heaviest set, in kg. Optional: she may not track it. */
  weightKg?: number;
  distanceKm?: number;
  notes?: string;
  /** The routine this session came from, when it came from one. */
  routineId?: string;
  /** What she actually did, movement by movement, when the session came from a routine. */
  moves?: LoggedMove[];
}

/** One movement as it was actually completed. */
export interface LoggedMove {
  name: string;
  sets: number;
  reps: number;
  weightKg?: number;
}

/** One movement inside a live session, with what she has ticked off so far. */
export interface SessionMove {
  name: string;
  targetSets: number;
  sets: number;
  reps: number;
  weightKg?: number;
}

/** One movement inside a saved routine. */
export interface RoutineExercise {
  name: string;
  sets: number;
  reps: number;
  /** Her working weight, if she uses one. */
  weightKg?: number;
  /** Rest after each set of this movement, in seconds. */
  restSeconds: number;
}

/** A workout she can start again without retyping it: "Glutes & Legs". */
export interface Routine {
  id: string;
  name: string;
  /** The activity it is logged as, so history and stats line up. */
  activity: string;
  mode: WorkoutMode;
  exercises: RoutineExercise[];
  notes?: string;
}

/* ── Study ───────────────────────────────────────────────── */

export const SUBJECT_COLORS = [
  'blush',
  'rose',
  'lavender',
  'peach',
  'mint',
  'sky',
  'sand',
  'plum',
] as const;
export type SubjectColor = (typeof SUBJECT_COLORS)[number];

export const SUBJECT_ICONS = ['book', 'sparkle', 'bolt', 'target', 'flag', 'clock'] as const;
export type SubjectIcon = (typeof SUBJECT_ICONS)[number];

/** The parts of a subject she decides: how it looks, how much, and what it is. */
export interface SubjectInfo {
  color: SubjectColor;
  icon: SubjectIcon;
  /** Minutes a week she is aiming for in this subject. 0 = no target. */
  weeklyGoal: number;
  note: string;
}

export const DEFAULT_SUBJECT_INFO: SubjectInfo = {
  color: 'blush',
  icon: 'book',
  weeklyGoal: 0,
  note: '',
};

export type AssignmentStatus = 'todo' | 'doing' | 'done';
export type Priority = 'low' | 'normal' | 'high';

export interface Assignment {
  id: string;
  title: string;
  subject: string;
  /** When it is due, ISO. */
  due: string;
  priority: Priority;
  status: AssignmentStatus;
  notes?: string;
  createdAt: string;
  doneAt?: string;
}

export interface RevisionItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Exam {
  id: string;
  title: string;
  subject: string;
  /** yyyy-mm-dd, in her local calendar. */
  date: string;
  time?: string;
  notes?: string;
  revision: RevisionItem[];
  done: boolean;
}

export interface StudyNote {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  /** Set when the note came from a session. */
  entryId?: string;
}

/** One weekly study slot: Monday = 0. */
export interface Slot {
  id: string;
  weekday: number;
  subject: string;
  /** HH:MM, 24 hour. */
  start: string;
  end: string;
}

export interface Pomodoro {
  focus: number;
  break: number;
  longBreak: number;
  /** Blocks before a long break. */
  cycles: number;
}

export const DEFAULT_POMODORO: Pomodoro = { focus: 25, break: 5, longBreak: 15, cycles: 4 };

export const POMODORO_PRESETS: { label: string; focus: number; break: number }[] = [
  { label: '25 / 5', focus: 25, break: 5 },
  { label: '50 / 10', focus: 50, break: 10 },
  { label: '15 / 3', focus: 15, break: 3 },
];

/** Which dashboard cards she wants on Home. Everything defaults to on. */
export interface DashboardPrefs {
  motivation: boolean;
  plan: boolean;
  streaks: boolean;
  weekStrip: boolean;
  weekTotals: boolean;
  recent: boolean;
  assignments: boolean;
  exams: boolean;
  studyPlan: boolean;
}

export const DASHBOARD_CARDS: { key: keyof DashboardPrefs; label: string; sub: string }[] = [
  { key: 'motivation', label: 'Daily line', sub: 'One sentence, chosen by the day' },
  { key: 'plan', label: 'Today\u2019s plan', sub: 'The routine you put on today' },
  { key: 'streaks', label: 'Streaks', sub: 'Study and training, separately' },
  { key: 'weekStrip', label: 'Week strip', sub: 'The seven days around today' },
  { key: 'weekTotals', label: 'This week', sub: 'Focus minutes and workouts' },
  { key: 'recent', label: 'Recent activity', sub: 'Your last few entries' },
  { key: 'assignments', label: 'Due soon', sub: 'Assignments, soonest first' },
  { key: 'exams', label: 'Next exam', sub: 'How many days are left' },
  { key: 'studyPlan', label: 'Today\u2019s study', sub: 'From your weekly timetable' },
];

export const DEFAULT_DASHBOARD: DashboardPrefs = {
  motivation: true,
  plan: true,
  streaks: true,
  weekStrip: true,
  weekTotals: true,
  recent: true,
  assignments: true,
  exams: true,
  studyPlan: true,
};

export const PLAN_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type PlanDay = (typeof PLAN_DAYS)[number];

/** Which routine she means to do on each weekday. Missing = a rest day. */
export type WeekPlan = Partial<Record<PlanDay, string>>;

/** A movement she added to the library herself. */
export interface CustomExercise {
  name: string;
  group: GroupName;
  equipment: Equipment;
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
  /** Workouts she has saved to start again. */
  routines: Routine[];
  /** What she plans to train on each weekday. */
  plan: WeekPlan;
  /** Which Home cards she keeps. */
  dashboard: DashboardPrefs;
  /** Movements she starred in the library. */
  favouriteExercises: string[];
  /** Movements she added herself. */
  exercises: CustomExercise[];
  /** Only used for the calorie estimate, which is labelled as one. */
  bodyWeightKg?: number;
  /** Workouts she aims for in a week. */
  weeklyWorkouts: number;
  /** Minutes of movement she aims for in a week. */
  weeklyMoveMinutes: number;
  /** Colour, icon, weekly target and a line about each subject. */
  subjectInfo: Record<string, SubjectInfo>;
  /** Her focus/break rhythm. */
  pomodoro: Pomodoro;
}

export interface TimerState {
  subject: string;
  /** Epoch ms when a break ends, when she is on one. */
  breakUntil?: number | null;
  /** Focus blocks finished today, so the long break knows when it is due. */
  blocksDone?: number;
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
  /** How many sets she is going for; 0 when it isn't a set-based session. */
  targetSets: number;
  /** Rest between sets, in seconds. */
  restSeconds: number;
  /** Set when the session was started from a saved routine. */
  routineId?: string;
  /** Movement by movement, when the session came from a routine. Empty otherwise. */
  moves: SessionMove[];
  /** Which movement she is on. */
  moveIndex: number;
  /** Epoch ms when the rest between sets ends; null when not resting. */
  restUntil: number | null;
}

export interface PersistedState {
  version: number;
  entries: Entry[];
  settings: Settings;
  timer: TimerState;
  workout: WorkoutSession;
  assignments: Assignment[];
  exams: Exam[];
  notes: StudyNote[];
  slots: Slot[];
}

export interface EntryDraft {
  kind: EntryKind;
  title: string;
  minutes?: number;
  sets?: number;
  reps?: number;
  weightKg?: number;
  distanceKm?: number;
  notes?: string;
  routineId?: string;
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
  'Cycling',
  'Rowing',
  'Yoga',
  'Dance',
  'Netball',
  'Football',
  'Other',
] as const;

export const CARDIO_ACTIVITIES = new Set([
  'Running',
  'Walking',
  'Cycling',
  'Rowing',
  'Dance',
  'Netball',
  'Football',
]);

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
