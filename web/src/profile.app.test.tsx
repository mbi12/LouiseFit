// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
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

function pngFile(): File {
  const bytes = new Uint8Array(32);
  bytes.set([0x89, 0x50, 0x4e, 0x47]);
  return new File([bytes], 'me.png', { type: 'image/png' });
}

async function openProfile() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /open profile/i }));
  return user;
}

describe('her name', () => {
  it('asks for it on Home, and stops asking once it is set', async () => {
    render(<Root />);
    const user = userEvent.setup();
    expect(screen.getByRole('button', { name: /add your name/i })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /add your name/i }));
    const name = screen.getByLabelText(/display name/i);
    await user.type(name, 'Louise');
    expect(saved().settings.name).toBe('Louise');

    await user.click(screen.getByRole('button', { name: /^back$/i }));
    expect(screen.queryByRole('button', { name: /add your name/i })).toBeNull();
    // The header greeting picks it up, without a second copy on the page.
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Louise/);
  });

  it('shows how the greeting will read while she types', async () => {
    render(<Root />);
    const user = await openProfile();
    await user.type(screen.getByLabelText(/display name/i), 'Amara');
    expect(screen.getByText(/Good (morning|afternoon|evening), Amara/)).toBeTruthy();
  });
});

describe('his line', () => {
  it('replaces the day line on Home and can be switched off again', async () => {
    render(<Root />);
    const user = await openProfile();

    const box = screen.getByLabelText(/a few words for her/i);
    await user.type(box, 'You are doing better than you think.');
    expect(saved().settings).toMatchObject({
      letter: 'You are doing better than you think.',
      showLetter: true,
    });

    await user.click(screen.getByRole('button', { name: /^back$/i }));
    expect(screen.getByText('You are doing better than you think.')).toBeTruthy();

    await openProfile();
    await user.click(screen.getByRole('switch', { name: /show my message on home/i }));
    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(screen.queryByText('You are doing better than you think.')).toBeNull();
    expect(saved().settings.showLetter).toBe(false);
    // The day line comes back rather than leaving a gap.
    expect(document.querySelector('.home-hello__line')).toBeTruthy();
  });
});

describe('her photo', () => {
  it('keeps a small photo on the phone and shows it in the header corner', async () => {
    render(<Root />);
    const user = await openProfile();

    await user.upload(screen.getByLabelText(/choose a photo/i), pngFile());
    expect(await screen.findByText(/photo saved/i)).toBeTruthy();
    expect(saved().settings.avatar?.startsWith('data:image/png;base64,')).toBe(true);

    await user.click(screen.getByRole('button', { name: /^back$/i }));
    const avatar = document.querySelector('.icon-btn--avatar img');
    expect(avatar?.getAttribute('src')).toMatch(/^data:image\/png/);
    // One avatar on the screen, not two: the greeting has no circle of its own.
    expect(document.querySelector('.home-hello__avatar')).toBeNull();
    expect(document.querySelectorAll('.avatar__img').length).toBe(1);
  });

  it('takes the photo away again on request', async () => {
    render(<Root />);
    const user = await openProfile();
    await user.upload(screen.getByLabelText(/choose a photo/i), pngFile());
    await screen.findByText(/photo saved/i);

    await user.click(screen.getByRole('button', { name: /^remove$/i }));
    expect(saved().settings.avatar).toBeUndefined();
  });

  it('puts her photo in the header corner, on every screen', async () => {
    render(<Root />);
    const user = await openProfile();
    await user.upload(screen.getByLabelText(/choose a photo/i), pngFile());
    await screen.findByText(/photo saved/i);
    await user.click(screen.getByRole('button', { name: /^back$/i }));

    const corner = () => screen.getByRole('button', { name: /open profile/i });
    expect(corner().querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/png/);

    // Not just Home: the corner is the same circle on the other three screens.
    await user.click(screen.getByRole('button', { name: /^Progress$/i }));
    expect(corner().querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/png/);
  });

  it('shows her initial in the corner until there is a photo', async () => {
    render(<Root />);
    const user = userEvent.setup();
    // Nothing set yet: the plain person icon, not a letter pretending to be her.
    const corner = () => screen.getByRole('button', { name: /open profile/i });
    expect(corner().querySelector('.icon-btn__initial')).toBeNull();
    expect(corner().querySelector('img')).toBeNull();

    await user.click(screen.getByRole('button', { name: /add your name/i }));
    await user.type(screen.getByLabelText(/display name/i), 'Louise');
    // Profile swaps the corner for Back, so come home before looking at it.
    await user.click(screen.getByRole('button', { name: /^back$/i }));
    expect(corner().querySelector('.icon-btn__initial')?.textContent).toBe('L');
  });

  it('says why a file that is not an image was not used', async () => {
    render(<Root />);
    const user = userEvent.setup({ applyAccept: false });
    await user.click(screen.getByRole('button', { name: /open profile/i }));
    const notAnImage = new File(['words'], 'notes.txt', { type: 'text/plain' });
    // Bypass the picker's own filter, the way a shared file could.
    await user.upload(screen.getByLabelText(/choose a photo/i), notAnImage);

    expect(await screen.findByText(/not an image file/i)).toBeTruthy();
    expect(saved().settings.avatar).toBeUndefined();
  });
});

describe('settings still do what they say', () => {
  it('changes the daily goal and the water goal from one place', async () => {
    render(<Root />);
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: /increase focus per day/i }));
    expect(saved().settings.dailyStudyGoal).toBe(65);

    await user.click(screen.getByRole('button', { name: /decrease water a day/i }));
    expect(saved().settings.waterGoal).toBe(7);
  });
});
