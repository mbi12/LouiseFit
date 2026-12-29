import { DEFAULT_DASHBOARD, PLAN_DAYS, STUDY_SUBJECTS, WORKOUT_ACTIVITIES } from './types';
import { EQUIPMENT, LIBRARY_GROUPS, type Equipment, type GroupName } from './library';
import type {
  CustomActivity,
  CustomExercise,
  DashboardPrefs,
  Entry,
  LoggedMove,
  PersistedState,
  Routine,
  RoutineExercise,
  SessionMove,
  Settings,
  TimerState,
  WeekPlan,
  WorkoutMode,
  WorkoutSession,
} from './types';

const STORAGE_KEY = 'louisefit:state';
export const SCHEMA_VERSION = 7;

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  dailyStudyGoal: 60,
  remindersEnabled: false,
  reminderTime: '18:00',
  subjects: [],
  activities: [],
  routines: [],
  plan: {},
  dashboard: { ...DEFAULT_DASHBOARD },
  favouriteExercises: [],
  exercises: [],
  weeklyWorkouts: 3,
  weeklyMoveMinutes: 90,
};

export const IDLE_WORKOUT: WorkoutSession = {
  activity: '',
  startedAt: null,
  accumulatedMs: 0,
  running: false,
  setsDone: 0,
  targetSets: 0,
  restSeconds: 60,
  restUntil: null,
  moves: [],
  moveIndex: 0,
};

export const IDLE_TIMER: TimerState = {
  subject: 'Mathematics',
  startedAt: null,
  accumulatedMs: 0,
  running: false,
};

