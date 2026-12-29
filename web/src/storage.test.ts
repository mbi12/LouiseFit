import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
  clearState,
  emptyState,
  loadState,
  mergeImport,
  sanitizeEntry,
  sanitizeReminder,
  saveState,
} from './storage';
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
  get length(): number {
    return this.map.size;
  }
  key(i: number): string | null {
    return [...this.map.keys()][i] ?? null;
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
      assignments: [],
      exams: [],
      notes: [],
      slots: [],
      checkins: [],
      habits: [],
      reminders: [],
      firedReminders: [],
    });

    const loaded = loadState();
    expect(loaded.entries).toHaveLength(1);
    expect(loaded.entries[0].title).toBe('English');
    expect(loaded.settings.name).toBe('Louise');
    expect(loaded.settings.dailyStudyGoal).toBe(90);
    expect(loaded.settings.reminderTime).toBe('19:30');
  });

  it('keeps her reminders across a save and reload', () => {
    const state = emptyState();
    saveState({
      ...state,
      reminders: [
        {
          id: 'r1',
          kind: 'water',
          title: 'Water',
          time: '15:00',
          days: [1, 3, 5],
          enabled: true,
        },
        { id: 'r2', kind: 'exam', title: 'Biology paper', time: '07:30', days: [], date: '2026-06-04', enabled: false },
      ],
    });
    const loaded = loadState();
    expect(loaded.reminders).toHaveLength(2);
    expect(loaded.reminders[0]).toMatchObject({ title: 'Water', days: [1, 3, 5], time: '15:00' });
    expect(loaded.reminders[1]).toMatchObject({ date: '2026-06-04', enabled: false, days: [] });
  });

  it('refuses a reminder without a time, a title or a real kind', () => {
    expect(sanitizeReminder({ kind: 'water', title: 'Water', time: '3pm' })).toBeNull();
    expect(sanitizeReminder({ kind: 'water', title: '   ', time: '15:00' })).toBeNull();
    expect(sanitizeReminder({ kind: 'sleep', title: 'Sleep', time: '22:00' })).toBeNull();
    expect(sanitizeReminder({ kind: 'water', title: 'Water', time: '15:00', days: [9, 1, 1] })).toMatchObject({
      days: [1],
      enabled: true,
    });
  });

  it('drops a reminder with a broken date instead of guessing', () => {
    const reminder = sanitizeReminder({
      kind: 'exam',
      title: 'Maths',
      time: '08:00',
      days: [2],
      date: '4 June',
    });
    expect(reminder?.date).toBeUndefined();
    // The weekday list survives, so the reminder still runs rather than vanishing.
    expect(reminder?.days).toEqual([2]);
  });

  it('clearing everything leaves no LouiseFit key behind', () => {
    saveState(emptyState());
    localStorage.setItem('louisefit:splashOn', '2026-05-13');
    localStorage.setItem('louisefit:goalParty', '2026-05-13');
    localStorage.setItem('something-else', 'kept');

    clearState();

    const left: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key) left.push(key);
    }
    expect(left.filter((k) => k.startsWith('louisefit:'))).toEqual([]);
    // It only clears its own keys.
    expect(left).toContain('something-else');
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

