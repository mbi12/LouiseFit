// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';
import { NOTES } from './notes';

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

const saved = () => JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');

function seedOneSession() {
  const now = new Date();
  localStorage.setItem(
    'louisefit:state',
    JSON.stringify({
      version: 12,
      entries: [
        {
          id: 'e1',
          kind: 'study',
          title: 'Mathematics',
          date: now.toISOString(),
          minutes: 30,
        },
      ],
      settings: {},
    }),
  );
}

/** The loading screen comes first; Escape is the shortest way past it. */
async function pastSplash() {
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByTestId('splash')).toBeNull());
}

describe('a note from him on Home', () => {
  it('says nothing before she has done anything', async () => {
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/a note for you/i)).toBeNull();
  });

  it('appears once she has started, in his exact words, and stays read', async () => {
    seedOneSession();
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    const text = await screen.findByText(NOTES['first-session']);
    expect(text).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /^read$/i }));

    expect(screen.queryByText(NOTES['first-session'])).toBeNull();
    expect(saved().settings.seenNotes).toContain('first-session');

    // And it does not come back on a fresh open.
    cleanup();
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(NOTES['first-session'])).toBeNull();
  });

  it('keeps the words she has already had, so she can read them again', async () => {
    seedOneSession();
    render(<Root />);
    await pastSplash();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /^read$/i }));
    await user.click(screen.getByRole('button', { name: /open profile/i }));

    const heading = screen.getByRole('heading', { name: /notes for you/i });
    expect(heading).toBeTruthy();
    expect(screen.getByText(NOTES['first-session'])).toBeTruthy();
  });
});
