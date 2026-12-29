// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { emptyState, loadState, mergeImport, saveState } from './storage';
import type { Entry, PersistedState } from './types';

const entry = (id: string, date: string): Entry => ({
  id,
  kind: 'study',
  title: 'Biology',
  date,
  minutes: 30,
});

function stateWith(entries: Entry[]): PersistedState {
  return { ...emptyState(), entries };
}

describe('restoring a backup', () => {
  beforeEach(() => localStorage.clear());

  it('adds the entries it has not seen', () => {
    const current = stateWith([entry('a', '2026-01-02T09:00:00.000Z')]);
    const result = mergeImport(current, {
      entries: [entry('b', '2026-01-03T09:00:00.000Z')],
    });
    expect(typeof result).not.toBe('string');
    if (typeof result === 'string') return;
    expect(result.added).toBe(1);
    expect(result.skipped).toBe(0);
    expect(result.state.entries).toHaveLength(2);
    // Newest first, like every other list in the app.
    expect(result.state.entries[0].id).toBe('b');
  });

  it('never duplicates, so restoring the same file twice is harmless', () => {
    const current = stateWith([entry('a', '2026-01-02T09:00:00.000Z')]);
    const file = { entries: [entry('a', '2026-01-02T09:00:00.000Z')] };
    const once = mergeImport(current, file);
    expect(typeof once).not.toBe('string');
    if (typeof once === 'string') return;
    const twice = mergeImport(once.state, file);
    expect(typeof twice).not.toBe('string');
    if (typeof twice === 'string') return;
    expect(twice.added).toBe(0);
    expect(twice.skipped).toBe(1);
    expect(twice.state.entries).toHaveLength(1);
  });

  it('keeps what she logged after taking the backup', () => {
    const current = stateWith([entry('new', '2026-02-01T09:00:00.000Z')]);
    const result = mergeImport(current, { entries: [entry('old', '2026-01-01T09:00:00.000Z')] });
    if (typeof result === 'string') throw new Error(result);
    expect(result.state.entries.map((e) => e.id).sort()).toEqual(['new', 'old']);
  });

  it('refuses things that are not backups', () => {
    expect(mergeImport(emptyState(), null)).toBe('That file is not a LouiseFit backup.');
    expect(mergeImport(emptyState(), 'hello')).toBe('That file is not a LouiseFit backup.');
    expect(mergeImport(emptyState(), {})).toBe('That backup has no entries in it.');
    expect(mergeImport(emptyState(), { entries: [{ nonsense: true }] })).toBe(
      'That backup has no entries in it.',
    );
  });

  it('brings her own subjects and activities with it', () => {
    const current = emptyState();
    current.settings.subjects = ['Biology'];
    const result = mergeImport(current, {
      entries: [entry('a', '2026-01-02T09:00:00.000Z')],
      settings: {
        name: 'Louise',
        subjects: ['Biology', 'Geography'],
        activities: [{ name: 'Hockey', mode: 'cardio' }],
      },
    });
    if (typeof result === 'string') throw new Error(result);
    expect(result.state.settings.name).toBe('Louise');
    // Geography is built in already, so it is not duplicated as a custom subject.
    expect(result.state.settings.subjects).toEqual(['Biology']);
    expect(result.state.settings.activities).toEqual([{ name: 'Hockey', mode: 'cardio' }]);
  });

  it('keeps her current goal and reminders, whatever the file says', () => {
    const current = emptyState();
    current.settings.dailyStudyGoal = 120;
    current.settings.remindersEnabled = false;
    const result = mergeImport(current, {
      entries: [entry('a', '2026-01-02T09:00:00.000Z')],
      settings: { dailyStudyGoal: 30, remindersEnabled: true, reminderTime: '06:00' },
    });
    if (typeof result === 'string') throw new Error(result);
    expect(result.state.settings.dailyStudyGoal).toBe(120);
    expect(result.state.settings.remindersEnabled).toBe(false);
  });

  it('survives a file full of rubbish', () => {
    const result = mergeImport(emptyState(), {
      entries: [
        entry('ok', '2026-01-02T09:00:00.000Z'),
        { id: 'bad', kind: 'study', title: '', date: '' },
        'nope',
      ],
      settings: { dailyStudyGoal: 'lots', subjects: [1, '  ', 'Chemistry', 'chemistry'] },
    });
    if (typeof result === 'string') throw new Error(result);
    expect(result.state.entries).toHaveLength(1);
    expect(result.state.settings.dailyStudyGoal).toBe(60);
    expect(result.state.settings.subjects).toEqual(['Chemistry']);
  });

  it('brings reminders with the backup, and never re-announces anything', () => {
    const current = {
      ...stateWith([]),
      firedReminders: ['water:mine:2026-05-13'],
      reminders: [
        { id: 'mine', kind: 'water' as const, title: 'Water', time: '09:00', days: [], enabled: true },
      ],
    };
    const result = mergeImport(current, {
      entries: [],
      settings: { name: 'Louise' },
      reminders: [
        { id: 'mine', kind: 'study' as const, title: 'Changed in the file', time: '07:00', days: [], enabled: false },
        { id: 'theirs', kind: 'study' as const, title: 'Study block', time: '18:00', days: [1, 3], enabled: true },
      ],
      firedReminders: [],
    });
    if (typeof result === 'string') throw new Error(result);

    // Hers is untouched even though the file disagrees, the file's new one is added.
    expect(result.state.reminders.find((r) => r.id === 'mine')).toMatchObject({
      title: 'Water',
      time: '09:00',
      enabled: true,
    });
    expect(result.state.reminders.find((r) => r.id === 'theirs')).toMatchObject({ days: [1, 3] });
    // What she has already been told stays told; a restored file cannot replay notices.
    expect(result.state.firedReminders).toEqual(['water:mine:2026-05-13']);
  });

  it('round-trips through storage', () => {
    saveState(stateWith([entry('a', '2026-01-02T09:00:00.000Z')]));
    const loaded = loadState();
    expect(loaded.entries[0].title).toBe('Biology');
  });
});
