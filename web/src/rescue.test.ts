// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The script that runs before the bundle, in `index.html` itself.
 *
 * Its whole reason to exist: on a phone there is no dev tools, so a deploy that
 * leaves Safari with a blank page is unfixable by her. This is the way out —
 * and it only appears when the app really did not start, never over a working
 * one. The test runs the actual script out of the actual file, not a copy.
 */

const html = readFileSync('index.html', 'utf8');
// index.html runs more than one inline script (the palette is applied before
// paint too), so pick the rescue one by what it does, not by being first.
const inline =
  Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    .map((m) => m[1])
    .find((body) => body.includes('boot-rescue')) ?? '';

function boot(overrides: {
  cacheKeys?: string[];
  registrations?: { unregister: () => Promise<boolean> }[];
} = {}): { reload: ReturnType<typeof vi.fn>; deleted: string[] } {
  const reload = vi.fn();
  const deleted: string[] = [];
  const caches = {
    keys: async () => overrides.cacheKeys ?? [],
    delete: async (key: string) => {
      deleted.push(key);
      return true;
    },
  };
  const navigator = {
    serviceWorker: {
      getRegistrations: async () => overrides.registrations ?? [],
    },
  };
  // The script resolves these three from its own parameters, so the test owns
  // them instead of fighting jsdom's non-configurable `location`.
  const run = new Function('location', 'caches', 'navigator', 'window', 'document', inline) as (
    l: unknown,
    c: unknown,
    n: unknown,
    w: Window,
    d: Document,
  ) => void;
  run({ reload }, caches, navigator, window, document);
  return { reload, deleted };
}

function reset() {
  document.body.innerHTML = '<div id="root"></div>';
}

beforeEach(() => {
  reset();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const panel = () => document.getElementById('boot-rescue');

describe('when the app really is broken', () => {
  it('is not in the file unless the app fails to mount', async () => {
    expect(inline).toBeTruthy();
    vi.useFakeTimers();
    document.getElementById('root')!.appendChild(document.createElement('p'));
    boot();
    vi.advanceTimersByTime(7000);
    expect(panel()).toBeNull();
  });

  it('explains itself and offers two ways out after a script error', () => {
    boot();
    window.dispatchEvent(new Event('error'));
    expect(panel()).toBeTruthy();
    expect(panel()!.textContent).toMatch(/didn't start/i);
    expect(panel()!.textContent).toMatch(/your entries stay/i);
    const buttons = panel()!.querySelectorAll('button');
    expect(Array.from(buttons).map((b) => b.textContent)).toEqual([
      'Clear the old copy and reload',
      'Try again',
    ]);
  });

  it('catches an app that never mounted, without any error at all', () => {
    vi.useFakeTimers();
    boot();
    expect(panel()).toBeNull();
    vi.advanceTimersByTime(6500);
    expect(panel()).toBeTruthy();
  });

  it('clears the old caches and the service workers, then reloads', async () => {
    const unregister = vi.fn(async () => true);
    const { reload, deleted } = boot({
      cacheKeys: ['workbox-precache-v2', 'louisefit-pages'],
      registrations: [{ unregister }],
    });
    window.dispatchEvent(new Event('error'));

    const clear = Array.from(panel()!.querySelectorAll('button')).find((b) =>
      /clear the old copy/i.test(b.textContent ?? ''),
    )!;
    clear.click();
    await vi.waitFor(() => expect(reload).toHaveBeenCalled());

    expect(deleted).toEqual(['workbox-precache-v2', 'louisefit-pages']);
    expect(unregister).toHaveBeenCalled();
  });

  it('does not touch her entries: no storage is cleared anywhere in the script', () => {
    expect(inline).not.toMatch(/localStorage\.clear/);
    expect(inline).not.toMatch(/indexedDB\.deleteDatabase/);
  });
});
