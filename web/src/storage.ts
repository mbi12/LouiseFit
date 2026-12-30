import {
  DEFAULT_CYCLE,
  DEFAULT_DASHBOARD,
  DEFAULT_POMODORO,
  DEFAULT_SUBJECT_INFO,
  PLAN_DAYS,
  STUDY_SUBJECTS,
  SUBJECT_COLORS,
  SUBJECT_ICONS,
  WORKOUT_ACTIVITIES,
} from './types';
import { EQUIPMENT, LIBRARY_GROUPS, type Equipment, type GroupName } from './library';
import type {
  Assignment,
  Checkin,
  CustomActivity,
  CycleInfo,
  Habit,
  CustomExercise,
  DashboardPrefs,
  Entry,
  Exam,
  LoggedMove,
  PersistedState,
  Pomodoro,
  Reminder,
  ReminderKind,
  RevisionItem,
  Routine,
  RoutineExercise,
  SessionMove,
  Settings,
  Slot,
  StudyNote,
  SubjectInfo,
  TimerState,
  WeekPlan,
  WorkoutMode,
  WorkoutSession,
} from './types';

import { keepCopy, keepPreMigration, recoverCopy } from './safety';

const STORAGE_KEY = 'louisefit:state';
export const SCHEMA_VERSION = 12;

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
  subjectInfo: {},
  pomodoro: { ...DEFAULT_POMODORO },
  waterGoal: 8,
  cycle: { ...DEFAULT_CYCLE },
  seenMilestones: [],
  seenNotes: [],
  night: false,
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
  const age = num(raw.age);
  return {
    name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : base.name,
    // Optional: kept only if it is a plausible whole number of years.
    age: age !== undefined && age >= 10 && age <= 120 ? Math.round(age) : base.age,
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
    subjectInfo: sanitizeSubjectInfo(raw.subjectInfo, base.subjectInfo),
    pomodoro: sanitizePomodoro(raw.pomodoro, base.pomodoro),
    waterGoal:
      num(raw.waterGoal) !== undefined
        ? Math.min(30, Math.max(1, Math.round(num(raw.waterGoal) as number)))
        : base.waterGoal,
    cycle: sanitizeCycle(raw.cycle, base.cycle),
    seenMilestones: sanitizeKeys(raw.seenMilestones, base.seenMilestones),
    seenNotes: sanitizeKeys(raw.seenNotes, base.seenNotes).slice(0, NOTES_LIMIT),
    night: raw.night === true,
    avatar: sanitizeAvatar(raw.avatar),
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

const MAX_SUBJECT_INFO = 30;

function sanitizeSubjectInfo(
  raw: unknown,
  base: Record<string, SubjectInfo>,
): Record<string, SubjectInfo> {
  if (!isRecord(raw)) return base;
  const out: Record<string, SubjectInfo> = {};
  let count = 0;
  for (const [rawName, value] of Object.entries(raw)) {
    if (count >= MAX_SUBJECT_INFO) break;
    const name = rawName.trim().slice(0, 30);
    if (!name || !isRecord(value)) continue;
    const color = (SUBJECT_COLORS as readonly string[]).includes(value.color as string)
      ? (value.color as SubjectInfo['color'])
      : DEFAULT_SUBJECT_INFO.color;
    const icon = (SUBJECT_ICONS as readonly string[]).includes(value.icon as string)
      ? (value.icon as SubjectInfo['icon'])
      : DEFAULT_SUBJECT_INFO.icon;
    const goal = num(value.weeklyGoal);
    out[name] = {
      color,
      icon,
      weeklyGoal: goal !== undefined ? Math.min(3000, Math.max(0, Math.round(goal))) : 0,
      note: typeof value.note === 'string' ? value.note.slice(0, 200) : '',
    };
    count += 1;
  }
  return out;
}

function sanitizePomodoro(raw: unknown, base: Pomodoro): Pomodoro {
  if (!isRecord(raw)) return base;
  const clamp = (v: unknown, lo: number, hi: number, fallback: number) => {
    const n = num(v);
    return n === undefined ? fallback : Math.min(hi, Math.max(lo, Math.round(n)));
  };
  return {
    focus: clamp(raw.focus, 5, 180, base.focus),
    break: clamp(raw.break, 1, 60, base.break),
    longBreak: clamp(raw.longBreak, 5, 120, base.longBreak),
    cycles: clamp(raw.cycles, 1, 12, base.cycles),
  };
}

const MAX_ASSIGNMENTS = 200;
const MAX_EXAMS = 50;
const MAX_NOTES = 300;
const MAX_SLOTS = 60;
const isoSafe = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined;
  return Number.isNaN(new Date(v).getTime()) ? undefined : v;
};

