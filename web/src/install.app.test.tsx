// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './App';

/**
 * The card on the way in, as she would meet it: one Download button, one way to
 * say not now, and on an iPhone the three taps Safari insists on.
 */

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15';
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36';

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true });
}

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
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
  setUserAgent(PHONE);
});

const offer = () => screen.queryByLabelText(/install louisefit/i);

describe('the install card', () => {
  it('is there when the app opens on her phone', () => {
    render(<Root />);
    expect(offer()).toBeTruthy();
    expect(screen.getByRole('button', { name: /^download$/i })).toBeTruthy();
  });

  it('is not there on a laptop, where installing means nothing', () => {
    setUserAgent(DESKTOP);
    render(<Root />);
    expect(offer()).toBeNull();
  });

  it('goes away for good when she says not now', async () => {
    render(<Root />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /not now/i }));

    expect(offer()).toBeNull();
    expect(localStorage.getItem('louisefit:installDismissed')).toBe('1');
  });

  it('opens the iPhone steps instead of pretending it can install itself', async () => {
    render(<Root />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /^download$/i }));

    expect(await screen.findByRole('heading', { name: /add louisefit to your iphone/i })).toBeTruthy();
    expect(screen.getByText(/share/i)).toBeTruthy();
    expect(screen.getByText(/add to home screen/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('heading', { name: /add louisefit to your iphone/i })).toBeNull();
    // Closing the guide is not "not now": the card stays available.
    expect(offer()).toBeTruthy();
  });
});
