import type { Entry, PersistedState, Settings, TimerState } from './types';

const STORAGE_KEY = 'louisefit:state';
export const SCHEMA_VERSION = 2;

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  dailyStudyGoal: 60,
  remindersEnabled: false,
  reminderTime: '18:00',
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
  };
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

export function emptyState(): PersistedState {
  return {
    version: SCHEMA_VERSION,
    entries: [],
    settings: { ...DEFAULT_SETTINGS },
    timer: { ...IDLE_TIMER },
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