describe('study data (v8)', () => {
  const put = (over: Record<string, unknown>) => {
    localStorage.setItem('louisefit:state', JSON.stringify({ entries: [], ...over }));
    return loadState();
  };

  it('gives an older file empty study lists and the default rhythm', () => {
    const s = put({ version: 7 });
    expect(s.version).toBe(SCHEMA_VERSION);
    expect(s.assignments).toEqual([]);
    expect(s.exams).toEqual([]);
    expect(s.notes).toEqual([]);
    expect(s.slots).toEqual([]);
    expect(s.settings.pomodoro).toEqual({ focus: 25, break: 5, longBreak: 15, cycles: 4 });
    expect(s.settings.subjectInfo).toEqual({});
  });

  it('keeps real work and drops what could never be shown', () => {
    const s = put({
      assignments: [
        {
          id: 'a1',
          title: 'Lab report',
          subject: 'Biology',
          due: '2026-05-14T17:00:00.000Z',
          priority: 'high',
          status: 'doing',
          createdAt: '2026-05-01T00:00:00.000Z',
        },
        { id: 'a2', title: 'No date', subject: 'Maths' },
        { id: 'a3', title: '', subject: 'Maths', due: '2026-05-14T17:00:00.000Z' },
        { id: 'a1', title: 'Duplicate id', subject: 'Maths', due: '2026-05-14T17:00:00.000Z' },
      ],
      slots: [
        { id: 's1', weekday: 0, subject: 'Maths', start: '16:00', end: '17:30' },
        { id: 's2', weekday: 9, subject: 'Maths', start: '16:00', end: '17:30' },
        { id: 's3', weekday: 1, subject: 'Maths', start: '18:00', end: '18:00' },
      ],
    });
    expect(s.assignments.map((a) => a.id)).toEqual(['a1']);
    expect(s.assignments[0]).toMatchObject({ priority: 'high', status: 'doing' });
    expect(s.slots.map((x) => x.id)).toEqual(['s1']);
  });

  it('cleans up exams, their revision and her notes', () => {
    const s = put({
      exams: [
        {
          id: 'e1',
          title: 'Paper 1',
          subject: 'Biology',
          date: '2026-05-20',
          revision: [
            { id: 'r1', text: 'Cells', done: true },
            { id: 'r2', text: '', done: false },
          ],
        },
        { id: 'e2', title: 'Bad date', subject: 'Biology', date: '20 May' },
      ],
      notes: [
        { id: 'n1', subject: 'Biology', body: '  Mitochondria  ', createdAt: '2026-05-02T10:00:00.000Z' },
        { id: 'n2', subject: 'Biology', body: '   ', createdAt: '2026-05-02T10:00:00.000Z' },
      ],
    });
    expect(s.exams).toHaveLength(1);
    expect(s.exams[0].revision.map((r) => r.id)).toEqual(['r1']);
    expect(s.notes).toHaveLength(1);
    expect(s.notes[0].body).toBe('Mitochondria');
  });

  it('clamps the rhythm and the subject details instead of trusting them', () => {
    const s = put({
      settings: {
        pomodoro: { focus: 400, break: 0, longBreak: 999, cycles: 40 },
        subjectInfo: {
          Biology: { color: 'neon', icon: 'skull', weeklyGoal: 99999, note: 'x' },
        },
      },
    });
    expect(s.settings.pomodoro).toEqual({ focus: 180, break: 1, longBreak: 120, cycles: 12 });
    expect(s.settings.subjectInfo.Biology).toMatchObject({ color: 'blush', icon: 'book' });
    expect(s.settings.subjectInfo.Biology.weeklyGoal).toBe(3000);
  });

  it('throws away a break that ended while the app was closed', () => {
    const s = put({
      timer: { subject: 'Maths', startedAt: null, accumulatedMs: 0, running: false, breakUntil: 1 },
    });
    expect(s.timer.breakUntil ?? null).toBeNull();
  });
});

describe('wellness data (v9)', () => {
  const put = (over: Record<string, unknown>) => {
    localStorage.setItem('louisefit:state', JSON.stringify({ entries: [], ...over }));
    return loadState();
  };

  it('gives an older file nothing to show and the default water goal', () => {
    const s = put({ version: 8 });
    expect(s.version).toBe(SCHEMA_VERSION);
    expect(s.checkins).toEqual([]);
    expect(s.habits).toEqual([]);
    expect(s.settings.waterGoal).toBe(8);
    expect(s.settings.cycle).toEqual({ enabled: false, length: 28 });
  });

  it('keeps one check-in per real day and drops what cannot be a day', () => {
    const s = put({
      checkins: [
        { date: '2026-05-13', mood: 4, energy: 3, sleepHours: 7.26, water: 3, note: '  sore legs ' },
        { date: '2026-02-31', mood: 1 },
        { date: '13 May', mood: 2 },
        { date: '2026-05-13', mood: 1, water: 9 },
      ],
    });
    expect(s.checkins).toHaveLength(1);
    expect(s.checkins[0]).toMatchObject({
      id: '2026-05-13',
      mood: 4,
      sleepHours: 7.5,
      water: 3,
      note: 'sore legs',
    });
  });

  it('clamps a mood that is not on the scale instead of storing it', () => {
    const s = put({ checkins: [{ date: '2026-05-13', mood: 9, energy: 0, water: 99 }] });
    expect(s.checkins[0].mood).toBeUndefined();
    expect(s.checkins[0].energy).toBeUndefined();
    expect(s.checkins[0].water).toBe(40);
  });

  it('keeps habits sandboxed: real ticks only, targets in range, archived stays archived', () => {
    const s = put({
      habits: [
        {
          id: 'h1',
          name: '  Stretch  ',
          perWeek: 12,
          ticks: ['2026-05-11', '2026-05-11', 'nope', '2026-02-31'],
        },
        { id: 'h2', name: '', perWeek: 3 },
        { id: 'h3', name: 'Water', perWeek: 0, archived: true },
      ],
    });
    expect(s.habits).toHaveLength(2);
    expect(s.habits[0]).toMatchObject({ name: 'Stretch', perWeek: 7, ticks: ['2026-05-11'] });
    // A target of zero is not a target; seven days is the sane fallback.
    expect(s.habits[1]).toMatchObject({ name: 'Water', perWeek: 7, archived: true });
  });

  it('only keeps a cycle length that could be a cycle', () => {
    const s = put({
      settings: { cycle: { enabled: true, lastStart: '2026-05-01', length: 300 }, waterGoal: 99 },
    });
    expect(s.settings.cycle).toMatchObject({ enabled: true, lastStart: '2026-05-01', length: 28 });
    expect(s.settings.waterGoal).toBe(30);
  });

  it('merges a backup by day and by habit without overwriting her own days', () => {
    const mine = put({
      checkins: [{ date: '2026-05-13', mood: 4 }],
      habits: [{ id: 'h1', name: 'Stretch', perWeek: 4, ticks: ['2026-05-12'] }],
    });
    const file = {
      entries: [],
      settings: { name: '' },
      checkins: [
        { date: '2026-05-13', mood: 1 },
        { date: '2026-05-12', mood: 5 },
      ],
      habits: [{ id: 'h1', name: 'Stretch', perWeek: 4, ticks: ['2026-05-11', '2026-05-12'] }],
    };
    const result = mergeImport(mine, file);
    expect(typeof result).not.toBe('string');
    if (typeof result === 'string') return;
    const state = result.state;
    expect(state.checkins.map((c) => c.date)).toEqual(['2026-05-13', '2026-05-12']);
    expect(state.checkins[0].mood).toBe(4); // hers wins
    expect(state.checkins[1].mood).toBe(5); // the day she never wrote is filled in
    expect(state.habits[0].ticks).toEqual(['2026-05-11', '2026-05-12']);
  });
});