export function newId(): string {
  const c = globalThis.crypto;
  if (c && 'randomUUID' in c) return c.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

/** A weight is only real if it is above zero — 0 kg means "not recorded". */
function positive(v: unknown): number | undefined {
  const n = num(v);
  return n !== undefined && n > 0 ? n : undefined;
}

/** Drops anything malformed instead of crashing the app on a bad payload. */
export function sanitizeEntry(raw: unknown): Entry | null {
  if (!isRecord(raw)) return null;
  const kind = raw.kind === 'study' || raw.kind === 'workout' ? raw.kind : null;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const date = typeof raw.date === 'string' ? raw.date : '';
  if (!kind || !title || !date) return null;
  if (Number.isNaN(new Date(date).getTime())) return null;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : newId();
  return {
    id,
    kind,
    title,
    date,
    minutes: num(raw.minutes),
    sets: num(raw.sets),
    reps: num(raw.reps),
    weightKg: positive(raw.weightKg),
    distanceKm: num(raw.distanceKm),
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    routineId: typeof raw.routineId === 'string' && raw.routineId ? raw.routineId : undefined,
    moves: sanitizeLoggedMoves(raw.moves),
  };
}

function sanitizeLoggedMoves(raw: unknown): LoggedMove[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: LoggedMove[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
    if (!name) continue;
    out.push({
      name,
      sets: Math.min(20, Math.max(0, Math.round(num(item.sets) ?? 0))),
      reps: Math.min(100, Math.max(0, Math.round(num(item.reps) ?? 0))),
      weightKg: positive(item.weightKg),
    });
    if (out.length >= 20) break;
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeSettings(raw: unknown, base: Settings): Settings {
  if (!isRecord(raw)) return base;
  const goal = num(raw.dailyStudyGoal);
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : base.name,
    dailyStudyGoal:
      goal !== undefined && goal >= 5 && goal <= 600 ? Math.round(goal) : base.dailyStudyGoal,
    remindersEnabled:
      typeof raw.remindersEnabled === 'boolean' ? raw.remindersEnabled : base.remindersEnabled,
    reminderTime:
      typeof raw.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(raw.reminderTime)
        ? raw.reminderTime
        : base.reminderTime,
    lastBackupAt:
      typeof raw.lastBackupAt === 'string' && !Number.isNaN(new Date(raw.lastBackupAt).getTime())
        ? raw.lastBackupAt
        : base.lastBackupAt,
    subjects: sanitizeNames(raw.subjects, base.subjects),
    activities: sanitizeActivities(raw.activities, base.activities),
    routines: sanitizeRoutines(raw.routines, base.routines),
    plan: sanitizePlan(raw.plan, base.plan),
    dashboard: sanitizeDashboard(raw.dashboard, base.dashboard),
    favouriteExercises: sanitizeFavourites(raw.favouriteExercises, base.favouriteExercises),
    exercises: sanitizeExercises(raw.exercises, base.exercises),
    bodyWeightKg: weight(raw.bodyWeightKg) ?? base.bodyWeightKg,
    weeklyWorkouts:
      num(raw.weeklyWorkouts) !== undefined
        ? Math.min(21, Math.max(0, Math.round(num(raw.weeklyWorkouts) as number)))
        : base.weeklyWorkouts,
    weeklyMoveMinutes:
      num(raw.weeklyMoveMinutes) !== undefined
        ? Math.min(1200, Math.max(0, Math.round(num(raw.weeklyMoveMinutes) as number)))
        : base.weeklyMoveMinutes,
  };
}

/** A sane body weight, or nothing. Used only for the calorie estimate. */
function weight(v: unknown): number | undefined {
  const n = positive(v);
  return n !== undefined && n >= 25 && n <= 250 ? Math.round(n * 10) / 10 : undefined;
}

function sanitizeFavourites(raw: unknown, base: string[]): string[] {
  if (!Array.isArray(raw)) return base;
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const name = item.trim().slice(0, 40);
    if (!name) continue;
    if (out.some((n) => n.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
    if (out.length >= 50) break;
  }
  return out;
}

const MAX_CUSTOM_EXERCISES = 30;

function sanitizeExercises(raw: unknown, base: CustomExercise[]): CustomExercise[] {
  if (!Array.isArray(raw)) return base;
  const out: CustomExercise[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
    if (!name) continue;
    if (out.some((e) => e.name.toLowerCase() === name.toLowerCase())) continue;
    const group =
      typeof item.group === 'string' && LIBRARY_GROUPS.includes(item.group as GroupName)
        ? (item.group as GroupName)
        : 'Full body';
    const equipment =
      typeof item.equipment === 'string' && EQUIPMENT.includes(item.equipment as Equipment)
        ? (item.equipment as Equipment)
        : 'Bodyweight';
    out.push({ name, group, equipment });
    if (out.length >= MAX_CUSTOM_EXERCISES) break;
  }
  return out;
}

/** Unknown keys are ignored; a card she has never touched stays on. */
function sanitizeDashboard(raw: unknown, base: DashboardPrefs): DashboardPrefs {
  if (!isRecord(raw)) return base;
  const out = { ...base };
  for (const key of Object.keys(base) as (keyof DashboardPrefs)[]) {
    const value = raw[key];
    if (typeof value === 'boolean') out[key] = value;
  }
  return out;
}

const MAX_CUSTOM = 20;

/** Trimmed, de-duplicated, capped strings — she can name 20 things, not 2 000. */
function sanitizeNames(raw: unknown, base: string[]): string[] {
  if (!Array.isArray(raw)) return base;
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const name = item.trim().slice(0, 30);
    if (!name) continue;
    // A name that is already in the built-in list is not a custom one.
    if (STUDY_SUBJECTS.some((n) => n.toLowerCase() === name.toLowerCase())) continue;
    if (out.some((n) => n.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
    if (out.length >= MAX_CUSTOM) break;
  }
  return out;
}

function sanitizeActivities(raw: unknown, base: CustomActivity[]): CustomActivity[] {
  if (!Array.isArray(raw)) return base;
  const out: CustomActivity[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 30) : '';
    if (!name) continue;
    const mode: WorkoutMode = item.mode === 'cardio' ? 'cardio' : 'strength';
    if (WORKOUT_ACTIVITIES.some((a) => a.toLowerCase() === name.toLowerCase())) continue;
    if (out.some((a) => a.name.toLowerCase() === name.toLowerCase())) continue;
    out.push({ name, mode });
    if (out.length >= MAX_CUSTOM) break;
  }
  return out;
}

const MAX_ROUTINES = 20;
const MAX_ROUTINE_ITEMS = 20;

function sanitizeExercise(raw: unknown): RoutineExercise | null {
  if (!isRecord(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 40) : '';
  if (!name) return null;
  const clamp = (v: unknown, lo: number, hi: number, fallback: number) => {
    const n = num(v);
    return n === undefined ? fallback : Math.min(hi, Math.max(lo, Math.round(n)));
  };
  return {
    name,
    sets: clamp(raw.sets, 1, 20, 3),
    reps: clamp(raw.reps, 1, 100, 10),
    weightKg: positive(raw.weightKg),
    restSeconds: clamp(raw.restSeconds, 0, 600, 60),
  };
}

function sanitizeRoutines(raw: unknown, base: Routine[]): Routine[] {
  if (!Array.isArray(raw)) return base;
  const out: Routine[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
    if (!name) continue;
    if (out.some((r) => r.name.toLowerCase() === name.toLowerCase())) continue;
    const activity =
      typeof item.activity === 'string' && item.activity.trim()
        ? item.activity.trim().slice(0, 40)
        : 'Strength training';
    const exercises = Array.isArray(item.exercises)
      ? item.exercises
          .map(sanitizeExercise)
          .filter((e): e is RoutineExercise => e !== null)
          .slice(0, MAX_ROUTINE_ITEMS)
      : [];
    out.push({
      id: typeof item.id === 'string' && item.id ? item.id : newId(),
      name,
      activity,
      mode: item.mode === 'cardio' ? 'cardio' : 'strength',
      exercises,
      notes: typeof item.notes === 'string' ? item.notes.slice(0, 140) : undefined,
    });
    if (out.length >= MAX_ROUTINES) break;
  }
  return out;
}

/** A plan entry that points at a routine that no longer exists is simply dropped. */
function sanitizePlan(raw: unknown, base: WeekPlan, routines?: Routine[]): WeekPlan {
  const source = isRecord(raw) ? raw : null;
  const out: WeekPlan = {};
  for (const day of PLAN_DAYS) {
    const id = source ? source[day] : undefined;
    if (typeof id !== 'string' || !id) continue;
    if (routines && !routines.some((r) => r.id === id)) continue;
    out[day] = id;
  }
  return source ? out : base;
}

function sanitizeTimer(raw: unknown, base: TimerState): TimerState {
  if (!isRecord(raw)) return base;
  const running = raw.running === true;
  const startedAt = num(raw.startedAt) ?? null;
  const accumulatedMs = Math.max(0, num(raw.accumulatedMs) ?? 0);
  return {
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject : base.subject,
    running: running && startedAt !== null,
    startedAt: running && startedAt !== null ? startedAt : null,
    accumulatedMs,
  };
}

function sanitizeSessionMoves(raw: unknown): SessionMove[] {
  if (!Array.isArray(raw)) return [];
  const out: SessionMove[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 40) : '';
    if (!name) continue;
    out.push({
      name,
      targetSets: Math.min(20, Math.max(1, Math.round(num(item.targetSets) ?? 3))),
      sets: Math.min(20, Math.max(0, Math.round(num(item.sets) ?? 0))),
      reps: Math.min(100, Math.max(1, Math.round(num(item.reps) ?? 10))),
      weightKg: positive(item.weightKg),
    });
    if (out.length >= 20) break;
  }
  return out;
}

function sanitizeWorkout(raw: unknown, base: WorkoutSession): WorkoutSession {
  if (!isRecord(raw)) return base;
  const running = raw.running === true;
  const startedAt = num(raw.startedAt) ?? null;
  return {
    activity: typeof raw.activity === 'string' ? raw.activity.slice(0, 40) : base.activity,
    accumulatedMs: Math.max(0, num(raw.accumulatedMs) ?? 0),
    running: running && startedAt !== null,
    startedAt: running && startedAt !== null ? startedAt : null,
    setsDone: Math.max(0, Math.round(num(raw.setsDone) ?? 0)),
    targetSets: Math.max(0, Math.round(num(raw.targetSets) ?? base.targetSets)),
    restSeconds: Math.min(600, Math.max(0, Math.round(num(raw.restSeconds) ?? base.restSeconds))),
    routineId: typeof raw.routineId === 'string' && raw.routineId ? raw.routineId : undefined,
    moves: sanitizeSessionMoves(raw.moves),
    moveIndex: Math.max(0, Math.round(num(raw.moveIndex) ?? 0)),
    // A rest that ended while the app was closed is over, not pending.
    restUntil: (() => {
      const until = num(raw.restUntil) ?? null;
      return until !== null && until > Date.now() ? until : null;
    })(),
  };
}

/** Drops plan entries pointing at routines that aren't there. */
function linkPlan(state: PersistedState): PersistedState {
  return {
    ...state,
    settings: {
      ...state.settings,
      plan: sanitizePlan(state.settings.plan, {}, state.settings.routines),
    },
  };
}

export function emptyState(): PersistedState {
  return {
    version: SCHEMA_VERSION,
    entries: [],
    settings: { ...DEFAULT_SETTINGS },
    timer: { ...IDLE_TIMER },
    workout: { ...IDLE_WORKOUT },
  };
}

export function loadState(): PersistedState {
  const base = emptyState();
  let rawText: string | null = null;
  try {
    rawText = localStorage.getItem(STORAGE_KEY);
  } catch {
    return base; // private mode / storage disabled
  }
  if (!rawText) return base;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return base;
  }
  if (!isRecord(parsed)) return base;
  const entries = Array.isArray(parsed.entries)
    ? parsed.entries.map(sanitizeEntry).filter((e): e is Entry => e !== null)
    : [];
  return linkPlan({
    version: SCHEMA_VERSION,
    entries,
    settings: sanitizeSettings(parsed.settings, base.settings),
    timer: sanitizeTimer(parsed.timer, base.timer),
    workout: sanitizeWorkout(parsed.workout, base.workout),
  });
}

/**
 * Turn an arbitrary object (a restored file, a corrupted payload) into a state
 * the app can trust. Anything malformed is dropped, never thrown on.
 */
export function sanitizeState(raw: unknown): PersistedState | null {
  if (!isRecord(raw)) return null;
  const base = emptyState();
  const entries = Array.isArray(raw.entries)
    ? raw.entries.map(sanitizeEntry).filter((e): e is Entry => e !== null)
    : [];
  return linkPlan({
    version: SCHEMA_VERSION,
    entries,
    settings: sanitizeSettings(raw.settings, base.settings),
    timer: sanitizeTimer(raw.timer, base.timer),
    workout: sanitizeWorkout(raw.workout, base.workout),
  });
}

export interface ImportResult {
  state: PersistedState;
  added: number;
  skipped: number;
}

/**
 * Merge a backup into what is already here. Entries are matched by id, so
 * restoring a file twice can't double anything, and anything she logged after
 * taking the backup survives.
 */
export function mergeImport(current: PersistedState, raw: unknown): ImportResult | string {
  const incoming = sanitizeState(raw);
  if (!incoming) return 'That file is not a LouiseFit backup.';
  if (incoming.entries.length === 0 && !isRecord((raw as Record<string, unknown>).settings)) {
    return 'That backup has no entries in it.';
  }

  const byId = new Map(current.entries.map((e) => [e.id, e]));
  let added = 0;
  let skipped = 0;
  for (const entry of incoming.entries) {
    if (byId.has(entry.id)) {
      skipped += 1;
      continue;
    }
    byId.set(entry.id, entry);
    added += 1;
  }

  const entries = [...byId.values()].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  // Her *current* setup wins: a month-old backup must not quietly reset the goal
  // she has since changed, or turn reminders off. The file only fills blanks and
  // adds the names it knows that she doesn't.
  const settings: Settings = {
    ...current.settings,
    name: current.settings.name || incoming.settings.name,
    subjects: sanitizeNames(
      [...current.settings.subjects, ...incoming.settings.subjects],
      current.settings.subjects,
    ),
    activities: sanitizeActivities(
      [...current.settings.activities, ...incoming.settings.activities],
      current.settings.activities,
    ),
    routines: sanitizeRoutines(
      [...current.settings.routines, ...incoming.settings.routines],
      current.settings.routines,
    ),
  };

  return {
    state: linkPlan({
      version: SCHEMA_VERSION,
      entries,
      settings,
      timer: current.timer,
      workout: current.workout,
    }),
    added,
    skipped,
  };
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, version: SCHEMA_VERSION }));
  } catch {
    // Storage full or unavailable — the UI already shows everything in memory.
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
