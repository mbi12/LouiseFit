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
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  );
});

async function pastSplash() {
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
}

function seed(daysAgo: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(9, 0, 0, 0);
  localStorage.setItem(
    'louisefit:state',
    JSON.stringify({
      version: 12,
      entries: [
        { id: 'e1', kind: 'study', title: 'Mathematics', date: date.toISOString(), minutes: 30 },
      ],
      settings: {},
    }),
  );
}

describe('coming back after a few quiet days', () => {
  it('says nothing at all on a fresh phone', async () => {
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/nothing is broken/i)).toBeNull();
  });

  it('says nothing when she logged yesterday', async () => {
    seed(1);
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/nothing is broken/i)).toBeNull();
  });

  it('greets her kindly on the fourth day, and the button really starts a session', async () => {
    seed(4);
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    expect(screen.getByText(/nothing is broken/i)).toBeTruthy();
    expect(screen.getByText(/4 days quiet/i)).toBeTruthy();
    expect(screen.getByText(/4 quiet days/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /start ten minutes/i }));

    // It lands on Study, with the timer ready — a real control, not a label.
    expect(await screen.findByText(/of 25 min/i)).toBeTruthy();
  });

  it('goes away once today is logged', async () => {
    seed(0);
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/nothing is broken/i)).toBeNull();
  });
});
