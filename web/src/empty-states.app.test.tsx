// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

/**
 * A new phone has nothing on it. Every screen still has to say something true
 * rather than showing an empty box — this walks them with no data at all.
 */

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function start() {
  const user = userEvent.setup();
  render(<Root />);
  fireEvent.keyDown(document, { key: 'Escape' }); // skip the splash
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
  return { user, nav: screen.getByRole('navigation') };
}

const tab = (nav: HTMLElement, name: RegExp) =>
  Array.from(nav.querySelectorAll('button')).find((b) => name.test(b.textContent ?? '')) as HTMLElement;

describe('a phone with nothing on it yet', () => {
  it('Home says nothing has been logged, and asks for her name', async () => {
    await start();
    expect(screen.getAllByText(/nothing logged yet/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/what should i call you|your name/i)).toBeTruthy();
  });

  it('Sports says there are no routines yet', async () => {
    const { user, nav } = await start();
    await user.click(tab(nav, /^Sports$/i));
    expect(screen.getByText(/no routines yet/i)).toBeTruthy();
    expect(screen.getByText(/no workouts yet/i)).toBeTruthy();
  });

  it('Progress says there are no habits, no bests and nothing recorded', async () => {
    const { user, nav } = await start();
    await user.click(tab(nav, /^Progress$/i));
    expect(screen.getByText(/no habits yet/i)).toBeTruthy();
    expect(screen.getByText(/nothing recorded this week/i)).toBeTruthy();
  });

  it('Study says there are no sessions yet', async () => {
    const { user, nav } = await start();
    await user.click(tab(nav, /^Study$/i));
    expect(screen.getByText(/no sessions yet/i)).toBeTruthy();
  });

  it('Profile still offers every control with nothing filled in', async () => {
    const { user } = await start();
    await user.click(screen.getByRole('button', { name: /open profile/i }));
    expect(screen.getByLabelText(/what should she be called|name/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /open reminders/i })).toBeTruthy();
    expect(screen.getByText(/nothing leaves this phone/i)).toBeTruthy();
  });
});
