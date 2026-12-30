import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  IDLE_WORKOUT,
  clearState,
  emptyState,
  loadState,
  mergeImport,
  newId,
  saveState,
} from './storage';
import { draftToEntry, sessionFromTimer, validateDraft } from './logic';
import { timerElapsedMs } from './logic';
import { restSecondsLeft } from './motivation';
import { routineRest, routineSets } from './training';
import { breakFor } from './study';
import type { Equipment, GroupName } from './library';
import type {
  Assignment,
  Checkin,
  CycleInfo,
  Entry,
  Habit,
  EntryDraft,
  Exam,
  Pomodoro,
  Priority,
  Slot,
  StudyNote,
  SubjectInfo,
  PersistedState,
  PlanDay,
  Reminder,
  Routine,
  SessionMove,
  Settings,
  TimerState,
  WorkoutMode,
  WorkoutSession,
} from './types';
import { DEFAULT_SUBJECT_INFO, STUDY_SUBJECTS, WORKOUT_ACTIVITIES } from './types';
import { pruneFired } from './reminders';
import { dayKey } from './date';
import type { ShareResult } from './shareCard';
import {
  type CloudSession,
  push as pushCloud,
  readSession,
  recoverAccount,
  signIn as signInCloud,
  turnOff as turnOffCloud,
  turnOn as turnOnCloud,
} from './cloudSession';
import { CloudError } from './cloud';

/** What a check-in form can write. The date and id are derived, never typed. */
export interface CheckinPatch {
  mood?: Checkin['mood'];
  energy?: Checkin['energy'];
  sleepHours?: number;
  water?: number;
  note?: string;
}

interface StoreValue {
  entries: Entry[];
  settings: Settings;
  timer: TimerState;
  workout: WorkoutSession;
  /** Ticking clock for the live timer; only advances while the timer runs. */
  now: number;
  timerMs: number;
  /** Elapsed ms of the live workout, derived from timestamps. */
  workoutMs: number;
  /** Whole seconds left of a rest between sets, or null. */
  restLeft: number | null;
  /** The movement she is on, when the session came from a routine. */
  currentMove: SessionMove | null;
  /** The movement after it, if there is one. */
  nextMove: SessionMove | null;
  /** Set the working weight or reps for the movement she is on. */
  setMoveWeight: (kg: number | undefined) => void;
  setMoveReps: (reps: number) => void;
  /** Move on without ticking the rest of this movement's sets. */
  skipMove: () => void;

