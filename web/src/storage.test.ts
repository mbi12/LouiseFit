import { beforeEach, describe, expect, it } from 'vitest';
import { loadState, sanitizeEntry, saveState } from './storage';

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
        name: 'Louise',
        dailyStudyGoal: 90,
        remindersEnabled: true,
        reminderTime: '19:30',
        subjects: [],
        activities: [],
      },
      timer: { subject: 'English', startedAt: null, accumulatedMs: 0, running: false },
      workout: {
        activity: '',
        startedAt: null,
        accumulatedMs: 0,
        running: false,
        setsDone: 0,
        restUntil: null,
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
});
