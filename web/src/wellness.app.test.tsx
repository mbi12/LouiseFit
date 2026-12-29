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

async function openTab(name: RegExp) {
  const user = userEvent.setup();
  const nav = screen.getByRole('navigation', { name: /main sections/i });
  await user.click(within(nav).getByRole('button', { name }));
  return user;
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

describe('daily check-in', () => {
  it('saves a mood and a night of sleep for today, and reads it back', async () => {
    render(<Root />);
    const user = await openTab(/progress/i);

    await user.click(screen.getByRole('button', { name: /^check in$/i }));
    await user.click(screen.getByRole('button', { name: 'Good' }));
    await user.click(screen.getByRole('button', { name: 'Up for it' }));
    // Sleep is off by default in the form; turn it on and record a night.
    await user.click(screen.getByRole('button', { name: /last night/i }));
    await user.click(screen.getByRole('button', { name: /increase hours slept/i }));
    await user.click(screen.getByRole('button', { name: /^save$/i }));

    const checkins = saved().checkins;
    expect(checkins).toHaveLength(1);
    expect(checkins[0]).toMatchObject({
      date: todayKey(),
      mood: 4,
      energy: 4,
      sleepHours: 8.5,
    });

    // The card now summarises the day instead of asking again.
    expect(screen.getByRole('button', { name: /update today/i })).toBeTruthy();
    expect(screen.getByText(/mood: good/i)).toBeTruthy();
  });

  it('keeps the check-in on the day it was written', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 9,
        entries: [],
        checkins: [{ date: todayKey(), mood: 2, createdAt: new Date().toISOString() }],
      }),
    );
    render(<Root />);
    await openTab(/progress/i);
    expect(screen.getByText(/mood: low/i)).toBeTruthy();
    expect(screen.getByText(/1 of the last 14 days/i)).toBeTruthy();
  });
});

describe('water', () => {
  it('adds a glass from Home and takes it back', async () => {
    render(<Root />);
    const user = userEvent.setup();
    expect(screen.getByText(/0 of 8 glasses/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'A glass' }));
    await user.click(screen.getByRole('button', { name: 'A glass' }));
    expect(screen.getByText(/2 of 8 glasses/i)).toBeTruthy();
    expect(saved().checkins[0].water).toBe(2);

    await user.click(screen.getByRole('button', { name: /remove a glass/i }));
    expect(saved().checkins[0].water).toBe(1);
  });

  it('never counts a negative glass, and says so before you tap', async () => {
    render(<Root />);
    const user = userEvent.setup();
    const minus = screen.getByRole('button', { name: /remove a glass/i }) as HTMLButtonElement;

    // Nothing to remove yet, so the control is honestly unavailable rather than
    // looking pressable and doing nothing.
    expect(minus.disabled).toBe(true);
    expect(saved().checkins ?? []).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'A glass' }));
    expect(minus.disabled).toBe(false);
    await user.click(minus);
    expect(minus.disabled).toBe(true);
    expect(screen.getByText(/0 of 8 glasses/i)).toBeTruthy();
  });
});

describe('habits', () => {
  it('adds a habit, ticks it today and shows it on Home', async () => {
    render(<Root />);
    const user = await openTab(/progress/i);

    await user.click(screen.getByRole('button', { name: /add a habit/i }));
    await user.type(screen.getByLabelText(/what is it/i), 'Stretch for ten minutes');
    await user.click(screen.getByRole('button', { name: /^add it$/i }));

    expect(await screen.findByText('Stretch for ten minutes')).toBeTruthy();
    expect(saved().habits[0]).toMatchObject({ name: 'Stretch for ten minutes', perWeek: 5 });

    await user.click(
      screen.getByRole('button', { name: /tick stretch for ten minutes today/i }),
    );
    expect(saved().habits[0].ticks).toEqual([todayKey()]);
    expect(screen.getByText(/1 of 5 this week/i)).toBeTruthy();

    // Home shows only what is still open — ticking it clears the card.
    await openTab(/home/i);
    expect(screen.queryByRole('button', { name: /tick stretch for ten minutes today/i })).toBeNull();
  });

  it('shows the open habits on Home and ticks them from there', async () => {
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({
        version: 9,
        entries: [],
        habits: [
          {
            id: 'h1',
            name: 'Stretch',
            perWeek: 5,
            ticks: [],
            createdAt: new Date().toISOString(),
          },
        ],
      }),
    );
    render(<Root />);
    const user = userEvent.setup();

    expect(screen.getByText('Stretch')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /tick stretch today/i }));
    expect(saved().habits[0].ticks).toEqual([todayKey()]);
    expect(screen.getByText('All done for today')).toBeTruthy();
  });

  it('refuses a habit with no name', async () => {
    render(<Root />);
    const user = await openTab(/progress/i);
    await user.click(screen.getByRole('button', { name: /add a habit/i }));
    await user.click(screen.getByRole('button', { name: /^add it$/i }));
    expect(screen.getByText(/give it a name first/i)).toBeTruthy();
    expect(saved().habits ?? []).toHaveLength(0);
  });
});

describe('cycle', () => {
  it('stays off until she turns it on and enters a date', async () => {
    render(<Root />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /open profile/i }));
    expect(screen.getByText(/off by default/i)).toBeTruthy();

    await user.click(screen.getByRole('switch', { name: /keep track of my cycle/i }));
    const date = screen.getByLabelText(/first day of your last period/i);
    await user.clear(date);
    await user.type(date, todayKey());
    expect(saved().settings.cycle).toMatchObject({ enabled: true, lastStart: todayKey() });

    await user.click(screen.getByRole('button', { name: /^back$/i }));
    await user.click(screen.getByRole('button', { name: /^progress$/i }));
    expect(screen.getByText(/day 1 of your cycle/i)).toBeTruthy();
  });
});