function sanitizeAssignment(raw: unknown): Assignment | null {
  if (!isRecord(raw)) return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  const due = isoSafe(raw.due);
  if (!title || !due) return null;
  const status = raw.status === 'done' || raw.status === 'doing' ? raw.status : 'todo';
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    title,
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject.slice(0, 30) : 'Other',
    due,
    priority: raw.priority === 'high' || raw.priority === 'low' ? raw.priority : 'normal',
    status,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 1000) : undefined,
    createdAt: isoSafe(raw.createdAt) ?? new Date().toISOString(),
    doneAt: isoSafe(raw.doneAt),
  };
}

function sanitizeRevision(raw: unknown): RevisionItem[] {
  if (!Array.isArray(raw)) return [];
  const out: RevisionItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const text = typeof item.text === 'string' ? item.text.trim().slice(0, 200) : '';
    if (!text) continue;
    out.push({ id: typeof item.id === 'string' && item.id ? item.id : newId(), text, done: item.done === true });
    if (out.length >= 50) break;
  }
  return out;
}

function sanitizeExam(raw: unknown): Exam | null {
  if (!isRecord(raw)) return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  const date = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : '';
  if (!title || !date) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    title,
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject.slice(0, 30) : 'Other',
    date,
    time: typeof raw.time === 'string' && /^\d{2}:\d{2}$/.test(raw.time) ? raw.time : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 1000) : undefined,
    revision: sanitizeRevision(raw.revision),
    done: raw.done === true,
  };
}

function sanitizeNote(raw: unknown): StudyNote | null {
  if (!isRecord(raw)) return null;
  const body = typeof raw.body === 'string' ? raw.body.trim().slice(0, 4000) : '';
  if (!body) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject.slice(0, 30) : 'Other',
    body,
    createdAt: isoSafe(raw.createdAt) ?? new Date().toISOString(),
    entryId: typeof raw.entryId === 'string' && raw.entryId ? raw.entryId : undefined,
  };
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function sanitizeSlot(raw: unknown): Slot | null {
  if (!isRecord(raw)) return null;
  const weekday = num(raw.weekday);
  const start = typeof raw.start === 'string' && HHMM.test(raw.start) ? raw.start : '';
  const end = typeof raw.end === 'string' && HHMM.test(raw.end) ? raw.end : '';
  if (weekday === undefined || weekday < 0 || weekday > 6 || !start || !end) return null;
  if (end <= start) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    weekday: Math.round(weekday),
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject.slice(0, 30) : 'Other',
    start,
    end,
  };
}

const MAX_CHECKINS = 400;
const MAX_HABITS = 30;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

function scale(v: unknown): 1 | 2 | 3 | 4 | 5 | undefined {
  const n = num(v);
  if (n === undefined) return undefined;
  const r = Math.round(n);
  return r >= 1 && r <= 5 ? (r as 1 | 2 | 3 | 4 | 5) : undefined;
}

/** A real calendar day, in her own clock, or nothing. */
function dayKey(v: unknown): string | undefined {
  if (typeof v !== 'string' || !DAY_KEY.test(v)) return undefined;
  const d = new Date(`${v}T12:00:00`);
  if (Number.isNaN(d.getTime())) return undefined;
  // Reject 2026-02-31, which Date would roll forward.
  const [y, m, day] = v.split('-').map(Number);
  return d.getFullYear() === y && d.getMonth() + 1 === m && d.getDate() === day ? v : undefined;
}

function sanitizeCheckin(raw: unknown): Checkin | null {
  if (!isRecord(raw)) return null;
  const date = dayKey(raw.date);
  if (!date) return null;
  const sleep = num(raw.sleepHours);
  const water = num(raw.water);
  return {
    id: date,
    date,
    mood: scale(raw.mood),
    energy: scale(raw.energy),
    sleepHours:
      sleep !== undefined && sleep >= 0 && sleep <= 24 ? Math.round(sleep * 2) / 2 : undefined,
    water: water !== undefined && water >= 0 ? Math.min(40, Math.round(water)) : undefined,
    note:
      typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim().slice(0, 300) : undefined,
    createdAt: isoSafe(raw.createdAt) ?? new Date(`${date}T12:00:00`).toISOString(),
  };
}

function sanitizeHabit(raw: unknown): Habit | null {
  if (!isRecord(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const per = num(raw.perWeek);
  const ticks: string[] = [];
  if (Array.isArray(raw.ticks)) {
    for (const t of raw.ticks) {
      const day = dayKey(t);
      if (day && !ticks.includes(day)) ticks.push(day);
      if (ticks.length >= MAX_CHECKINS) break;
    }
  }
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    name,
    perWeek: per !== undefined && per >= 1 && per <= 7 ? Math.round(per) : 7,
    ticks: ticks.sort(),
    createdAt: isoSafe(raw.createdAt) ?? new Date().toISOString(),
    ...(raw.archived === true ? { archived: true } : {}),
  };
}

function sanitizeCycle(raw: unknown, base: CycleInfo): CycleInfo {
  if (!isRecord(raw)) return base;
  const length = num(raw.length);
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
    lastStart: dayKey(raw.lastStart) ?? base.lastStart,
    length: length !== undefined && length >= 20 && length <= 45 ? Math.round(length) : base.length,
  };
}