  /* ── Study ─────────────────────────────────────────────── */
  assignments: Assignment[];
  exams: Exam[];
  notes: StudyNote[];
  slots: Slot[];
  addAssignment: (draft: {
    title: string;
    subject: string;
    due: string;
    priority?: Priority;
    notes?: string;
  }) => string | null;
  updateAssignment: (id: string, patch: Partial<Assignment>) => void;
  deleteAssignment: (id: string) => void;
  addExam: (draft: {
    title: string;
    subject: string;
    date: string;
    time?: string;
    notes?: string;
  }) => string | null;
  updateExam: (id: string, patch: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  addRevision: (examId: string, text: string) => void;
  toggleRevision: (examId: string, itemId: string) => void;
  addNote: (subject: string, body: string, entryId?: string) => string | null;
  deleteNote: (id: string) => void;
  addSlot: (draft: { weekday: number; subject: string; start: string; end: string }) => string | null;
  deleteSlot: (id: string) => void;
  setSubjectInfo: (name: string, patch: Partial<SubjectInfo>) => void;
  setPomodoro: (patch: Partial<Pomodoro>) => void;
  /** Start the break that follows the block she just finished. */
  startBreak: () => void;
  endBreak: () => void;
  /** Whole seconds left of a break, or null. */
  breakLeft: number | null;
  checkins: Checkin[];
  habits: Habit[];
  /** Write or update one day's check-in. Today when no date is given. */
  saveCheckin: (patch: CheckinPatch, date?: string) => void;
  /** One glass more (or fewer) today, never below zero. */
  addWater: (delta: number) => void;
  addHabit: (name: string, perWeek: number) => string | null;
  updateHabit: (id: string, patch: Partial<Pick<Habit, 'name' | 'perWeek' | 'archived'>>) => void;
  deleteHabit: (id: string) => void;
  /** Tick a habit for a day; the same day again takes it back. */
  toggleHabit: (id: string, day?: string) => void;
  setCycle: (patch: Partial<CycleInfo>) => void;
  /** Acknowledge milestones so the app says it once and moves on. */
  markMilestonesSeen: (ids: string[]) => void;
  markNotesSeen: (ids: string[]) => void;
  /** `targetSets` drives the set chips; `restSeconds` the rest between them. */
  startWorkout: (activity: string, targetSets?: number, restSeconds?: number) => void;
  /** Starts a saved routine as a live session, target sets included. */
  startRoutine: (routine: Routine) => void;
  pauseWorkout: () => void;
  resumeWorkout: () => void;
  addSet: () => void;
  skipRest: () => void;
  discardWorkout: () => void;
  /** Ends the session and writes the entry. Null when there is nothing to log. */
  finishWorkout: (extra: { reps?: number; weightKg?: number; distanceKm?: number }) => Entry | null;
  addEntry: (draft: EntryDraft, date?: Date) => string | null;
  updateEntry: (id: string, draft: EntryDraft, date?: Date) => string | null;
  deleteEntry: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setTimerSubject: (subject: string) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  discardTimer: () => void;
  finishTimer: () => Entry | null;
  clearAllData: () => void;
  exportData: () => Promise<ShareResult>;
  /** True when the phone refused the last write — she must know, not discover it. */
  storageFailed: boolean;
  /** Merge a parsed backup into what is here. Never replaces, never duplicates. */
  importData: (raw: unknown) => ImportOutcome;

  /* ── The cloud copy ─────────────────────────────────────────────────────── */
  /** The sign-in this phone holds, or null when the cloud copy is off. */
  cloud: CloudSession | null;
  /** The last thing that went wrong with it, in words she can act on. */
  cloudError: string | null;
  /** True while a sign-in, restore or recovery is running. */
  cloudBusy: boolean;
  /** Switches the cloud copy on and returns the recovery code, shown once. */
  startCloud: (username: string, password: string) => Promise<string>;
  /** Signs in on this phone and merges what is in the cloud into what is here. */
  signInToCloud: (username: string, password: string) => Promise<void>;
  /** The forgotten-password path: her recovery code, then a new password. */
  recoverCloud: (username: string, code: string, newPassword: string) => Promise<void>;
  /** Uploads right now rather than on the next quiet moment. */
  syncCloud: () => Promise<void>;
  /** Stops syncing and deletes the cloud row. */
  stopCloud: () => Promise<void>;
  /** Put a deleted entry back — the undo behind the toast. */
  restoreEntry: (entry: Entry) => void;
  addSubject: (name: string) => void;
  addActivity: (name: string, mode: WorkoutMode) => void;
  /** Adds or replaces (by id) a saved routine. */
  saveRoutine: (routine: Routine) => void;
  deleteRoutine: (id: string) => void;
  /** What she means to train on a weekday; null clears the day. */
  setPlanDay: (day: PlanDay, routineId: string | null) => void;
  /** Copies a routine with "copy" after its name. Returns the new id. */
  duplicateRoutine: (id: string) => string | null;
  /* ── Reminders ─────────────────────────────────────────── */
  reminders: Reminder[];
  /** Notice keys already shown — `kind:id:YYYY-MM-DD`. */
  firedReminders: string[];
  /** Adds the reminder, or replaces it when the id is already known. */
  saveReminder: (reminder: Reminder) => void;
  deleteReminder: (id: string) => void;
  toggleReminder: (id: string) => void;
  /** Record that these notices have been shown, so they are said once. */
  markRemindersFired: (keys: string[]) => void;
  /** Star or unstar a movement in the library. */
  toggleFavouriteExercise: (name: string) => void;
  /** Remember a movement she typed in herself. */
  addCustomExercise: (name: string, group: GroupName, equipment: Equipment) => void;
  removeCustomExercise: (name: string) => void;
}

export type ImportOutcome =
  | { ok: true; added: number; skipped: number }
  | { ok: false; error: string };

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [now, setNow] = useState(() => Date.now());
  const finishGuard = useRef(false);
  const workoutGuard = useRef(false);

  // Say it once if the phone refuses the write: an entry that was never saved is
  // worse than an app that stops and tells her.
  const [storageFailed, setStorageFailed] = useState(false);
  useEffect(() => {
    if (saveState(state)) return;
    setStorageFailed(true);
  }, [state]);

  // Tick only while a session is running, and derive elapsed from timestamps so
  // backgrounding the app or locking the phone cannot lose time.
  useEffect(() => {
    const breaking = state.timer.breakUntil != null;
    if (!state.timer.running && !breaking) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.timer.running, state.timer.breakUntil]);

