import { useEffect } from 'react';

/**
 * iOS draws the keyboard *over* the page: it shrinks the visual viewport but
 * leaves the layout viewport alone, and `dvh` follows the browser chrome rather
 * than the keys. A bottom-anchored sheet therefore ends up half under them.
 *
 * This publishes the hidden height as `--kb`, which the sheet backdrop uses as
 * its bottom offset, so the sheet rides up on top of the keyboard instead.
 * Every other engine reports nothing and gets 0.
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    let frame = 0;
    const apply = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        document.documentElement.style.setProperty('--kb', `${Math.round(hidden)}px`);
      });
    };

    apply();
    vv.addEventListener('resize', apply);
    vv.addEventListener('scroll', apply);
    window.addEventListener('orientationchange', apply);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener('resize', apply);
      vv.removeEventListener('scroll', apply);
      window.removeEventListener('orientationchange', apply);
      document.documentElement.style.removeProperty('--kb');
    };
  }, []);
}