function sanitizeList<T>(raw: unknown, parse: (v: unknown) => T | null, cap: number): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const parsed = parse(item);
    if (!parsed) continue;
    const id = (parsed as { id?: string }).id;
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    out.push(parsed);
    if (out.length >= cap) break;
  }
  return out;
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
/** A photo small enough to keep in a phone's local storage, or nothing. */
const AVATAR_MAX = 400_000;
function sanitizeAvatar(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) return undefined;
  return raw.length <= AVATAR_MAX ? raw : undefined;
}

/** Plain list of ids or keys: trimmed, de-duplicated, capped. */
const NOTES_LIMIT = 20;

function sanitizeKeys(raw: unknown, base: string[]): string[] {
  if (!Array.isArray(raw)) return base;
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const key = item.trim().slice(0, 60);
    if (!key || out.includes(key)) continue;
    out.push(key);
    if (out.length >= 100) break;
  }
  return out;
}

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
  const breakUntil = num(raw.breakUntil) ?? null;
  return {
    subject: typeof raw.subject === 'string' && raw.subject ? raw.subject : base.subject,
    running: running && startedAt !== null,
    startedAt: running && startedAt !== null ? startedAt : null,
    accumulatedMs,
    // A break that ended while the app was closed is over.
    breakUntil: breakUntil !== null && breakUntil > Date.now() ? breakUntil : null,
    blocksDone: Math.max(0, Math.round(num(raw.blocksDone) ?? 0)),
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
    assignments: [],
    exams: [],
    notes: [],
    slots: [],
    checkins: [],
    habits: [],
    reminders: [],
    firedReminders: [],
  };
}

function readStudy(
  raw: Record<string, unknown>,
): Pick<PersistedState, 'assignments' | 'exams' | 'notes' | 'slots'> {
  return {
    assignments: sanitizeList(raw.assignments, sanitizeAssignment, MAX_ASSIGNMENTS),
    exams: sanitizeList(raw.exams, sanitizeExam, MAX_EXAMS),
    notes: sanitizeList(raw.notes, sanitizeNote, MAX_NOTES),
    slots: sanitizeList(raw.slots, sanitizeSlot, MAX_SLOTS),
  };
}

function readWellness(raw: Record<string, unknown>): Pick<PersistedState, 'checkins' | 'habits'> {
  const checkins = sanitizeList(raw.checkins, sanitizeCheckin, MAX_CHECKINS).sort((a, b) =>
    a.date < b.date ? 1 : -1,
  );
  return {
    checkins,
    habits: sanitizeList(raw.habits, sanitizeHabit, MAX_HABITS),
  };
}

const REMINDER_KINDS: ReminderKind[] = [
  'workout',
  'study',
  'assignment',
  'exam',
  'habit',
  'water',
  'custom',
];

const MAX_REMINDERS = 30;
const MAX_FIRED = 200;

/** A reminder is only real if it has a label, a time and a day it belongs to. */
export function sanitizeReminder(raw: unknown): Reminder | null {
  if (!isRecord(raw)) return null;
  const kind = REMINDER_KINDS.find((k) => k === raw.kind);
  if (!kind) return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 60) : '';
  if (!title) return null;
  const time = typeof raw.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time) ? raw.time : null;
  if (!time) return null;
  const date =
    typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : undefined;
  const days = Array.isArray(raw.days)
    ? [...new Set(raw.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))]
        .sort((a, b) => a - b)
        .slice(0, 7)
    : [];
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    kind,
    title,
    time,
    days: date ? [] : days,
    date,
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
  };
}

function readReminders(raw: Record<string, unknown>): Pick<PersistedState, 'reminders' | 'firedReminders'> {
  const reminders: Reminder[] = [];
  if (Array.isArray(raw.reminders)) {
    for (const item of raw.reminders) {
      const reminder = sanitizeReminder(item);
      if (reminder) reminders.push(reminder);
      if (reminders.length >= MAX_REMINDERS) break;
    }
  }
  const firedReminders = Array.isArray(raw.firedReminders)
    ? raw.firedReminders
        .filter((k): k is string => typeof k === 'string' && k.length <= 80)
        .slice(-MAX_FIRED)
    : [];
  return { reminders, firedReminders };
}

