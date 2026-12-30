// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';
import { emptyState, saveState } from './storage';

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

function seed(entries: number, lastBackupAt?: string) {
  const base = emptyState();
  saveState({
    ...base,
    entries: Array.from({ length: entries }, (_, i) => ({
      id: `e${i}`,
      kind: 'study' as const,
      title: 'Mathematics',
      date: new Date(2026, 11, 20 + i, 9, 0).toISOString(),
      minutes: 25,
    })),
    settings: { ...base.settings, lastBackupAt },
  });
}

describe('the copy off the phone', () => {
  it('is not asked for on a phone with nothing to lose', async () => {
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/only on this phone/i)).toBeNull();
  });

  it('asks once there are enough entries to matter, and says plainly why', async () => {
    seed(4);
    render(<Root />);
    await pastSplash();

    expect(screen.getByText(/only on this phone/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /keep it safe/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /save a file instead/i })).toBeTruthy();
    expect(screen.getByText(/4 entries/i)).toBeTruthy();
  });

  it('stops asking after a copy was taken', async () => {
    seed(4, new Date().toISOString());
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/only on this phone/i)).toBeNull();
  });

  it('does not pretend a copy was made when the phone cannot make one', async () => {
    seed(4);
    render(<Root />);
    await pastSplash();

    await userEvent.setup().click(screen.getByRole('button', { name: /save a file instead/i }));

    expect(await screen.findByText(/could not make the copy/i)).toBeTruthy();
    // Nothing was recorded as backed up, so the card is still there tomorrow.
    const saved = JSON.parse(localStorage.getItem('louisefit:state') ?? '{}');
    expect(saved.settings.lastBackupAt ?? null).toBeNull();
    expect(screen.getByRole('button', { name: /save a file instead/i })).toBeTruthy();
  });
});

describe('coming back from an automatic copy', () => {
  it('tells her it happened, and when the copy was from', async () => {
    seed(2);
    localStorage.removeItem('louisefit:state'); // Safari cleared the live key

    render(<Root />);
    await pastSplash();

    expect(await screen.findByText(/came back from an automatic copy/i)).toBeTruthy();
    // And her entries are actually there, not just the message.
    expect(screen.getByText(/This week/i)).toBeTruthy();
  });

  it('says nothing at all when the live key was fine', async () => {
    seed(2);
    render(<Root />);
    await pastSplash();
    expect(screen.queryByText(/came back from an automatic copy/i)).toBeNull();
  });
});

describe('when the phone refuses to save', () => {
  it('says so on the screen instead of showing entries that will vanish', async () => {
    seed(1);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });

    render(<Root />);
    await pastSplash();

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/out of room/i);
    setItem.mockRestore();
  });
});