describe('milestones (v10)', () => {
  const put = (over: Record<string, unknown>) => {
    localStorage.setItem('louisefit:state', JSON.stringify({ entries: [], ...over }));
    return loadState();
  };

  it('starts with nothing acknowledged and a v9 file upgrades cleanly', () => {
    const s = put({ version: 9 });
    expect(s.version).toBe(SCHEMA_VERSION);
    expect(s.settings.seenMilestones).toEqual([]);
  });

  it('keeps acknowledged ids tidy and drops anything that is not one', () => {
    const s = put({
      settings: {
        seenMilestones: ['first-session', 'first-session', '  first-workout  ', 7, '', 'x'.repeat(100)],
      },
    });
    expect(s.settings.seenMilestones).toHaveLength(3);
    expect(s.settings.seenMilestones[0]).toBe('first-session');
    expect(s.settings.seenMilestones[1]).toBe('first-workout');
    expect(s.settings.seenMilestones[2]).toHaveLength(60);
  });
});

describe('personalisation (v11)', () => {
  const put = (over: Record<string, unknown>) => {
    localStorage.setItem('louisefit:state', JSON.stringify({ entries: [], ...over }));
    return loadState();
  };
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AABAAAAP//AwA=';

  it('upgrades a v10 file with nothing set', () => {
    const s = put({ version: 10 });
    expect(s.version).toBe(SCHEMA_VERSION);
    expect(s.settings.avatar).toBeUndefined();
    expect(s.settings.letter).toBeUndefined();
    expect(s.settings.showLetter).toBe(false);
  });

  it('keeps a small image data URL and refuses anything else', () => {
    expect(put({ settings: { avatar: tinyPng } }).settings.avatar).toBe(tinyPng);
    expect(put({ settings: { avatar: 'https://example.com/me.png' } }).settings.avatar).toBeUndefined();
    expect(put({ settings: { avatar: 'data:text/html;base64,PHNjcmlwdD4=' } }).settings.avatar).toBeUndefined();
    expect(
      put({ settings: { avatar: `data:image/png;base64,${'A'.repeat(500_000)}` } }).settings.avatar,
    ).toBeUndefined();
  });

  it('trims his message and keeps the switch honest', () => {
    const s = put({ settings: { letter: '  For you.  ', showLetter: true } });
    expect(s.settings.letter).toBe('For you.');
    expect(s.settings.showLetter).toBe(true);

    const long = put({ settings: { letter: 'x'.repeat(600) } });
    expect(long.settings.letter).toHaveLength(300);
    expect(put({ settings: { letter: '   ' } }).settings.letter).toBeUndefined();
    expect(put({ settings: { showLetter: 'yes' } }).settings.showLetter).toBe(false);
  });
});
