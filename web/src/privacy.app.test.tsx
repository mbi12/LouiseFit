// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  // Already set up: the welcome questions are exercised in onboarding.app.test.
  localStorage.setItem('louisefit:onboarded', '1');
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const saved = () => JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');

async function openProfile() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /open profile/i }));
  return user;
}

describe('the privacy screen', () => {
  it('says, in plain words, that nothing is sent anywhere', async () => {
    render(<Root />);
    await openProfile();

    expect(screen.getByText('Privacy')).toBeTruthy();
    expect(screen.getByText(/nothing leaves this phone/i)).toBeTruthy();
    expect(screen.getByText(/no account, no server and no analytics/i)).toBeTruthy();
    expect(screen.getByText(/works with the phone in flight mode/i)).toBeTruthy();
    // The honest part: it is not separately locked.
    expect(screen.getByText(/not separately password-protected/i)).toBeTruthy();
  });

  it('counts what is actually on the phone', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 11,
        entries: [
          { id: 'a', kind: 'study', title: 'Maths', date: '2026-05-12T09:00:00.000Z', minutes: 30 },
          { id: 'b', kind: 'workout', title: 'Running', date: '2026-05-11T09:00:00.000Z', minutes: 20 },
        ],
        settings: { name: 'Louise', avatar: 'data:image/png;base64,iVBORw0KGgo=' },
        checkins: [
          { id: '2026-05-12', date: '2026-05-12', mood: 4, createdAt: '2026-05-12T08:00:00.000Z' },
        ],
      }),
    );
    render(<Root />);
    await openProfile();

    expect(screen.getByText('1 session')).toBeTruthy(); // study sessions
    expect(screen.getByText('1 workout')).toBeTruthy();
    expect(screen.getByText('1 day')).toBeTruthy(); // days checked in
    // Her name and photo are listed as saved.
    expect(screen.getAllByText('saved').length).toBeGreaterThanOrEqual(2);
  });

  it('deletes one sensitive thing at a time, and only that thing', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 11,
        entries: [],
        settings: {
          name: 'Louise',
          avatar: 'data:image/png;base64,iVBORw0KGgo=',
          letter: 'For you.',
          showLetter: true,
          cycle: { enabled: true, lastStart: '2026-05-01', length: 28 },
        },
      }),
    );
    render(<Root />);
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: /delete my photo/i }));
    expect(saved().settings.avatar).toBeUndefined();
    expect(saved().settings.letter).toBe('For you.'); // untouched

    await user.click(screen.getByRole('button', { name: /delete the message on home/i }));
    expect(saved().settings.letter).toBeUndefined();
    expect(saved().settings.showLetter).toBe(false);

    await user.click(screen.getByRole('button', { name: /delete my cycle dates/i }));
    expect(saved().settings.cycle).toMatchObject({ enabled: false, length: 28 });
    expect(saved().settings.cycle.lastStart).toBeUndefined();
    expect(saved().settings.name).toBe('Louise'); // her name is not swept up
  });

  it('makes no network requests across any screen', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(new Response('nope')));
    vi.stubGlobal('fetch', fetchSpy);
    const xhr = vi.fn();
    vi.stubGlobal('XMLHttpRequest', xhr);
    vi.stubGlobal('WebSocket', vi.fn());

    render(<Root />);
    const user = userEvent.setup();
    const nav = screen.getByRole('navigation');

    for (const name of [/^home$/i, /^study$/i, /^sports$/i, /^progress$/i]) {
      await user.click(within(nav).getByRole('button', { name }));
    }
    await user.click(screen.getByRole('button', { name: /open profile/i }));

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
  });
});
