// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

/**
 * The questions that come after the loading screen, on a phone that has not been
 * set up. `localStorage.clear()` in beforeEach is the whole setup: no onboarding
 * flag, so the fresh-install path is the one being exercised.
 */

beforeEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('Notification', undefined);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

const saved = () => JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');

/** The loading screen comes first; Escape is the shortest way past it. */
async function pastSplash() {
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
}

describe('the welcome questions', () => {
  it('come straight after the loading screen on a fresh phone', async () => {
    render(<Root />);
    // Behind the loading screen first: the app is not asked anything yet.
    expect(screen.getByTestId('splash')).toBeTruthy();
    await pastSplash();

    const dialog = screen.getByRole('dialog', { name: /welcome to louisefit/i });
    expect(dialog).toBeTruthy();
    expect(screen.getByRole('heading', { name: /first, you/i })).toBeTruthy();
    expect(screen.getByLabelText(/^name$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^age$/i)).toBeTruthy();
    expect(screen.getByText('1 of 3')).toBeTruthy();
  });

  it('keep what she answers, and land her on Home with her name', async () => {
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/^name$/i), 'Louise');
    await user.type(screen.getByLabelText(/^age$/i), '17');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Step two: the two daily targets, prefilled with the app's defaults.
    expect(screen.getByText('2 of 3')).toBeTruthy();
    const study = screen.getByLabelText(/study goal/i);
    expect((study as HTMLInputElement).value).toBe('60');
    await user.clear(study);
    await user.type(study, '90');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Step three: the week.
    expect(screen.getByText('3 of 3')).toBeTruthy();
    const workouts = screen.getByLabelText(/workouts a week/i);
    await user.clear(workouts);
    await user.type(workouts, '4');
    await user.click(screen.getByRole('button', { name: /^start$/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(saved().settings.name).toBe('Louise');
    expect(saved().settings.age).toBe(17);
    expect(saved().settings.dailyStudyGoal).toBe(90);
    expect(saved().settings.weeklyWorkouts).toBe(4);
    expect(localStorage.getItem('louisefit:onboarded')).toBe('1');
    // The greeting picks the name up, so she can see it worked.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Louise/);
  });

  it('never chase her again once she has answered', async () => {
    const first = render(<Root />);
    await pastSplash();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /^skip$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    first.unmount();

    // Same phone, next open: straight into the app.
    render(<Root />);
    await pastSplash();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('let her skip, and start her with the app unchanged', async () => {
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/^name$/i), 'Amara');
    await user.click(screen.getByRole('button', { name: /^skip$/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Skipping still keeps what she typed; it does not throw it away.
    expect(saved().settings.name).toBe('Amara');
    expect(localStorage.getItem('louisefit:onboarded')).toBe('1');
  });

  it('say why an age that is not a real age was not kept', async () => {
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/^age$/i), '300');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/between 10 and 120/i);
    // Still on the first step, nothing saved yet.
    expect(screen.getByText('1 of 3')).toBeTruthy();
  });

  it('shows the age again on Profile, where it can be changed', async () => {
    localStorage.setItem('louisefit:onboarded', '1');
    localStorage.setItem(
      'louisefit:state',
      JSON.stringify({ version: 12, settings: { name: 'Louise', age: 17 } }),
    );
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /open profile/i }));
    const age = screen.getByLabelText(/^age$/i);
    expect((age as HTMLInputElement).value).toBe('17');
    await user.clear(age);
    await user.type(age, '18');
    expect(saved().settings.age).toBe(18);
  });
});
