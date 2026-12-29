import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from './storage';
import type { Entry } from './types';
import { STORAGE_KEYS, presentKeys, privacyInventory, sensitiveThings } from './privacy';

const entry = (id: string, kind: 'study' | 'workout', notes?: string): Entry => ({
  id,
  kind,
  title: kind === 'study' ? 'Maths' : 'Running',
  date: '2026-05-12T09:00:00.000Z',
  minutes: 30,
  notes,
});

const base = {
  entries: [],
  settings: { ...DEFAULT_SETTINGS },
  checkins: [],
  habits: [],
  assignments: [],
  exams: [],
  notes: [],
  slots: [],
  reminders: [],
};

const row = (input: Parameters<typeof privacyInventory>[0], label: string) => {
  const found = privacyInventory(input).find((r) => r.label === label);
  if (!found) throw new Error(`no row ${label}`);
  return found.value;
};

describe('the inventory', () => {
  it('says what is there and what is not', () => {
    expect(row(base, 'Study sessions')).toBe('0 sessions');
    expect(row(base, 'Workouts')).toBe('0 workouts');
    expect(row(base, 'Her name')).toBe('not entered');
    expect(row(base, 'Her photo')).toBe('none');
    expect(row(base, 'Cycle dates')).toBe('none');
    expect(row(base, 'Reminders')).toBe('0 reminders');
  });

  it('counts only real things', () => {
    const input = {
      ...base,
      entries: [entry('a', 'study', 'cells'), entry('b', 'study'), entry('c', 'workout')],
      settings: { ...DEFAULT_SETTINGS, name: 'Louise' },
      checkins: [
        { id: '2026-05-12', date: '2026-05-12', mood: 4 as const, createdAt: '2026-05-12T08:00:00.000Z' },
      ],
    };
    expect(row(input, 'Study sessions')).toBe('2 sessions');
    expect(row(input, 'Workouts')).toBe('1 workout');
    expect(row(input, 'Sessions with a note on them')).toBe('1 session');
    expect(row(input, 'Days checked in')).toBe('1 day');
    expect(row(input, 'Her name')).toBe('saved');
  });

  it('knows which three things can be deleted on their own', () => {
    expect(sensitiveThings(base)).toEqual({ photo: false, letter: false, cycle: false });
    const set = {
      ...base,
      settings: {
        ...DEFAULT_SETTINGS,
        avatar: 'data:image/png;base64,AAAA',
        letter: 'For you.',
        cycle: { enabled: true, lastStart: '2026-05-01', length: 28 },
      },
    };
    expect(sensitiveThings(set)).toEqual({ photo: true, letter: true, cycle: true });
    expect(sensitiveThings({ ...set, settings: { ...set.settings, letter: '   ' } }).letter).toBe(
      false,
    );
  });
});

describe('the keys', () => {
  it('names only keys this app writes, and lists the ones actually set', () => {
    const store = {
      getItem: vi.fn((key: string) => (key === 'louisefit:state' ? '{}' : null)),
    } as unknown as Storage;
    expect(presentKeys(store)).toEqual(['louisefit:state']);
    expect(STORAGE_KEYS).toContain('louisefit:state');
    expect(STORAGE_KEYS.every((k) => k.startsWith('louisefit:'))).toBe(true);
    // Which reminders have been shown lives inside the main entry, not in a key.
    expect(STORAGE_KEYS).not.toContain('louisefit:lastReminder');
  });

  it('survives a browser that refuses storage', () => {
    const store = {
      getItem: () => {
        throw new Error('private mode');
      },
    } as unknown as Storage;
    expect(presentKeys(store)).toEqual([]);
  });
});
