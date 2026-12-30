// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { copyCount, keepCopy, keepPreMigration, recoverCopy, requestPersistence } from './safety';
import {
  SCHEMA_VERSION,
  clearState,
  emptyState,
  loadState,
  saveState,
  takeRecovery,
} from './storage';

/**
 * The promises this feature makes, in order of how badly a broken one would
 * hurt: a bad write never destroys the log, a deleted log stays deleted, and no
 * copy is ever invented.
 */

const KEY = 'louisefit:state';

function stateWith(ids: string[]) {
  const base = emptyState();
  return {
    ...base,
    entries: ids.map((id, i) => ({
      id,
      kind: 'study' as const,
      title: 'Mathematics',
      date: new Date(2026, 11, 20 + i, 9, 0).toISOString(),
      minutes: 20,
    })),
  };
}

beforeEach(() => {
  localStorage.clear();
  takeRecovery();
});

describe('the copy taken on every save', () => {
  it('follows the state that was just written', () => {
    keepCopy(stateWith(['a']), new Date(2026, 11, 29, 9));
    const copy = recoverCopy();
    expect((copy?.state as { entries: { id: string }[] }).entries[0].id).toBe('a');
    expect(copy?.version).toBe(SCHEMA_VERSION);
  });

  it('keeps one dated slot per day, three days at most', () => {
    keepCopy(stateWith(['a']), new Date(2026, 11, 27, 9));
    keepCopy(stateWith(['b']), new Date(2026, 11, 28, 9));
    keepCopy(stateWith(['c']), new Date(2026, 11, 29, 9));
    expect(copyCount()).toBe(3);

    // A fourth day pushes the oldest out.
    keepCopy(stateWith(['d']), new Date(2026, 11, 30, 9));
    expect(copyCount()).toBe(3);
    const ids = [1, 2, 3].map((n) => {
      const raw = JSON.parse(localStorage.getItem(`louisefit:state:copy${n}`) ?? '{}');
      return raw.state?.entries?.[0]?.id;
    });
    expect(ids).toEqual(['d', 'c', 'b']);
  });

  it('does not overwrite the day it already has', () => {
    keepCopy(stateWith(['morning']), new Date(2026, 11, 29, 8));
    keepCopy(stateWith(['evening']), new Date(2026, 11, 29, 22));
    const slot = JSON.parse(localStorage.getItem('louisefit:state:copy1') ?? '{}');
    // The first snapshot of the day survives a bad afternoon.
    expect(slot.state.entries[0].id).toBe('morning');
    // The mirror still tracks the latest state.
    expect((recoverCopy()?.state as { entries: { id: string }[] }).entries[0].id).toBe('evening');
  });

  it('skips a half-written copy instead of throwing', () => {
    localStorage.setItem('louisefit:state:backup', '{ half');
    localStorage.setItem('louisefit:state:copy1', JSON.stringify({ at: '2026-12-28', version: 12, state: stateWith(['ok']) }));
    expect((recoverCopy()?.state as { entries: { id: string }[] }).entries[0].id).toBe('ok');
  });

  it('invents nothing when there is nothing to find', () => {
    expect(recoverCopy()).toBeNull();
    expect(copyCount()).toBe(0);
  });
});

describe('when the live key disappears', () => {
  it('brings her log back from the automatic copy, and says when it was from', () => {
    const state = stateWith(['a', 'b']);
    saveState(state);
    const at = recoverCopy()?.at;

    localStorage.removeItem(KEY); // the Safari-cleared-storage case
    const recovered = loadState();

    expect(recovered.entries.map((e) => e.id)).toEqual(['a', 'b']);
    expect(takeRecovery()).toBe(at);
    // Read once only.
    expect(takeRecovery()).toBeNull();
  });

  it('recovers a live key that has been corrupted rather than cleared', () => {
    saveState(stateWith(['x']));
    localStorage.setItem(KEY, 'not json at all');
    expect(loadState().entries.map((e) => e.id)).toEqual(['x']);
    expect(takeRecovery()).not.toBeNull();
  });

  it('starts empty, and stays empty, when she deleted everything on purpose', () => {
    saveState(stateWith(['a']));
    clearState(); // "Clear all data" removes every louisefit: key, copies included
    expect(recoverCopy()).toBeNull();
    expect(copyCount()).toBe(0);
    expect(loadState().entries).toEqual([]);
    expect(takeRecovery()).toBeNull();
  });
});

describe('an upgrade', () => {
  it('keeps the exact bytes it is about to rewrite', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ version: SCHEMA_VERSION - 1, entries: [{ id: 'old', kind: 'study', title: 'Maths', date: new Date(2026, 11, 1).toISOString(), minutes: 10 }] }),
    );
    const loaded = loadState();
    expect(loaded.entries[0].id).toBe('old');

    const kept = JSON.parse(localStorage.getItem('louisefit:state:premigration') ?? '{}');
    expect(kept.version).toBe(SCHEMA_VERSION - 1);
    expect(kept.state.entries[0].id).toBe('old');
  });

  it('does not bother when the file is already this version', () => {
    saveState(stateWith(['a']));
    loadState();
    expect(localStorage.getItem('louisefit:state:premigration')).toBeNull();
  });

  it('ignores a pre-migration copy it cannot read', () => {
    expect(() => keepPreMigration('{broken', 3)).not.toThrow();
  });
});

describe('asking the browser to keep the data', () => {
  it('says yes when it already is persistent', async () => {
    vi.stubGlobal('navigator', { storage: { persisted: async () => true, persist: async () => false } });
    expect(await requestPersistence()).toBe(true);
    vi.unstubAllGlobals();
  });

  it('asks once when it has not decided yet', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } });
    expect(await requestPersistence()).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('reports no rather than throwing when the phone has no such thing', async () => {
    expect(await requestPersistence()).toBe(false);
  });
});