  // The live workout needs its own clock too — it is the one on screen while
  // she is training, so it has to move every second, rest countdown included.
  useEffect(() => {
    const resting = state.workout.restUntil !== null && state.workout.restUntil > Date.now();
    if (!state.workout.running && !resting) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [state.workout.running, state.workout.restUntil]);

  const patchTimer = useCallback((fn: (t: TimerState) => TimerState) => {
    setState((s) => ({ ...s, timer: fn(s.timer) }));
  }, []);

  const addEntry = useCallback((draft: EntryDraft, date?: Date): string | null => {
    const error = validateDraft(draft);
    if (error) return error;
    const entry = draftToEntry(draft, newId(), date ?? new Date());
    setState((s) => ({ ...s, entries: [entry, ...s.entries] }));
    return null;
  }, []);

  const updateEntry = useCallback((id: string, draft: EntryDraft, date?: Date): string | null => {
    const error = validateDraft(draft);
    if (error) return error;
    setState((s) => ({
      ...s,
      entries: s.entries.map((e) =>
        e.id === id
          ? { ...draftToEntry(draft, e.id, date ?? new Date(e.date)) }
          : e,
      ),
    }));
    return null;
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setState((s) => ({ ...s, entries: s.entries.filter((e) => e.id !== id) }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const setTimerSubject = useCallback(
    (subject: string) => patchTimer((t) => ({ ...t, subject })),
    [patchTimer],
  );

  const startTimer = useCallback(() => {
    const stamp = Date.now();
    setNow(stamp);
    // Starting a block also ends any break that was on the clock.
    patchTimer((t) => ({ ...t, running: true, startedAt: stamp, breakUntil: null }));
  }, [patchTimer]);

  const pauseTimer = useCallback(() => {
    const stamp = Date.now();
    patchTimer((t) =>
      t.running && t.startedAt !== null
        ? {
            ...t,
            running: false,
            accumulatedMs: t.accumulatedMs + Math.max(0, stamp - t.startedAt),
            startedAt: null,
          }
        : t,
    );
  }, [patchTimer]);

  const resumeTimer = useCallback(() => {
    const stamp = Date.now();
    setNow(stamp);
    patchTimer((t) =>
      t.running ? t : { ...t, running: true, startedAt: stamp },
    );
  }, [patchTimer]);

  const discardTimer = useCallback(() => {
    patchTimer((t) => ({ ...t, running: false, startedAt: null, accumulatedMs: 0 }));
  }, [patchTimer]);

  const finishTimer = useCallback((): Entry | null => {
    // Guard against a double tap writing two sessions before the state settles.
    if (finishGuard.current) return null;
    const stamp = Date.now();
    const entry = sessionFromTimer(state.timer, stamp, newId());
    if (!entry) return null;
    finishGuard.current = true;
    setState((s) => ({
      ...s,
      entries: [entry, ...s.entries],
      timer: {
        ...s.timer,
        running: false,
        startedAt: null,
        accumulatedMs: 0,
      },
    }));
    window.setTimeout(() => {
      finishGuard.current = false;
    }, 400);
    return entry;
  }, [state.timer]);

  const restoreEntry = useCallback((entry: Entry) => {
    setState((s) => {
      if (s.entries.some((e) => e.id === entry.id)) return s;
      return {
        ...s,
        entries: [...s.entries, entry].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        ),
      };
    });
  }, []);

  const importData = useCallback(
    (raw: unknown): ImportOutcome => {
      const result = mergeImport(state, raw);
      if (typeof result === 'string') return { ok: false, error: result };
      setState(result.state);
      return { ok: true, added: result.added, skipped: result.skipped };
    },
    [state],
  );

  const saveReminder = useCallback((reminder: Reminder) => {
    setState((s) => {
      const cleaned: Reminder = {
        ...reminder,
        id: reminder.id || newId(),
        title: reminder.title.trim().slice(0, 60),
        days: reminder.date ? [] : [...new Set(reminder.days)].sort((a, b) => a - b),
      };
      if (!cleaned.title) return s;
      const exists = s.reminders.some((r) => r.id === cleaned.id);
      const reminders = exists
        ? s.reminders.map((r) => (r.id === cleaned.id ? cleaned : r))
        : [...s.reminders, cleaned].slice(-30);
      return { ...s, reminders };
    });
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setState((s) => ({ ...s, reminders: s.reminders.filter((r) => r.id !== id) }));
  }, []);

  const toggleReminder = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      reminders: s.reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    }));
  }, []);

  const markRemindersFired = useCallback((keys: string[]) => {
    if (keys.length === 0) return;
    setState((s) => {
      const fresh = keys.filter((k) => !s.firedReminders.includes(k));
      if (fresh.length === 0) return s;
      return { ...s, firedReminders: pruneFired([...s.firedReminders, ...fresh], new Date()) };
    });
  }, []);

  const addSubject = useCallback((name: string) => {
    const clean = name.trim().slice(0, 30);
    if (!clean) return;
    // Already in the built-in list: nothing to remember.
    if (STUDY_SUBJECTS.some((n) => n.toLowerCase() === clean.toLowerCase())) return;
    setState((s) =>
      s.settings.subjects.some((n) => n.toLowerCase() === clean.toLowerCase())
        ? s
        : { ...s, settings: { ...s.settings, subjects: [...s.settings.subjects, clean] } },
    );
  }, []);

  const addActivity = useCallback((name: string, mode: WorkoutMode) => {
    const clean = name.trim().slice(0, 30);
    if (!clean) return;
    if (WORKOUT_ACTIVITIES.some((a) => a.toLowerCase() === clean.toLowerCase())) return;
    setState((s) =>
      s.settings.activities.some((a) => a.name.toLowerCase() === clean.toLowerCase())
        ? s
        : {
            ...s,
            settings: {
              ...s.settings,
              activities: [...s.settings.activities, { name: clean, mode }],
            },
          },
    );
  }, []);

  const patchWorkout = useCallback((fn: (w: WorkoutSession) => WorkoutSession) => {
    setState((s) => ({ ...s, workout: fn(s.workout) }));
  }, []);

  const startWorkout = useCallback(
    (activity: string, targetSets = 0, restSeconds = 60) => {
      const stamp = Date.now();
      setNow(stamp);
      setState((s) => ({
        ...s,
        workout: {
          ...IDLE_WORKOUT,
          activity,
          targetSets: Math.max(0, Math.round(targetSets)),
          restSeconds: Math.min(600, Math.max(0, Math.round(restSeconds))),
          running: true,
          startedAt: stamp,
        },
      }));
    },
    [],
  );

  const startRoutine = useCallback(
    (routine: Routine) => {
      const stamp = Date.now();
      setNow(stamp);
      setState((s) => ({
        ...s,
        workout: {
          ...IDLE_WORKOUT,
          activity: routine.activity,
          targetSets: routineSets(routine),
          restSeconds: routineRest(routine),
          routineId: routine.id,
          running: true,
          startedAt: stamp,
          moveIndex: 0,
          moves: routine.exercises.map((e) => ({
            name: e.name,
            targetSets: e.sets,
            sets: 0,
            reps: e.reps,
            weightKg: e.weightKg,
          })),
        },
      }));
    },
    [],
  );

  const patchWorkoutTail = useCallback((fn: (w: WorkoutSession) => WorkoutSession) => {
    setState((s) => ({ ...s, workout: fn(s.workout) }));
  }, []);

  const setMoveWeight = useCallback(
    (kg: number | undefined) => {
      patchWorkoutTail((w) => {
        const move = w.moves[w.moveIndex];
        if (!move) return w;
        const moves = [...w.moves];
        moves[w.moveIndex] = {
          ...move,
          weightKg: kg !== undefined && kg > 0 ? kg : undefined,
        };
        return { ...w, moves };
      });
    },
    [],
  );

  const setMoveReps = useCallback((reps: number) => {
    patchWorkoutTail((w) => {
      const move = w.moves[w.moveIndex];
      if (!move) return w;
      const moves = [...w.moves];
      moves[w.moveIndex] = { ...move, reps: Math.min(100, Math.max(1, Math.round(reps))) };
      return { ...w, moves };
    });
  }, []);

  const pauseWorkout = useCallback(() => {
    const stamp = Date.now();
    patchWorkout((w) =>
      w.running && w.startedAt !== null
        ? {
            ...w,
            running: false,
            accumulatedMs: w.accumulatedMs + Math.max(0, stamp - w.startedAt),
            startedAt: null,
            restUntil: null,
          }
        : w,
    );
  }, [patchWorkout]);

  const resumeWorkout = useCallback(() => {
    const stamp = Date.now();
    setNow(stamp);
    patchWorkout((w) => (w.running ? w : { ...w, running: true, startedAt: stamp }));
  }, [patchWorkout]);

  /**
   * A set is done: count it, start the rest, and move her on to the next
   * movement once this one's sets are ticked off.
   */
  const addSet = useCallback(() => {
    const stamp = Date.now();
    patchWorkout((w) => {
      const move = w.moves[w.moveIndex];
      const moves = move
        ? w.moves.map((m, i) =>
            i === w.moveIndex ? { ...m, sets: Math.min(m.targetSets, m.sets + 1) } : m,
          )
        : w.moves;
      const finished = move && move.sets + 1 >= move.targetSets;
      return {
        ...w,
        setsDone: w.setsDone + 1,
        restUntil: w.running ? stamp + w.restSeconds * 1000 : w.restUntil,
        moves,
        moveIndex: finished ? Math.min(w.moves.length, w.moveIndex + 1) : w.moveIndex,
      };
    });
  }, [patchWorkout]);

  const skipMove = useCallback(() => {
    patchWorkout((w) =>
      w.moveIndex >= w.moves.length ? w : { ...w, moveIndex: w.moveIndex + 1, restUntil: null },
    );
  }, [patchWorkout]);

  const skipRest = useCallback(() => {
    patchWorkout((w) => ({ ...w, restUntil: null }));
  }, [patchWorkout]);

  const discardWorkout = useCallback(() => {
    setState((s) => ({ ...s, workout: { ...IDLE_WORKOUT } }));
  }, []);

  const finishWorkout = useCallback(
    (extra: { reps?: number; weightKg?: number; distanceKm?: number }): Entry | null => {
      // Same guard as the study timer: two taps in one gesture must not write
      // two entries.
      if (workoutGuard.current) return null;
      const stamp = Date.now();
      const elapsed = state.workout.running && state.workout.startedAt !== null
        ? state.workout.accumulatedMs + (stamp - state.workout.startedAt)
        : state.workout.accumulatedMs;
      // Under a minute with no sets isn't a session, it's a mis-tap.
      if (elapsed < 30_000 && state.workout.setsDone === 0) return null;

      const minutes = Math.max(1, Math.round(elapsed / 60_000));
      const isTimed = state.workout.setsDone === 0;
      const done = state.workout.moves.filter((m) => m.sets > 0);
      const heaviest = done.reduce<number | undefined>(
        (best, m) => (m.weightKg && (!best || m.weightKg > best) ? m.weightKg : best),
        extra.weightKg,
      );
      const entry: Entry = {
        id: newId(),
        kind: 'workout',
        title: state.workout.activity,
        date: new Date(stamp).toISOString(),
        ...(isTimed
          ? { minutes, distanceKm: extra.distanceKm }
          : { sets: state.workout.setsDone, reps: extra.reps, weightKg: heaviest }),
        ...(state.workout.routineId ? { routineId: state.workout.routineId } : {}),
        ...(done.length > 0
          ? { moves: done.map((m) => ({ name: m.name, sets: m.sets, reps: m.reps, weightKg: m.weightKg })) }
          : {}),
      };
      workoutGuard.current = true;
      setState((s) => ({
        ...s,
        entries: [entry, ...s.entries],
        workout: { ...IDLE_WORKOUT },
      }));
      window.setTimeout(() => {
        workoutGuard.current = false;
      }, 400);
      return entry;
    },
    [state.workout],
  );

  const saveRoutine = useCallback((routine: Routine) => {
    setState((s) => {
      const exists = s.settings.routines.some((r) => r.id === routine.id);
      const routines = exists
        ? s.settings.routines.map((r) => (r.id === routine.id ? routine : r))
        : [...s.settings.routines, routine].slice(-20);
      return { ...s, settings: { ...s.settings, routines } };
    });
  }, []);

  const deleteRoutine = useCallback((id: string) => {
    setState((s) => {
      const plan = { ...s.settings.plan };
      for (const [day, routineId] of Object.entries(plan)) {
        if (routineId === id) delete plan[day as PlanDay];
      }
      return {
        ...s,
        settings: {
          ...s.settings,
          routines: s.settings.routines.filter((r) => r.id !== id),
          plan,
        },
      };
    });
  }, []);

  const duplicateRoutine = useCallback((id: string): string | null => {
    let created: string | null = null;
    setState((s) => {
      const source = s.settings.routines.find((r) => r.id === id);
      if (!source) return s;
      if (s.settings.routines.length >= 20) return s;
      const copy: Routine = {
        ...source,
        id: newId(),
        name: `${source.name} copy`.slice(0, 40),
        exercises: source.exercises.map((e) => ({ ...e })),
      };
      created = copy.id;
      return { ...s, settings: { ...s.settings, routines: [...s.settings.routines, copy] } };
    });
    return created;
  }, []);

  const toggleFavouriteExercise = useCallback((name: string) => {
    const clean = name.trim().slice(0, 40);
    if (!clean) return;
    setState((s) => {
      const has = s.settings.favouriteExercises.some(
        (n) => n.toLowerCase() === clean.toLowerCase(),
      );
      return {
        ...s,
        settings: {
          ...s.settings,
          favouriteExercises: has
            ? s.settings.favouriteExercises.filter((n) => n.toLowerCase() !== clean.toLowerCase())
            : [...s.settings.favouriteExercises, clean],
        },
      };
    });
  }, []);

  const addCustomExercise = useCallback(
    (name: string, group: GroupName, equipment: Equipment) => {
      const clean = name.trim().slice(0, 40);
      if (!clean) return;
      setState((s) => {
        if (s.settings.exercises.some((e) => e.name.toLowerCase() === clean.toLowerCase())) return s;
        return {
          ...s,
          settings: {
            ...s.settings,
            exercises: [...s.settings.exercises, { name: clean, group, equipment }].slice(-30),
          },
        };
      });
    },
    [],
  );

  const removeCustomExercise = useCallback((name: string) => {
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        exercises: s.settings.exercises.filter(
          (e) => e.name.toLowerCase() !== name.trim().toLowerCase(),
        ),
      },
    }));
  }, []);

  const setPlanDay = useCallback((day: PlanDay, routineId: string | null) => {
    setState((s) => {
      const plan = { ...s.settings.plan };
      if (routineId) plan[day] = routineId;
      else delete plan[day];
      return { ...s, settings: { ...s.settings, plan } };
    });
  }, []);

  const addAssignment = useCallback(
    (draft: { title: string; subject: string; due: string; priority?: Priority; notes?: string }) => {
      const title = draft.title.trim().slice(0, 120);
      if (!title) return null;
      const due = new Date(draft.due);
      if (Number.isNaN(due.getTime())) return null;
      const id = newId();
      setState((s) => ({
        ...s,
        assignments: [
          {
            id,
            title,
            subject: draft.subject || 'Other',
            due: due.toISOString(),
            priority: draft.priority ?? 'normal',
            status: 'todo' as const,
            notes: draft.notes?.trim() ? draft.notes.trim().slice(0, 1000) : undefined,
            createdAt: new Date().toISOString(),
          },
          ...s.assignments,
        ].slice(0, 200),
      }));
      return id;
    },
    [],
  );

  const updateAssignment = useCallback((id: string, patch: Partial<Assignment>) => {
    setState((s) => ({
      ...s,
      assignments: s.assignments.map((a) => {
        if (a.id !== id) return a;
        const next: Assignment = { ...a, ...patch };
        if (next.status === 'done' && a.status !== 'done') next.doneAt = new Date().toISOString();
        if (next.status !== 'done') delete next.doneAt;
        return next;
      }),
    }));
  }, []);

  const deleteAssignment = useCallback((id: string) => {
    setState((s) => ({ ...s, assignments: s.assignments.filter((a) => a.id !== id) }));
  }, []);

  const addExam = useCallback(
    (draft: { title: string; subject: string; date: string; time?: string; notes?: string }) => {
      const title = draft.title.trim().slice(0, 120);
      if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return null;
      const id = newId();
      setState((s) => ({
        ...s,
        exams: [
          ...s.exams,
          {
            id,
            title,
            subject: draft.subject || 'Other',
            date: draft.date,
            time: draft.time,
            notes: draft.notes?.trim() ? draft.notes.trim().slice(0, 1000) : undefined,
            revision: [],
            done: false,
          },
        ].slice(-50),
      }));
      return id;
    },
    [],
  );

  const updateExam = useCallback((id: string, patch: Partial<Exam>) => {
    setState((s) => ({ ...s, exams: s.exams.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  }, []);

  const deleteExam = useCallback((id: string) => {
    setState((s) => ({ ...s, exams: s.exams.filter((e) => e.id !== id) }));
  }, []);

  const addRevision = useCallback((examId: string, text: string) => {
    const clean = text.trim().slice(0, 200);
    if (!clean) return;
    setState((s) => ({
      ...s,
      exams: s.exams.map((e) =>
        e.id === examId
          ? {
              ...e,
              revision: [...e.revision, { id: newId(), text: clean, done: false }].slice(0, 50),
            }
          : e,
      ),
    }));
  }, []);

  const toggleRevision = useCallback((examId: string, itemId: string) => {
    setState((s) => ({
      ...s,
      exams: s.exams.map((e) =>
        e.id === examId
          ? {
              ...e,
              revision: e.revision.map((r) => (r.id === itemId ? { ...r, done: !r.done } : r)),
            }
          : e,
      ),
    }));
  }, []);

  const addNote = useCallback((subject: string, body: string, entryId?: string) => {
    const clean = body.trim().slice(0, 4000);
    if (!clean) return null;
    const id = newId();
    setState((s) => ({
      ...s,
      notes: [
        {
          id,
          subject: subject || 'Other',
          body: clean,
          createdAt: new Date().toISOString(),
          entryId,
        },
        ...s.notes,
      ].slice(0, 300),
    }));
    return id;
  }, []);

  const deleteNote = useCallback((id: string) => {
    setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
  }, []);

  const addSlot = useCallback(
    (draft: { weekday: number; subject: string; start: string; end: string }) => {
      if (draft.end <= draft.start) return null;
      const id = newId();
      setState((s) => ({
        ...s,
        slots: [
          ...s.slots,
          {
            id,
            weekday: Math.min(6, Math.max(0, Math.round(draft.weekday))),
            subject: draft.subject || 'Other',
            start: draft.start,
            end: draft.end,
          },
        ].slice(-60),
      }));
      return id;
    },
    [],
  );

  const deleteSlot = useCallback((id: string) => {
    setState((s) => ({ ...s, slots: s.slots.filter((x) => x.id !== id) }));
  }, []);

  const setSubjectInfo = useCallback((name: string, patch: Partial<SubjectInfo>) => {
    const clean = name.trim().slice(0, 30);
    if (!clean) return;
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        subjectInfo: {
          ...s.settings.subjectInfo,
          [clean]: { ...(s.settings.subjectInfo[clean] ?? DEFAULT_SUBJECT_INFO), ...patch },
        },
      },
    }));
  }, []);

  const setPomodoro = useCallback((patch: Partial<Pomodoro>) => {
    setState((s) => ({
      ...s,
      settings: { ...s.settings, pomodoro: { ...s.settings.pomodoro, ...patch } },
    }));
  }, []);

  const startBreak = useCallback(() => {
    const stamp = Date.now();
    setNow(stamp);
    setState((s) => {
      const blocks = s.timer.blocksDone ?? 0;
      const minutes = breakFor(s.settings.pomodoro, blocks);
      return {
        ...s,
        timer: {
          ...s.timer,
          running: false,
          startedAt: null,
          accumulatedMs: 0,
          breakUntil: stamp + minutes * 60_000,
          blocksDone: blocks + 1,
        },
      };
    });
  }, []);

  const endBreak = useCallback(() => {
    patchTimer((t) => ({
      ...t,
      breakUntil: null,
      accumulatedMs: 0,
      startedAt: null,
      running: false,
    }));
  }, [patchTimer]);

  const saveCheckin = useCallback((patch: CheckinPatch, date?: string) => {
    const day = date ?? dayKey();
    setState((s) => {
      const existing = s.checkins.find((c) => c.date === day);
      const merged: Checkin = {
        id: day,
        date: day,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        ...existing,
        ...patch,
      };
      // An empty check-in should not linger: keep it only if it says something.
      const saysSomething =
        merged.mood !== undefined ||
        merged.energy !== undefined ||
        merged.sleepHours !== undefined ||
        (merged.water ?? 0) > 0 ||
        (merged.note ?? '') !== '';
      const rest = s.checkins.filter((c) => c.date !== day);
      const checkins = saysSomething ? [merged, ...rest] : rest;
      checkins.sort((a, b) => (a.date < b.date ? 1 : -1));
      return { ...s, checkins };
    });
  }, []);

  const addWater = useCallback((delta: number) => {
    setState((s) => {
      const day = dayKey();
      const existing = s.checkins.find((c) => c.date === day);
      const next = Math.max(0, Math.min(40, (existing?.water ?? 0) + delta));
      const merged: Checkin = {
        id: day,
        date: day,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        ...existing,
        water: next,
      };
      const rest = s.checkins.filter((c) => c.date !== day);
      const checkins = next > 0 || merged.mood !== undefined ? [merged, ...rest] : rest;
      checkins.sort((a, b) => (a.date < b.date ? 1 : -1));
      return { ...s, checkins };
    });
  }, []);

  const addHabit = useCallback((name: string, perWeek: number) => {
    const clean = name.trim().slice(0, 60);
    if (!clean) return null;
    const id = newId();
    setState((s) => {
      if (s.habits.length >= 30) return s;
      const habit: Habit = {
        id,
        name: clean,
        perWeek: Math.max(1, Math.min(7, Math.round(perWeek))),
        ticks: [],
        createdAt: new Date().toISOString(),
      };
      return { ...s, habits: [...s.habits, habit] };
    });
    return id;
  }, []);

  const updateHabit = useCallback(
    (id: string, patch: Partial<Pick<Habit, 'name' | 'perWeek' | 'archived'>>) => {
      setState((s) => ({
        ...s,
        habits: s.habits.map((h) => {
          if (h.id !== id) return h;
          return {
            ...h,
            name: patch.name !== undefined ? patch.name.trim().slice(0, 60) || h.name : h.name,
            perWeek:
              patch.perWeek !== undefined
                ? Math.max(1, Math.min(7, Math.round(patch.perWeek)))
                : h.perWeek,
            archived: patch.archived ?? h.archived,
          };
        }),
      }));
    },
    [],
  );

  const deleteHabit = useCallback((id: string) => {
    setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
  }, []);

  const toggleHabit = useCallback((id: string, day?: string) => {
    const key = day ?? dayKey();
    setState((s) => ({
      ...s,
      habits: s.habits.map((h) => {
        if (h.id !== id) return h;
        const has = h.ticks.includes(key);
        const ticks = has ? h.ticks.filter((t) => t !== key) : [...h.ticks, key].sort();
        return { ...h, ticks };
      }),
    }));
  }, []);

  const setCycle = useCallback((patch: Partial<CycleInfo>) => {
    setState((s) => ({
      ...s,
      settings: { ...s.settings, cycle: { ...s.settings.cycle, ...patch } },
    }));
  }, []);

  const markMilestonesSeen = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        seenMilestones: [...new Set([...s.settings.seenMilestones, ...ids])].slice(0, 100),
      },
    }));
  }, []);

  const markNotesSeen = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        seenNotes: [...new Set([...s.settings.seenNotes, ...ids])].slice(0, 20),
      },
    }));
  }, []);

  /* ── The cloud copy ────────────────────────────────────────────────────────
     Signed in once, then quiet: a few seconds after the last change, the log is
     encrypted on this phone and the ciphertext goes up. Nothing readable ever
     leaves. */
  const [cloud, setCloud] = useState<CloudSession | null>(() => readSession());
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const cloudRef = useRef<CloudSession | null>(cloud);
  useEffect(() => {
    cloudRef.current = cloud;
  }, [cloud]);

  const sayCloudError = useCallback((error: unknown) => {
    setCloudError(
      error instanceof CloudError
        ? error.message
        : 'The cloud copy failed. It will try again on the next change.',
    );
  }, []);

  // Debounced so a session of typing does not upload forty times.
  useEffect(() => {
    const session = cloudRef.current;
    if (!session) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const next = await pushCloud(state, session);
          setCloud((current) => (current ? { ...current, syncedAt: next.syncedAt } : current));
          setCloudError(null);
        } catch (error) {
          sayCloudError(error);
        }
      })();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [state, sayCloudError]);

  const startCloud = useCallback(
    async (username: string, password: string) => {
      setCloudBusy(true);
      setCloudError(null);
      try {
        const { session, recoveryCode } = await turnOnCloud({ state: state, username, password });
        cloudRef.current = session;
        setCloud(session);
        return recoveryCode;
      } catch (error) {
        sayCloudError(error);
        throw error;
      } finally {
        setCloudBusy(false);
      }
    },
    [state, sayCloudError],
  );

  /** Merges rather than replaces: a copy from months ago must not delete today. */
  const adoptCloud = useCallback(
    (incoming: unknown, session: CloudSession) => {
      const merged = mergeImport(state, incoming);
      if (typeof merged === 'string') throw new CloudError(merged);
      cloudRef.current = session;
      setCloud(session);
      setState(merged.state);
      return merged;
    },
    [state],
  );

  const signInToCloud = useCallback(
    async (username: string, password: string) => {
      setCloudBusy(true);
      setCloudError(null);
      try {
        const { state: restored, session } = await signInCloud({ username, password });
        adoptCloud(restored, session);
      } catch (error) {
        sayCloudError(error);
        throw error;
      } finally {
        setCloudBusy(false);
      }
    },
    [adoptCloud, sayCloudError],
  );

  const recoverCloud = useCallback(
    async (username: string, code: string, newPassword: string) => {
      setCloudBusy(true);
      setCloudError(null);
      try {
        const { state: restored, session } = await recoverAccount({ username, code, newPassword });
        adoptCloud(restored, session);
      } catch (error) {
        sayCloudError(error);
        throw error;
      } finally {
        setCloudBusy(false);
      }
    },
    [adoptCloud, sayCloudError],
  );

  const syncCloud = useCallback(async () => {
    const session = cloudRef.current;
    if (!session) return;
    try {
      const next = await pushCloud(state, session);
      setCloud((current) => (current ? { ...current, syncedAt: next.syncedAt } : current));
      setCloudError(null);
    } catch (error) {
      sayCloudError(error);
    }
  }, [state, sayCloudError]);

  const stopCloud = useCallback(async () => {
    const session = cloudRef.current;
    if (!session) return;
    setCloudBusy(true);
    try {
      await turnOffCloud(session);
      cloudRef.current = null;
      setCloud(null);
      setCloudError(null);
    } catch (error) {
      // The phone is signed out either way; the row is the part that failed.
      cloudRef.current = null;
      setCloud(null);
      sayCloudError(error);
    } finally {
      setCloudBusy(false);
    }
  }, [sayCloudError]);

  const clearAllData = useCallback(() => {
    clearState();
    setState(emptyState());
  }, []);

  const exportData = useCallback(async (): Promise<ShareResult> => {
    const at = new Date().toISOString();
    const payload = JSON.stringify({ app: 'LouiseFit', exportedAt: at, ...state }, null, 2);
    const name = `louisefit-${at.slice(0, 10)}.json`;
    const blob = new Blob([payload], { type: 'application/json' });

    // The share sheet first. On an iPhone that is the only route that puts the
    // file somewhere her phone does not own — Files, iCloud, a chat with
    // herself — which is the one thing a cleared Safari cannot take back.
    let result: ShareResult = 'failed';
    const nav = navigator as Navigator & {
      canShare?: (data: { files?: File[] }) => boolean;
    };
    try {
      const file = new File([blob], name, { type: 'application/json' });
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: 'LouiseFit backup' });
        result = 'shared';
      }
    } catch {
      // She closed the sheet, or the phone refused: fall through to a download.
    }

    if (result !== 'shared') {
      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
        result = 'saved';
      } catch {
        result = 'failed';
      }
    }

    // Only a copy that actually left counts as a backup.
    if (result !== 'failed') {
      setState((s) => ({ ...s, settings: { ...s.settings, lastBackupAt: at } }));
    }
    return result;
  }, [state]);

  const value = useMemo<StoreValue>(
    () => ({
      entries: state.entries,
      settings: state.settings,
      timer: state.timer,
      now,
      timerMs: timerElapsedMs(state.timer, now),
      workout: state.workout,
      workoutMs: timerElapsedMs(
        {
          subject: state.workout.activity,
          startedAt: state.workout.startedAt,
          accumulatedMs: state.workout.accumulatedMs,
          running: state.workout.running,
        },
        now,
      ),
      restLeft: restSecondsLeft(state.workout.restUntil, now),
      currentMove: state.workout.moves[state.workout.moveIndex] ?? null,
      nextMove: state.workout.moves[state.workout.moveIndex + 1] ?? null,
      setMoveWeight,
      setMoveReps,
      skipMove,
      assignments: state.assignments,
      exams: state.exams,
      notes: state.notes,
      slots: state.slots,
      addAssignment,
      updateAssignment,
      deleteAssignment,
      addExam,
      updateExam,
      deleteExam,
      addRevision,
      toggleRevision,
      addNote,
      deleteNote,
      addSlot,
      deleteSlot,
      setSubjectInfo,
      setPomodoro,
      startBreak,
      endBreak,
      breakLeft: restSecondsLeft(state.timer.breakUntil ?? null, now),
      checkins: state.checkins,
      habits: state.habits,
      saveCheckin,
      addWater,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabit,
      setCycle,
      markMilestonesSeen,
      markNotesSeen,
      startWorkout,
      startRoutine,
      pauseWorkout,
      resumeWorkout,
      addSet,
      skipRest,
      discardWorkout,
      finishWorkout,
      addEntry,
      updateEntry,
      deleteEntry,
      updateSettings,
      setTimerSubject,
      startTimer,
      pauseTimer,
      resumeTimer,
      discardTimer,
      finishTimer,
      clearAllData,
      exportData,
      storageFailed,
      cloud,
      cloudError,
      cloudBusy,
      startCloud,
      signInToCloud,
      recoverCloud,
      syncCloud,
      stopCloud,
      importData,
      restoreEntry,
      addSubject,
      addActivity,
      saveRoutine,
      deleteRoutine,
      duplicateRoutine,
      toggleFavouriteExercise,
      addCustomExercise,
      removeCustomExercise,
      setPlanDay,
      reminders: state.reminders,
      firedReminders: state.firedReminders,
      saveReminder,
      deleteReminder,
      toggleReminder,
      markRemindersFired,
    }),
    [
      state,
      now,
      storageFailed,
      addEntry,
      updateEntry,
      deleteEntry,
      updateSettings,
      setTimerSubject,
      startTimer,
      pauseTimer,
      resumeTimer,
      discardTimer,
      finishTimer,
      clearAllData,
      exportData,
      storageFailed,
      cloud,
      cloudError,
      cloudBusy,
      startCloud,
      signInToCloud,
      recoverCloud,
      syncCloud,
      stopCloud,
      importData,
      restoreEntry,
      addSubject,
      addActivity,
      saveRoutine,
      deleteRoutine,
      duplicateRoutine,
      toggleFavouriteExercise,
      addCustomExercise,
      removeCustomExercise,
      setPlanDay,
      startWorkout,
      startRoutine,
      pauseWorkout,
      resumeWorkout,
      addSet,
      skipRest,
      discardWorkout,
      finishWorkout,
      setMoveWeight,
      setMoveReps,
      skipMove,
      addAssignment,
      updateAssignment,
      deleteAssignment,
      addExam,
      updateExam,
      deleteExam,
      addRevision,
      toggleRevision,
      addNote,
      deleteNote,
      addSlot,
      deleteSlot,
      setSubjectInfo,
      setPomodoro,
      startBreak,
      endBreak,
      saveCheckin,
      addWater,
      addHabit,
      updateHabit,
      deleteHabit,
      toggleHabit,
      setCycle,
      markMilestonesSeen,
      markNotesSeen,
      saveReminder,
      deleteReminder,
      toggleReminder,
      markRemindersFired,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
