// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  localStorage.setItem('louisefit:onboarded', '1');
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  // jsdom has no canvas: `shareWeekCard` must then say so, never pretend.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

async function pastSplash() {
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
}

async function openProgress() {
  const user = userEvent.setup();
  render(<Root />);
  await pastSplash();
  const nav = screen.getByRole('navigation');
  const progress = Array.from(nav.querySelectorAll('button')).find((b) =>
    /progress/i.test(b.textContent ?? ''),
  ) as HTMLElement;
  await user.click(progress);
  return user;
}

function seedEntry(daysAgo: number, minutes: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(9, 0, 0, 0);
  const existing = JSON.parse(localStorage.getItem('louisefit:state') ?? '{"entries":[]}');
  localStorage.setItem(
    'louisefit:state',
    JSON.stringify({
      version: 12,
      settings: {},
      ...existing,
      entries: [
        ...(existing.entries ?? []),
        {
          id: `e${daysAgo}`,
          kind: 'study',
          title: 'Mathematics',
          date: date.toISOString(),
          minutes,
        },
      ],
    }),
  );
}

describe('the week as a picture', () => {
  it('is not offered before there is a week to show', async () => {
    await openProgress();
    expect(screen.queryByRole('button', { name: /share my week/i })).toBeNull();
  });

  it('is offered once she has logged something this week', async () => {
    seedEntry(0, 40);
    await openProgress();
    expect(screen.getByRole('button', { name: /share my week/i })).toBeTruthy();
  });

  it('is not offered when this week is empty, even if older days exist', async () => {
    seedEntry(20, 40);
    await openProgress();
    expect(screen.queryByRole('button', { name: /share my week/i })).toBeNull();
  });

  it('says plainly when the picture could not be made, instead of going quiet', async () => {
    seedEntry(0, 40);
    const user = await openProgress();

    await user.click(screen.getByRole('button', { name: /share my week/i }));

    const toast = await screen.findByText(/could not make the picture/i);
    expect(toast).toBeTruthy();
    // And the button comes back, ready to try again.
    const again = screen.getByRole('button', { name: /share my week/i });
    expect((again as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('since day one', () => {
  it('is not shown on a fresh phone', async () => {
    await openProgress();
    expect(screen.queryByText(/since you started/i)).toBeNull();
  });

  it('counts her weeks and names her biggest one, once there is a history', async () => {
    seedEntry(20, 40);
    seedEntry(0, 90);
    await openProgress();

    expect(screen.getByText(/every week since you started/i)).toBeTruthy();
    expect(screen.getByText(/you started on/i)).toBeTruthy();
    expect(screen.getByText(/biggest week so far/i)).toBeTruthy();

    const chart = screen.getByRole('img', { name: /study minutes for each week/i });
    // One bar per week, and never more than the readable limit.
    const bars = chart.querySelectorAll('.since__bar');
    expect(bars.length).toBeGreaterThan(1);
    expect(bars.length).toBeLessThanOrEqual(26);
  });
});
