// Installing the app on the phone, as far as a web page is allowed to go.
//
// Android's browsers expose `beforeinstallprompt`, so one tap really installs.
// Safari does not: iOS only installs a web app through Share → Add to Home
// Screen, and no script can press those buttons. So the honest options are
// "accept the browser's own prompt" and "show her the two steps", and this
// module decides which one applies.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** What pressing the button actually achieved. */
export type InstallOutcome =
  | 'accepted' // the browser installed it
  | 'dismissed' // she backed out of the browser's own prompt
  | 'ios' // Safari: the two steps have been put on screen instead
  | 'manual' // a browser with no prompt: the menu route is on screen
  | 'unavailable'; // not a phone, or already installed

const DISMISS_KEY = 'louisefit:installDismissed';

let deferred: BeforeInstallPromptEvent | null = null;
let listening = false;
const watchers = new Set<() => void>();

function announce() {
  for (const watcher of watchers) watcher();
}

/** True when the page is running from the home screen rather than a tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
  if (iosStandalone) return true;
  return window.matchMedia?.('(display-mode: standalone)').matches === true;
}

function userAgent(): string {
  return typeof navigator === 'undefined' ? '' : navigator.userAgent;
}

/** A phone or tablet, which is where "add to the home screen" means anything. */
export function isMobile(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent());
}

/** iPhone and iPad. iPadOS reports itself as a Mac, so touch is the tell. */
export function isIos(): boolean {
  const ua = userAgent();
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
}

/** Chrome, Edge and Samsung Internet hand out a real prompt. */
export function canPrompt(): boolean {
  return deferred !== null;
}

/**
 * Listen for the browser's install event. Safe to call repeatedly and from
 * several components: the listener is attached once.
 */
export function startWatching(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    // Stop the browser's own banner so ours is the only one on screen.
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    announce();
  });

  window.addEventListener('appinstalled', () => {
    deferred = null;
    dismissInstall();
    announce();
  });
}

/** Subscribe to changes (the prompt arriving, or an install completing). */
export function watchInstallPrompt(watcher: () => void): () => void {
  startWatching();
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
}

/** Pocketed once she says "not now", so it does not nag on every open. */
export function installDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInstall(): void {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // A browser with storage switched off simply gets asked again next time.
  }
}

/** Used by Profile, so the way back is never lost. */
export function allowInstallAgain(): void {
  try {
    localStorage.removeItem(DISMISS_KEY);
  } catch {
    // Nothing to do: the prompt was never remembered in the first place.
  }
}

/** Should the banner be on screen at all? */
export function shouldOfferInstall(): boolean {
  return isMobile() && !isStandalone() && !installDismissed();
}

/**
 * Run the best install the browser allows and say which one happened. The
 * caller is responsible for showing the iOS or manual steps when the answer is
 * 'ios' or 'manual'.
 */
export async function runInstall(): Promise<InstallOutcome> {
  if (isStandalone()) return 'unavailable';
  const prompt = deferred;
  if (prompt) {
    deferred = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') {
        dismissInstall();
        announce();
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      // Some browsers reject prompt() if it was not triggered by a tap.
      return isIos() ? 'ios' : 'manual';
    }
  }
  if (isIos()) return 'ios';
  return isMobile() ? 'manual' : 'unavailable';
}