export function loadState(): PersistedState {
  const base = emptyState();
  let rawText: string | null = null;
  try {
    rawText = localStorage.getItem(STORAGE_KEY);
  } catch {
    return base; // private mode / storage disabled
  }
  // The live key has gone: this is exactly what the copies are for. Anything she
  // deleted on purpose took the copies with it (clearState removes every
  // `louisefit:` key), so nothing comes back uninvited.
  if (!rawText) {
    const rescued = recoverCopy();
    const restored = rescued ? sanitizeState(rescued.state) : null;
    if (restored) {
      recovered = rescued!.at;
      return restored;
    }
    return base;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const copy = recoverCopy();
    const restored = copy ? sanitizeState(copy.state) : null;
    if (restored) {
      recovered = copy!.at;
      return restored;
    }
    return base;
  }
  if (!isRecord(parsed)) return base;

  // An older schema is about to be rewritten by this version: keep the exact
  // bytes first, so a bad upgrade is undoable.
  const fromVersion = (parsed as { version?: unknown }).version;
  if (typeof fromVersion === 'number' && fromVersion !== SCHEMA_VERSION) {
    keepPreMigration(rawText, fromVersion);
  }

  const entries = Array.isArray(parsed.entries)
    ? parsed.entries.map(sanitizeEntry).filter((e): e is Entry => e !== null)
    : [];
  return linkPlan({
    version: SCHEMA_VERSION,
    entries,
    settings: sanitizeSettings(parsed.settings, base.settings),
    timer: sanitizeTimer(parsed.timer, base.timer),
    workout: sanitizeWorkout(parsed.workout, base.workout),
    ...readStudy(parsed),
    ...readWellness(parsed),
    ...readReminders(parsed),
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
    ...readStudy(raw),
    ...readWellness(raw),
    ...readReminders(raw),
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

  function merged<T extends { id: string }>(currentList: T[], incomingList: T[]): T[] {
    const ids = new Set(currentList.map((x) => x.id));
    return [...currentList, ...incomingList.filter((x) => !ids.has(x.id))];
  }

  /** One check-in per day: hers wins, the file only fills a day she never wrote. */
  function mergedCheckins(currentList: Checkin[], incomingList: Checkin[]): Checkin[] {
    const byDate = new Map(currentList.map((c) => [c.date, c]));
    for (const c of incomingList) if (!byDate.has(c.date)) byDate.set(c.date, c);
    return [...byDate.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  }

  /** A habit is the same habit by id; its ticks from the file are added, never removed. */
  function mergedHabits(currentList: Habit[], incomingList: Habit[]): Habit[] {
    const byId = new Map(currentList.map((h) => [h.id, h]));
    for (const h of incomingList) {
      const here = byId.get(h.id);
      if (!here) {
        byId.set(h.id, h);
        continue;
      }
      const ticks = [...new Set([...here.ticks, ...h.ticks])].sort();
      byId.set(h.id, { ...here, ticks });
    }
    return [...byId.values()];
  }

  return {
    state: linkPlan({
      version: SCHEMA_VERSION,
      entries,
      settings,
      timer: current.timer,
      workout: current.workout,
      assignments: merged(current.assignments, incoming.assignments),
      exams: merged(current.exams, incoming.exams),
      notes: merged(current.notes, incoming.notes),
      slots: merged(current.slots, incoming.slots),
      checkins: mergedCheckins(current.checkins, incoming.checkins),
      habits: mergedHabits(current.habits, incoming.habits),
      // Reminders the file knows that she doesn't are added; hers are never
      // changed, and nothing is re-announced just because a backup arrived.
      reminders: merged(current.reminders, incoming.reminders),
      firedReminders: current.firedReminders,
    }),
    added,
    skipped,
  };
}

/**
 * Writes the log. Returns false when the write did not happen — a full phone, or
 * storage switched off — because that is the one failure the app must say out
 * loud rather than quietly keep showing her entries that will not be there
 * tomorrow.
 */
export function saveState(state: PersistedState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, version: SCHEMA_VERSION }));
  } catch {
    return false;
  }
  // A second copy, so one bad write is never the end of her log.
  keepCopy(state);
  return true;
}

/**
 * The date of the copy the app came back from, when the live key had vanished
 * and an automatic copy was used instead. Read once, then cleared, so the app
 * can say what happened without repeating it.
 */
let recovered: string | null = null;

export function takeRecovery(): string | null {
  const at = recovered;
  recovered = null;
  return at;
}

/**
 * Removes everything LouiseFit has written — the log, and the two dates it keeps
 * beside it (the last goal celebration and whether today's splash has played).
 * "Clear all data" has to mean all of it, including the keys that hold nothing
 * but a date, so no trace of the app is left in this browser.
 */
export function clearState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('louisefit:')) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
