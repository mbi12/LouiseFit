// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What a web page is allowed to do about installing itself.
 *
 * Android browsers hand out a prompt and `runInstall` uses it. Safari does not,
 * and the honest alternative is to say "here are the two steps" — these tests
 * pin down which answer comes back on which device, because getting it wrong
 * means a button that does nothing on her phone.
 */

type Install = typeof import('./install');

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile';

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true });
}

function setMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: matches && query.includes('standalone'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
}

/** A module instance with no listeners and no remembered prompt. */
async function fresh(): Promise<Install> {
  vi.resetModules();
  return import('./install');
}

interface PromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function fireInstallPrompt(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as PromptEvent;
  event.prompt = vi.fn(async () => {});
  Object.defineProperty(event, 'userChoice', {
    value: Promise.resolve({ outcome }),
  });
  window.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  localStorage.clear();
  setUserAgent(PHONE);
  setMatchMedia(false);
});

describe('where it is offered', () => {
  it('offers on a phone, and not once the app is already on the home screen', async () => {
    const install = await fresh();
    expect(install.shouldOfferInstall()).toBe(true);

    setMatchMedia(true); // display-mode: standalone
    expect(install.isStandalone()).toBe(true);
    expect(install.shouldOfferInstall()).toBe(false);
  });

  it('knows an iPhone from a desktop, and an iPad from a Mac', async () => {
    const install = await fresh();
    expect(install.isIos()).toBe(true);
    expect(install.isMobile()).toBe(true);

    setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15');
    expect(install.isIos()).toBe(false);
    expect(install.isMobile()).toBe(false);
    expect(install.shouldOfferInstall()).toBe(false);

    // iPadOS reports a Mac, and only the touch count gives it away.
    Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 5, configurable: true });
    expect(install.isIos()).toBe(true);
  });
});

describe('"not now"', () => {
  it('stays quiet afterwards, and the answer survives a reload', async () => {
    const install = await fresh();
    install.dismissInstall();
    expect(localStorage.getItem('louisefit:installDismissed')).toBe('1');
    expect(install.shouldOfferInstall()).toBe(false);

    // A fresh module, as after a reload: still quiet.
    vi.resetModules();
    const reloaded = await import('./install');
    expect(reloaded.installDismissed()).toBe(true);
    expect(reloaded.shouldOfferInstall()).toBe(false);

    reloaded.allowInstallAgain();
    expect(reloaded.shouldOfferInstall()).toBe(true);
  });
});

describe('pressing download', () => {
  it('uses the browser prompt when there is one, and remembers that it worked', async () => {
    const install = await fresh();
    install.startWatching();
    expect(install.canPrompt()).toBe(false);

    const event = fireInstallPrompt('accepted');
    expect(install.canPrompt()).toBe(true);
    // The browser's own banner is suppressed: ours is the only one on screen.
    expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();

    await expect(install.runInstall()).resolves.toBe('accepted');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(install.installDismissed()).toBe(true);
    // The prompt is single-use.
    expect(install.canPrompt()).toBe(false);
  });

  it('leaves the offer up when she backs out of the browser prompt', async () => {
    const install = await fresh();
    install.startWatching();
    fireInstallPrompt('dismissed');

    await expect(install.runInstall()).resolves.toBe('dismissed');
    expect(install.shouldOfferInstall()).toBe(true);
  });

  it('answers "ios" on an iPhone, because Safari installs through Share', async () => {
    const install = await fresh();
    setUserAgent(PHONE);
    await expect(install.runInstall()).resolves.toBe('ios');
  });

  it('answers "manual" on an Android browser with no prompt of its own', async () => {
    const install = await fresh();
    setUserAgent(ANDROID);
    await expect(install.runInstall()).resolves.toBe('manual');
  });

  it('answers "unavailable" on a desktop', async () => {
    const install = await fresh();
    setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36');
    await expect(install.runInstall()).resolves.toBe('unavailable');
  });
});

describe('when the app is installed', () => {
  it('stops asking, and says so through the watcher', async () => {
    const install = await fresh();
    const seen = vi.fn();
    const stop = install.watchInstallPrompt(seen);

    window.dispatchEvent(new Event('appinstalled'));
    expect(seen).toHaveBeenCalled();
    expect(install.installDismissed()).toBe(true);

    stop();
    seen.mockClear();
    window.dispatchEvent(new Event('appinstalled'));
    expect(seen).not.toHaveBeenCalled();
  });
});
