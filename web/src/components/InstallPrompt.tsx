import { useCallback, useEffect, useState } from 'react';
import { Icon } from './Icon';
import { Sheet } from './ui';
import { dismissInstall, runInstall, shouldOfferInstall, watchInstallPrompt } from '../install';

/** Safari's share glyph, in the same 24-unit grid as every other icon here. */
function ShareGlyph() {
  return (
    <svg
      className="install__glyph"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3.4v11.2M8 6.9 12 3l4 3.9" />
      <path d="M7.4 11.2H5.6v9.4h12.8v-9.4h-1.8" />
    </svg>
  );
}

/**
 * "Download" on the way in. On Android the browser's own prompt is a real
 * install. On an iPhone no page can install itself, so the tap puts the two
 * steps on screen instead of pretending otherwise.
 */
export function InstallPrompt() {
  const [offered, setOffered] = useState(() => shouldOfferInstall());
  const [guide, setGuide] = useState<'ios' | 'manual' | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    // Re-read on every change: the browser's prompt arriving, or an install
    // finishing on another tab, both move the answer.
    const unsubscribe = watchInstallPrompt(() => setOffered(shouldOfferInstall()));
    setOffered(shouldOfferInstall());
    return unsubscribe;
  }, []);

  // While the card is up, the page keeps clear of it: nothing is ever hidden
  // behind the one thing she has not asked for.
  useEffect(() => {
    const root = document.documentElement;
    if (offered) root.style.setProperty('--install-inset', '82px');
    else root.style.removeProperty('--install-inset');
    return () => {
      root.style.removeProperty('--install-inset');
    };
  }, [offered]);

  const onDownload = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const outcome = await runInstall();
      if (outcome === 'accepted') {
        setDone(true);
        setOffered(false);
      } else if (outcome === 'ios') {
        setGuide('ios');
      } else if (outcome === 'manual') {
        setGuide('manual');
      }
    } finally {
      setBusy(false);
    }
  }, [busy]);

  const onLater = useCallback(() => {
    dismissInstall();
    setOffered(false);
  }, []);

  return (
    <>
      {offered && (
        <aside className="install" aria-label="Install LouiseFit">
          <span className="install__badge" aria-hidden="true">
            <Icon name="download" size={20} strokeWidth={2} />
          </span>
          <span className="install__copy">
            <span className="install__title">LouiseFit, on your phone</span>
            <span className="install__hint">Full screen, no address bar, opens offline.</span>
          </span>
          <button
            type="button"
            className="install__go"
            onClick={onDownload}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? 'Opening…' : 'Download'}
          </button>
          <button type="button" className="install__later" onClick={onLater} aria-label="Not now">
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        </aside>
      )}

      {/* Screen readers still hear the result when the banner disappears. */}
      <p className="sr-only" role="status">
        {done ? 'LouiseFit is on your home screen.' : ''}
      </p>

      {guide === 'ios' && (
        <Sheet title="Add LouiseFit to your iPhone" onClose={() => setGuide(null)}>
          <p className="install__lede">
            Safari installs web apps itself — no page can tap these for you. Three taps and the icon
            is on your home screen:
          </p>

          {/* Where the button is, drawn rather than described: the share glyph in
              Safari's toolbar, at the bottom of the screen, with a finger on it. */}
          <div className="install__pointer" aria-hidden="true">
            <span className="install__bubble">Tap this</span>
            <svg className="install__arrow" viewBox="0 0 24 18" width="24" height="18">
              <path
                d="M12 1v12m0 0-5-5m5 5 5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="install__toolbar">
              <span className="install__tool">
                <Icon name="chevronLeft" size={18} strokeWidth={2} />
              </span>
              <span className="install__tool">
                <Icon name="chevronRight" size={18} strokeWidth={2} />
              </span>
              <span className="install__tool install__tool--share">
                <ShareGlyph />
                <span className="install__pulse" />
              </span>
              <span className="install__tool">
                <Icon name="book" size={18} strokeWidth={2} />
              </span>
              <span className="install__tool">
                <Icon name="dots" size={18} strokeWidth={2} />
              </span>
            </div>
          </div>
          <ol className="install__steps">
            <li>
              <span className="install__num">1</span>
              <span>
                Tap <ShareGlyph /> <strong>Share</strong> at the bottom of Safari.
              </span>
            </li>
            <li>
              <span className="install__num">2</span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li>
              <span className="install__num">3</span>
              <span>
                Tap <strong>Add</strong>. LouiseFit appears like any other app, and opens full
                screen.
              </span>
            </li>
          </ol>
          <button type="button" className="btn btn--primary install__done" onClick={() => setGuide(null)}>
            Got it
          </button>
        </Sheet>
      )}

      {guide === 'manual' && (
        <Sheet title="Add LouiseFit to your home screen" onClose={() => setGuide(null)}>
          <p className="install__lede">
            This browser has no install button of its own. Open the menu — the{' '}
            <strong>three dots</strong> at the top of the screen — and choose{' '}
            <strong>Add to Home screen</strong>. On Chrome it may say <strong>Install app</strong>.
          </p>
          <p className="install__lede">
            Or skip the browser: the Android app installs straight from{' '}
            <a href="https://github.com/mbi12/LouiseFit/releases/latest" rel="noreferrer noopener">
              the latest release
            </a>
            .
          </p>
          <button type="button" className="btn btn--primary install__done" onClick={() => setGuide(null)}>
            Got it
          </button>
        </Sheet>
      )}
    </>
  );
}
