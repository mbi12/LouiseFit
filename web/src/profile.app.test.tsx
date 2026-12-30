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

describe('the note on Home', () => {
  it('is his words, written into the app, with no field anywhere to change them', async () => {
    render(<Root />);

    // On Home, exactly as he wrote it: four lines, emoji included.
    const line = document.querySelector('.home-hello__line--letter');
    expect(line?.textContent).toContain('Hey Louise');
    expect(line?.textContent).toContain('I love you so much 🥺🫰😌');
    expect(line?.textContent).toContain('Nd I hope u will love this app I made for you');
    expect(line?.textContent).toContain('🥺🥺🥺');

    // And nothing in Profile can touch it: no box, no switch, no delete.
    await openProfile();
    expect(screen.queryByLabelText(/a few words for her/i)).toBeNull();
    expect(screen.queryByRole('switch', { name: /show my message/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /delete the message/i })).toBeNull();
    expect(screen.queryByRole('heading', { name: /from you/i })).toBeNull();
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

describe('night mode', () => {
  it('turns the palette over, remembers it, and comes back in the same clothes', async () => {
    render(<Root />);
    const user = await openProfile();

    const toggle = screen.getByRole('switch', { name: /night mode/i });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(document.documentElement.dataset.theme).toBe('light');

    await user.click(toggle);

    expect(saved().settings.night).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');

    // Closing and reopening the app: still night, because it was saved.
    cleanup();
    render(<Root />);
    expect(document.documentElement.dataset.theme).toBe('dark');
    const again = await openProfile();
    await again.click(screen.getByRole('switch', { name: /night mode/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(saved().settings.night).toBe(false);
  });
});
