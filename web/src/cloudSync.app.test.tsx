// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { webcrypto } from 'node:crypto';
import type { ReactNode } from 'react';
import { StoreProvider, useStore } from './store';
import { exportDataKey, newDataKey } from './cloudCrypto';
import { writeSession } from './cloudSession';

/**
 * The promise she was given: sign in once, and after that every change goes up
 * by itself. This drives real actions through the store and watches what the
 * stand-in server is handed — including that it is ciphertext, and that a burst
 * of changes does not become a burst of uploads.
 */

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const uploads: string[] = [];
let failNext = false;

function fakeFetch() {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const fn = String(url).split('/rpc/')[1];
    if (fn === 'louisefit_save') {
      const args = JSON.parse(String(init?.body ?? '{}')) as Record<string, string>;
      uploads.push(args.p_body);
      if (failNext) {
        failNext = false;
        return { ok: false, status: 500, text: async () => 'boom' } as unknown as Response;
      }
      return { ok: true, status: 200, text: async () => 'true' } as unknown as Response;
    }
    return { ok: true, status: 200, text: async () => 'null' } as unknown as Response;
  }) as unknown as typeof fetch;
}

const wrapper = ({ children }: { children: ReactNode }) => <StoreProvider>{children}</StoreProvider>;

beforeEach(async () => {
  cleanup();
  localStorage.clear();
  localStorage.setItem('louisefit:onboarded', '1');
  uploads.length = 0;
  failNext = false;
  vi.stubGlobal('fetch', fakeFetch());
  vi.stubGlobal('Notification', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );

  // A session that was already on, with a key the database row would open.
  const dataKey = await newDataKey();
  writeSession({
    username: 'louise',
    auth: 'token',
    dataKey: await exportDataKey(dataKey),
    syncedAt: null,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a phone that is already signed in', () => {
  it('uploads on its own a few seconds after a change, and the upload is ciphertext', async () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    expect(result.current.cloud?.username).toBe('louise');

    await act(async () => {
      result.current.addEntry({ kind: 'study', title: 'Biology', minutes: 30 }, new Date());
    });

    await waitFor(() => expect(uploads.length).toBeGreaterThan(0), { timeout: 8000 });
    expect(uploads[0]).not.toContain('Biology');
    expect(uploads[0]).toContain('.');
  }, 15000);

  it('sends one upload for a burst of changes, not one each', async () => {
    const { result } = renderHook(() => useStore(), { wrapper });

    await act(async () => {
      result.current.addEntry({ kind: 'study', title: 'One', minutes: 10 }, new Date());
      result.current.addEntry({ kind: 'study', title: 'Two', minutes: 10 }, new Date());
      result.current.addEntry({ kind: 'study', title: 'Three', minutes: 10 }, new Date());
    });

    await waitFor(() => expect(uploads.length).toBe(1), { timeout: 8000 });
    // Give the debounce room to fire again if it were going to.
    await new Promise((resolve) => setTimeout(resolve, 4500));
    expect(uploads.length).toBe(1);
  }, 20000);

  it('says so when the upload fails, rather than pretending it went up', async () => {
    failNext = true;
    const { result } = renderHook(() => useStore(), { wrapper });

    await act(async () => {
      result.current.addEntry({ kind: 'study', title: 'Chemistry', minutes: 20 }, new Date());
    });

    await waitFor(() => expect(result.current.cloudError).toBeTruthy(), { timeout: 8000 });
    expect(result.current.cloud).not.toBeNull();
  }, 15000);

  it('keeps the data key in the session so it never asks for the password again', async () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    await act(async () => {
      result.current.addEntry({ kind: 'study', title: 'Physics', minutes: 20 }, new Date());
    });
    await waitFor(() => expect(uploads.length).toBe(1), { timeout: 8000 });

    const stored = JSON.parse(localStorage.getItem('louisefit:cloud')!) as Record<string, string>;
    expect(stored.username).toBe('louise');
    expect(stored.dataKey).toBeTruthy();
    expect(stored.syncedAt).toBeTruthy();
  }, 15000);
});
