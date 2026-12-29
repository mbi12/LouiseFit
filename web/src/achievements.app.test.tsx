// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

const saved = () => JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');

function daysAgo(n: number, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

async function openTab(name: RegExp) {
  const user = userEvent.setup();
  const nav = screen.getByRole('navigation', { name: /main sections/i });
  await user.click(within(nav).getByRole('button', { name }));
  return user;
}

describe('milestones', () => {
  it('shows nothing earned on a fresh install, and keeps the section honest', async () => {
    render(<Root />);
    await openTab(/progress/i);
    expect(screen.getByText('Milestones')).toBeTruthy();
    expect(screen.getByText('Nothing reached yet')).toBeTruthy();
    expect(screen.getByText(/^0 of \d+$/)).toBeTruthy();
  });

  it('earns the first session from real entries and tells her once', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 10,
        entries: [
          { id: 'e1', kind: 'study', title: 'Maths', date: daysAgo(1), minutes: 40 },
          { id: 'e2', kind: 'workout', title: 'Running', date: daysAgo(0), minutes: 30 },
        ],
      }),
    );
    render(<Root />);
    const user = await openTab(/progress/i);

    // The banner lists what she has not acknowledged yet.
    expect(screen.getAllByText(/first session/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Earned').length).toBeGreaterThanOrEqual(2);

    await user.click(screen.getByRole('button', { name: /^noted$/i }));
    expect(saved().settings.seenMilestones).toEqual(
      expect.arrayContaining(['first-session', 'first-workout']),
    );
  });

  it('does not say it again after a reload', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 10,
        entries: [{ id: 'e1', kind: 'study', title: 'Maths', date: daysAgo(1), minutes: 40 }],
        settings: { seenMilestones: ['first-session', 'five-hours'] },
      }),
    );
    render(<Root />);
    await openTab(/progress/i);
    expect(screen.queryByRole('button', { name: /^noted$/i })).toBeNull();
    expect(screen.getAllByText('Earned').length).toBeGreaterThanOrEqual(1);
  });

  it('takes the badge away when the entry behind it is deleted', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 10,
        entries: [{ id: 'e1', kind: 'study', title: 'Maths', date: daysAgo(1), minutes: 40 }],
        settings: { seenMilestones: ['first-session'] },
      }),
    );
    render(<Root />);
    const user = await openTab(/progress/i);
    await user.click(screen.getByRole('button', { name: /edit maths/i }));
    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));

    // The section is now empty again: one session was all she had.
    expect(await screen.findByText('Nothing reached yet')).toBeTruthy();
  });
});

describe('long view', () => {
  it('reports all-time totals from the entries she actually has', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 10,
        entries: [
          { id: 'e1', kind: 'study', title: 'Maths', date: daysAgo(20), minutes: 60 },
          { id: 'e2', kind: 'study', title: 'Biology', date: daysAgo(2), minutes: 90 },
          { id: 'e3', kind: 'workout', title: 'Running', date: daysAgo(1), minutes: 30, distanceKm: 5 },
        ],
      }),
    );
    render(<Root />);
    await openTab(/progress/i);

    expect(screen.getByText('Long view')).toBeTruthy();
    expect(screen.getByText('2 h 30 m')).toBeTruthy(); // every study session
    expect(screen.getAllByText('30 min').length).toBeGreaterThanOrEqual(1); // every hour moved
    expect(screen.getAllByText('5 km').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/starts on/i)).toBeTruthy();
  });

  it('says so plainly when there is nothing to show yet', async () => {
    render(<Root />);
    await openTab(/progress/i);
    expect(screen.getByText(/no month has any study in it yet/i)).toBeTruthy();
    expect(screen.getAllByText('None yet').length).toBeGreaterThanOrEqual(3);
  });
});

describe('the six month chart', () => {
  it('keeps every bar inside its box, even when training dwarfs study', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 11,
        entries: [
          // Six minutes of study in one month, ten hours of training in another.
          { id: 's', kind: 'study', title: 'Maths', date: daysAgo(40), minutes: 6 },
          { id: 'w1', kind: 'workout', title: 'Running', date: daysAgo(30), minutes: 600 },
          { id: 'w2', kind: 'workout', title: 'Rowing', date: daysAgo(2), minutes: 300 },
        ],
      }),
    );
    render(<Root />);
    await openTab(/progress/i);

    const bars = [...document.querySelectorAll('.months__bar')];
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars) {
      const height = parseFloat((bar as HTMLElement).style.height);
      expect(Number.isFinite(height)).toBe(true);
      expect(height).toBeGreaterThan(0);
      // Anything over 100 leaves the card and paints across the screen.
      expect(height).toBeLessThanOrEqual(100);
    }
  });
});
