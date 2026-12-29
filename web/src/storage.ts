import { STUDY_SUBJECTS, WORKOUT_ACTIVITIES } from './types';
import type {
  CustomActivity,
  Entry,
  PersistedState,
  Settings,
  TimerState,
  WorkoutMode,
  WorkoutSession,
} from './types';

const STORAGE_KEY = 'louisefit:state';
export const SCHEMA_VERSION = 3;

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  dailyStudyGoal: 60,
  remindersEnabled: false,
  reminderTime: '18:00',
  subjects: [],
  activities: [],
};

export const IDLE_WORKOUT: WorkoutSession = {
  activity: '',
  startedAt: null,
  accumulatedMs: 0,
  running: false,
  setsDone: 0,
  restUntil: null,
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
    distanceKm: num(raw.distanceKm),
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
  };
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
  };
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
    // A rest that ended while the app was closed is over, not pending.
    restUntil: (() => {
      const until = num(raw.restUntil) ?? null;
      return until !== null && until > Date.now() ? until : null;
    })(),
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
  return {
    version: SCHEMA_VERSION,
    entries,
    settings: sanitizeSettings(parsed.settings, base.settings),
    timer: sanitizeTimer(parsed.timer, base.timer),
    workout: sanitizeWorkout(parsed.workout, base.workout),
  };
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
  return {
    version: SCHEMA_VERSION,
    entries,
    settings: sanitizeSettings(raw.settings, base.settings),
    timer: sanitizeTimer(raw.timer, base.timer),
    workout: sanitizeWorkout(raw.workout, base.workout),
  };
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
  };

  return {
    state: {
      version: SCHEMA_VERSION,
      entries,
      settings,
      timer: current.timer,
      workout: current.workout,
    },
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
