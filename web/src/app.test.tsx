// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';
import { dayKey } from './date';

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  // Already set up: the welcome questions are exercised in onboarding.app.test.
  localStorage.setItem('louisefit:onboarded', '1');
  vi.stubGlobal('scrollTo', () => {});
  // jsdom has no Notification API; Profile guards for that, but be explicit.
  vi.stubGlobal('Notification', undefined);
  // jsdom has no 2D context; the logo would otherwise log a "not implemented"
  // warning for every render.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

async function openTab(name: RegExp) {
  const user = userEvent.setup();
  const nav = screen.getByRole('navigation', { name: /main sections/i });
  await user.click(within(nav).getByRole('button', { name }));
  return user;
}

describe('LouiseFit app', () => {
  it('renders Home with empty states', () => {
    render(<Root />);
    // Home's header is a greeting, not the word "Home" — that is the iOS-style choice.
    expect(screen.getByRole('heading', { level: 1, name: /Good (morning|afternoon|evening)/ })).toBeTruthy();
    // The app says its own name in the header, not just in the manifest. The
    // wordmark splits into two spans ("Louise" + "Fit"), so match the header's
    // text content rather than a single element's.
    const banner = screen.getByRole('banner');
    expect(banner.textContent).toContain('LouiseFit');
    expect(screen.getByText('Nothing logged yet')).toBeTruthy();
  });

  it('lets a tap skip the loading screen', async () => {
    render(<Root />);
    const user = userEvent.setup();
    const splash = screen.getByTestId('splash');
    await user.click(splash);
    expect(screen.queryByTestId('splash')).toBeNull();
  });

  it('reaches Profile from the header corner and returns to the same tab', async () => {
    render(<Root />);
    const user = userEvent.setup();
    const nav = screen.getByRole('navigation', { name: /main sections/i });

    // Four sections in the bar; Profile is not one of them.
    expect(within(nav).getAllByRole('button')).toHaveLength(4);
    // The springy bubble that rides behind them.
    expect(nav.querySelector('.tabbar__bubble')).toBeTruthy();
    expect(within(nav).queryByRole('button', { name: /^profile$/i })).toBeNull();

    await user.click(within(nav).getByRole('button', { name: /^study$/i }));

    // The mark stays put when she changes screens.
    expect(screen.getByRole('banner').textContent).toContain('LouiseFit');

    const banner = screen.getByRole('banner');
    await user.click(within(banner).getByRole('button', { name: /open profile/i }));
    expect(screen.getByRole('heading', { level: 1, name: /^profile$/i })).toBeTruthy();

    // Study stays lit underneath, and Back comes back to it.
    expect(
      within(nav).getByRole('button', { name: /^study$/i }).getAttribute('aria-current'),
    ).toBe('page');

    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: /^back$/i }),
    );
    expect(screen.getByRole('heading', { level: 1, name: /^study$/i })).toBeTruthy();
  });

  it('shows the logo on load, then gets out of the way', async () => {
    render(<Root />);
    expect(screen.getByTestId('splash')).toBeTruthy();
    // SPLASH_HOLD_MS (10s) plus the fade.
    await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull(), {
      timeout: 14_000,
    });
  }, 20_000);

  it('counts up honestly and reads out one line while the logo runs', async () => {
    render(<Root />);
    const splash = screen.getByTestId('splash');
    expect(within(splash).getByText('0%')).toBeTruthy();
    expect(within(splash).getByText(/every minute you log is a minute you kept/i)).toBeTruthy();

    // The number comes from the same clock as the bar, so it moves on its own.
    await waitFor(() => expect(within(splash).queryByText('0%')).toBeNull(), {
      timeout: 3_000,
    });
    // And the line changes rather than sitting there for ten seconds.
    await waitFor(
      () => expect(within(splash).getByText(/small steps, kept daily/i)).toBeTruthy(),
      { timeout: 4_000 },
    );
  }, 10_000);

  it('takes the full ten seconds on every open, not just the first', async () => {
    // A marker left by an older build must not shorten today's load.
    localStorage.setItem('louisefit:splashOn', dayKey());
    render(<Root />);
    expect(screen.getByTestId('splash')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 2_500));
    // Still there: the loading screen is ten seconds on every open.
    expect(screen.getByTestId('splash')).toBeTruthy();
  }, 10_000);

  it('closes at once when she taps it, rather than making her wait', async () => {
    render(<Root />);
    fireEvent.click(screen.getByTestId('splash'));
    await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
    // The app underneath is live, not a second loading state.
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });

  it('logs a study session and shows it on Home', async () => {
    render(<Root />);
    const user = await openTab(/study/i);

    await user.click(screen.getByRole('button', { name: /save study session/i }));
    await waitFor(() => expect(screen.getByText(/Logged 30 min of Mathematics/)).toBeTruthy());

    // Appears in Study history
    expect(screen.getAllByText('Mathematics').length).toBeGreaterThan(0);

    // And on Home
    await user.click(
      within(screen.getByRole('navigation', { name: /main sections/i })).getByRole('button', {
        name: /home/i,
      }),
    );
    expect(screen.getByText(/30 min today/)).toBeTruthy();
  });

  it('lets her log a session for a day she picks', async () => {
    render(<Root />);
    const user = await openTab(/study/i);

    const when = screen.getByLabelText(/^when$/i) as HTMLInputElement;
    expect(when.value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    await user.clear(when);
    await user.type(when, '2026-11-04T09:30');
    await user.click(screen.getByRole('button', { name: /save study session/i }));

    await waitFor(() => expect(screen.getByText(/Logged 30 min of Mathematics/)).toBeTruthy());
    // Stored on the day she chose, not on today.
    const saved = JSON.parse(localStorage.getItem('louisefit:state') as string);
    const stored = new Date(saved.entries[0].date);
    expect(stored.getFullYear()).toBe(2026);
    expect(stored.getMonth()).toBe(10);
    expect(stored.getDate()).toBe(4);
    expect(stored.getHours()).toBe(9);
  });

  it('saves a subject of her own and offers it again', async () => {
    render(<Root />);
    const user = await openTab(/study/i);

    await user.selectOptions(screen.getByLabelText(/^subject$/i, { selector: 'select' }), 'Other');
    await user.type(screen.getByLabelText(/name it/i), 'Biology');
    await user.click(screen.getByRole('button', { name: /save study session/i }));

    await waitFor(() => expect(screen.getByText(/Logged 30 min of Biology/)).toBeTruthy());
    // Persisted as a chip she can tap next time.
    expect(
      within(screen.getByRole('group', { name: /^subject$/i })).getByRole('button', {
        name: /biology/i,
      }),
    ).toBeTruthy();
  });

  it('puts a deleted entry back on undo', async () => {
    render(<Root />);
    const user = await openTab(/study/i);
    await user.click(screen.getByRole('button', { name: /save study session/i }));
    await waitFor(() => expect(screen.getByText(/Logged 30 min/)).toBeTruthy());

    await user.click(screen.getByRole('button', { name: /edit mathematics study session/i }));
    await user.click(screen.getByRole('button', { name: /delete this entry/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));

    await waitFor(() => expect(screen.getByRole('button', { name: /undo/i })).toBeTruthy());
    await user.click(screen.getByRole('button', { name: /undo/i }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /edit mathematics study session/i }),
      ).toBeTruthy(),
    );
  });

  it('runs a live workout, ticks a set off and saves it', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);

    await user.click(screen.getByRole('button', { name: /start a live session/i }));
    expect(screen.getByText(/training now/i)).toBeTruthy();
    // The line it talks to her with is on screen and announced politely.
    expect(screen.getByText(/^Set 1 of|set 1 of/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /^set 1$/i }));
    await user.click(screen.getByRole('button', { name: /^finish$/i }));

    // Finishing now opens the session summary rather than a passing toast.
    await waitFor(() => expect(screen.getByRole('dialog', { name: /session saved/i })).toBeTruthy());
    expect(screen.getByText(/1 set/i)).toBeTruthy();
    // Written to the log, as one set.
    const saved = JSON.parse(localStorage.getItem('louisefit:state') as string);
    expect(saved.entries[0].kind).toBe('workout');
    expect(saved.entries[0].sets).toBe(1);
    expect(saved.workout.startedAt).toBeNull();
  });

  it('logs a workout', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);
    await user.click(screen.getByRole('button', { name: /save workout/i }));
    await waitFor(() => expect(screen.getByText(/Saved Strength training/)).toBeTruthy());
    expect(screen.getAllByText('Strength training').length).toBeGreaterThan(1);
  });

  it('switches cardio workouts to duration fields', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);
    await user.click(screen.getByRole('button', { name: 'Running' }));
    expect(screen.getByLabelText(/^duration$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^distance in km/i)).toBeTruthy();
    expect(screen.queryByLabelText(/^sets \/ rounds$/i)).toBeNull();
  });

  it('runs the focus timer and saves the session', async () => {
    // Drive the clock instead of faking timers: the component derives elapsed time
    // from Date.now(), so this exercises the real code path with real intervals.
    let clock = new Date('2026-03-04T10:00:00').getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => clock);

    const user = userEvent.setup();
    render(<Root />);

    const nav = screen.getByRole('navigation', { name: /main sections/i });
    await user.click(within(nav).getByRole('button', { name: /study/i }));

    await user.click(screen.getByRole('button', { name: /start focus session/i }));
    expect(screen.getByText('00:00')).toBeTruthy();

    clock += 65_000;
    await new Promise((resolve) => setTimeout(resolve, 1_100));
    expect(screen.getByText('01:05')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /^finish$/i }));
    await waitFor(() => expect(screen.getByText(/Saved 1 min of Mathematics/)).toBeTruthy());

    // Timer reset to zero, and the session landed in history
    expect(screen.getByText('00:00')).toBeTruthy();
    expect(screen.getAllByText('1 min focus').length).toBeGreaterThan(0);
  }, 15_000);

  it('persists entries to localStorage', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);
    await user.click(screen.getByRole('button', { name: /save workout/i }));
    await waitFor(() => {
      const raw = localStorage.getItem('louisefit:state');
      expect(raw).toBeTruthy();
      expect(raw as string).toContain('Strength training');
    });
  });

  it('edits and deletes an entry', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);
    await user.click(screen.getByRole('button', { name: /save workout/i }));
    await waitFor(() => expect(screen.getByText(/Saved Strength training/)).toBeTruthy());

    // Open the entry editor from the history list
    const historyButtons = screen
      .getAllByRole('button')
      .filter((b) => (b.getAttribute('aria-label') ?? '').startsWith('Edit '));
    await user.click(historyButtons[0]);
    expect(screen.getByRole('dialog', { name: /edit entry/i })).toBeTruthy();

    const reps = screen.getByLabelText(/^reps$/i);
    await user.clear(reps);
    await user.type(reps, '20');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    // The overload hint also mentions her last numbers, so assert on the row.
    await waitFor(() => {
      const row = screen
        .getAllByRole('button')
        .find((b) => (b.getAttribute('aria-label') ?? '') === 'Edit Strength training workout');
      expect(row?.textContent ?? '').toContain('3 × 20');
    });

    // Now delete it
    const again = screen
      .getAllByRole('button')
      .filter((b) => (b.getAttribute('aria-label') ?? '').startsWith('Edit '));
    await user.click(again[0]);
    await user.click(screen.getByRole('button', { name: /delete this entry/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));

    await waitFor(() => expect(screen.getByText('No workouts yet')).toBeTruthy());
  });

  it('opens Progress on real content instead of a wall of empty cards', async () => {
    render(<Root />);
    await openTab(/progress/i);
    // First run: the week, honest zeros and a way in — not six "nothing yet" cards.
    expect(screen.getByText(/starting point/i)).toBeTruthy();
    expect(screen.getAllByText('This week').length).toBeGreaterThan(0);
    expect(screen.getByText('Workouts')).toBeTruthy();
    expect(screen.queryByText('Nothing recorded this week')).toBeNull();
  });

  it('builds a routine and starts it in one tap', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);

    await user.click(screen.getByRole('button', { name: /build a routine/i }));
    const dialog = screen.getByRole('dialog', { name: /new routine/i });
    expect(dialog).toBeTruthy();

    await user.type(screen.getByLabelText(/what is it called/i), 'Glutes & Legs');
    await user.click(screen.getByRole('button', { name: 'Hip thrust' }));
    await user.click(screen.getByRole('button', { name: /save routine/i }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Edit routine Glutes & Legs/i })).toBeTruthy(),
    );

    // One tap starts it, and the session knows how many sets it is going for.
    const start = screen
      .getAllByRole('button')
      .find((b) => b.textContent?.includes('Glutes & Legs') && b.closest('.chip-row'));
    await user.click(start as HTMLElement);

    await waitFor(() => expect(screen.getByText(/training now/i)).toBeTruthy());
    expect(screen.getAllByLabelText(/^Set \d/)).toHaveLength(3);
  });

  it('greets her by name and keeps that name across screens', async () => {
    render(<Root />);
    const { user } = { user: userEvent.setup() };
    await user.click(screen.getByRole('button', { name: /open profile/i }));
    await user.type(screen.getByLabelText(/display name/i), 'Amara');
    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(screen.getByRole('heading', { level: 1, name: /Amara/ })).toBeTruthy();
    // The initial stands in for a photo until she adds one.
    expect(screen.getAllByText('A').length).toBeGreaterThan(0);
  });

  it('hides a dashboard card she turns off, and leaves the rest alone', async () => {
    render(<Root />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /open profile/i }));
    await user.click(screen.getByRole('switch', { name: 'Recent activity' }));
    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(screen.queryByText('Recent activity')).toBeNull();
    // The focus card is not optional.
    expect(screen.getByText(/today’s focus|today's focus/i)).toBeTruthy();
  });

  it('quick-adds a session from Home and shows it straight away', async () => {
    render(<Root />);
    const user = await openTab(/home/i);
    await user.click(screen.getByRole('button', { name: /quick add/i }));

    const dialog = screen.getByRole('dialog', { name: /quick add/i });
    expect(dialog).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/^subject$/i), 'English');
    await user.click(screen.getByRole('button', { name: /add it/i }));

    await waitFor(() => expect(screen.getByText(/Added English/)).toBeTruthy());
    await waitFor(() => expect(screen.getAllByText('English').length).toBeGreaterThan(0));
  });

  it('searches the exercise library and keeps a favourite', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);
    await user.click(screen.getByRole('button', { name: /exercise library/i }));

    expect(screen.getByRole('dialog', { name: /exercise library/i })).toBeTruthy();
    await user.type(screen.getByLabelText(/^search$/i), 'hip');
    expect(screen.getByText('Hip thrust')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /add Hip thrust to favourites/i }));
    await waitFor(() => {
      const raw = JSON.parse(localStorage.getItem('louisefit:state') as string);
      expect(raw.settings.favouriteExercises).toContain('Hip thrust');
    });
  });

  it('walks through a routine movement by movement and records each one', async () => {
    render(<Root />);
    const user = await openTab(/sports/i);

    await user.click(screen.getByRole('button', { name: /build a routine/i }));
    await user.type(screen.getByLabelText(/what is it called/i), 'Leg day');
    await user.click(screen.getByRole('button', { name: 'Hip thrust' }));
    await user.click(screen.getByRole('button', { name: 'Squat' }));
    await user.click(screen.getByRole('button', { name: /save routine/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Edit routine Leg day/i })).toBeTruthy(),
    );

    const start = screen
      .getAllByRole('button')
      .find((b) => b.textContent?.includes('Leg day') && b.closest('.chip-row'));
    await user.click(start as HTMLElement);

    // The first movement, and its own set count.
    await waitFor(() => expect(screen.getByText(/Hip thrust · set 1 of 3/i)).toBeTruthy());
    await user.click(screen.getByRole('button', { name: /^set 1$/i }));
    await user.click(screen.getByRole('button', { name: /^set 2$/i }));
    await user.click(screen.getByRole('button', { name: /^set 3$/i }));

    // Ticking the last set moves her on to the next movement by itself.
    await waitFor(() => expect(screen.getByText(/Squat · set 1 of 3/i)).toBeTruthy());

    await user.click(screen.getByRole('button', { name: /^finish$/i }));
    await waitFor(() => expect(screen.getByRole('dialog', { name: /session saved/i })).toBeTruthy());

    const saved = JSON.parse(localStorage.getItem('louisefit:state') as string);
    expect(saved.entries[0].moves).toEqual([
      { name: 'Hip thrust', sets: 3, reps: 12 },
    ]);
    expect(saved.entries[0].sets).toBe(3);
  });
});
