import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadState, sanitizeEntry, saveState } from './storage';
import { DEFAULT_DASHBOARD } from './types';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
  clear(): void {
    this.map.clear();
  }
}

beforeEach(() => {
  (globalThis as unknown as { localStorage: MemoryStorage }).localStorage = new MemoryStorage();
});

describe('sanitizeEntry', () => {
  it('keeps a valid entry', () => {
    const e = sanitizeEntry({
      id: 'a',
      kind: 'study',
      title: 'Science',
      date: '2026-03-02T10:00:00.000Z',
      minutes: 30,
    });
    expect(e?.title).toBe('Science');
    expect(e?.minutes).toBe(30);
  });

  it('drops an unknown kind', () => {
    expect(sanitizeEntry({ kind: 'nap', title: 'x', date: '2026-03-02T10:00:00.000Z' })).toBeNull();
  });

  it('drops an unparseable date', () => {
    expect(sanitizeEntry({ kind: 'study', title: 'x', date: 'not-a-date' })).toBeNull();
  });

  it('drops non-objects', () => {
    expect(sanitizeEntry(null)).toBeNull();
    expect(sanitizeEntry('hello')).toBeNull();
  });
});

describe('persistence round trip', () => {
  it('saves and reloads entries and settings', () => {
    saveState({
      version: 2,
      entries: [
        { id: 'a', kind: 'study', title: 'English', date: '2026-03-02T10:00:00.000Z', minutes: 40 },
      ],
      settings: {
        ...DEFAULT_SETTINGS,
        name: 'Louise',
        dailyStudyGoal: 90,
        remindersEnabled: true,
        reminderTime: '19:30',
      },
      timer: { subject: 'English', startedAt: null, accumulatedMs: 0, running: false },
      workout: {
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
      },
    });

    const loaded = loadState();
    expect(loaded.entries).toHaveLength(1);
    expect(loaded.entries[0].title).toBe('English');
    expect(loaded.settings.name).toBe('Louise');
    expect(loaded.settings.dailyStudyGoal).toBe(90);
    expect(loaded.settings.reminderTime).toBe('19:30');
  });

  it('falls back to safe defaults on corrupt JSON', () => {
    localStorage.setItem('louisefit:state', '{not json');
    const loaded = loadState();
    expect(loaded.entries).toEqual([]);
    expect(loaded.settings.dailyStudyGoal).toBe(60);
  });

  it('repairs an out-of-range goal', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({ entries: [], settings: { dailyStudyGoal: 5000 } }),
    );
    expect(loadState().settings.dailyStudyGoal).toBe(60);
  });

  it('returns empty state when nothing is stored', () => {
    expect(loadState().entries).toEqual([]);
  });

  it('loads a schema-3 file and gives it the new fields', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 3,
        entries: [
          { id: 'a', kind: 'workout', title: 'Strength training', date: '2026-03-02T10:00:00.000Z', sets: 3, reps: 10 },
        ],
        settings: { name: 'Louise', dailyStudyGoal: 90, subjects: [], activities: [] },
        timer: { subject: 'English', startedAt: null, accumulatedMs: 0, running: false },
        workout: { activity: '', startedAt: null, accumulatedMs: 0, running: false, setsDone: 0, restUntil: null },
      }),
    );
    const loaded = loadState();
    expect(loaded.entries[0].weightKg).toBeUndefined();
    expect(loaded.settings.routines).toEqual([]);
    expect(loaded.settings.plan).toEqual({});
    expect(loaded.workout.targetSets).toBe(0);
    expect(loaded.workout.restSeconds).toBe(60);
  });

  it('drops a plan entry whose routine is gone', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        entries: [],
        settings: { routines: [], plan: { mon: 'deleted-routine', tue: 'deleted-too' } },
      }),
    );
    expect(loadState().settings.plan).toEqual({});
  });

  it('keeps a routine whose plan entry is real', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        entries: [],
        settings: {
          routines: [{ id: 'r1', name: 'Glutes & Legs', activity: 'Strength training', mode: 'strength', exercises: [{ name: 'Hip thrust', sets: 4, reps: 12, restSeconds: 90 }] }],
          plan: { mon: 'r1', wed: 'gone' },
        },
      }),
    );
    const loaded = loadState();
    expect(loaded.settings.routines[0].exercises[0].weightKg).toBeUndefined();
    expect(loaded.settings.plan).toEqual({ mon: 'r1' });
  });

  it('refuses a weight of zero or less', () => {
    const entry = sanitizeEntry({ kind: 'workout', title: 'Squat', date: '2026-03-02T10:00:00.000Z', weightKg: 0 });
    expect(entry?.weightKg).toBeUndefined();
  });

  it('keeps a card she turned off and ignores keys that are not cards', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        entries: [],
        settings: { dashboard: { recent: false, nonsense: true, streaks: 'yes' } },
      }),
    );
    const dash = loadState().settings.dashboard;
    expect(dash.recent).toBe(false);
    expect(dash.streaks).toBe(true);
    expect(Object.keys(dash).sort()).toEqual(Object.keys(DEFAULT_DASHBOARD).sort());
  });

  it('keeps her favourites clean and her own movements sane', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        entries: [],
        settings: {
          favouriteExercises: ['Squat', ' squat ', '', 42, 'Plank'],
          exercises: [
            { name: 'Cable kickback', group: 'Legs & glutes', equipment: 'Machine' },
            { name: 'Cable kickback', group: 'Core', equipment: 'Bands' },
            { name: 'Odd one', group: 'Not a group', equipment: 'Not equipment' },
            'nonsense',
          ],
        },
      }),
    );
    const loaded = loadState().settings;
    expect(loaded.favouriteExercises).toEqual(['Squat', 'Plank']);
    expect(loaded.exercises).toHaveLength(2);
    expect(loaded.exercises[1]).toEqual({
      name: 'Odd one',
      group: 'Full body',
      equipment: 'Bodyweight',
    });
  });

  it('only keeps a body weight that could be a person', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({ entries: [], settings: { bodyWeightKg: 4 } }),
    );
    expect(loadState().settings.bodyWeightKg).toBeUndefined();

    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({ entries: [], settings: { bodyWeightKg: 61.4 } }),
    );
    expect(loadState().settings.bodyWeightKg).toBe(61.4);
  });

  it('clamps weekly goals instead of trusting the file', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({ entries: [], settings: { weeklyWorkouts: 900, weeklyMoveMinutes: -10 } }),
    );
    const loaded = loadState().settings;
    expect(loaded.weeklyWorkouts).toBe(21);
    expect(loaded.weeklyMoveMinutes).toBe(0);
  });

  it('keeps per-movement records but clamps nonsense', () => {
    const entry = sanitizeEntry({
      kind: 'workout',
      title: 'Strength training',
      date: '2026-03-02T10:00:00.000Z',
      moves: [
        { name: 'Hip thrust', sets: 99, reps: -3, weightKg: 40 },
        { name: '', sets: 3, reps: 10 },
      ],
    });
    expect(entry?.moves).toHaveLength(1);
    expect(entry?.moves?.[0]).toEqual({ name: 'Hip thrust', sets: 20, reps: 0, weightKg: 40 });
  });

  it('restores a live session mid-movement', () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        entries: [],
        workout: {
          activity: 'Strength training',
          startedAt: 1,
          accumulatedMs: 0,
          running: true,
          setsDone: 4,
          targetSets: 10,
          restSeconds: 90,
          restUntil: null,
          moveIndex: 1,
          moves: [{ name: 'Hip thrust', targetSets: 4, sets: 4, reps: 12, weightKg: 40 }],
        },
      }),
    );
    const w = loadState().workout;
    expect(w.moveIndex).toBe(1);
    expect(w.moves[0].name).toBe('Hip thrust');
    expect(w.restSeconds).toBe(90);
  });
});
