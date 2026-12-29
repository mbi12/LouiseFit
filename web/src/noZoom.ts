/**
 * No pinch-zoom, no double-tap zoom, no rubber-banding the page — the same
 * rules the native shell gets, applied on the web too.
 *
 * iOS Safari deliberately ignores `user-scalable=no` in the viewport meta (an
 * accessibility decision from iOS 10), so the viewport tag alone leaves pinch
 * working. The only way to stop it is to refuse the gestures themselves; this
 * is that refusal, and nothing else. `touch-action: manipulation` in the
 * stylesheet covers double-tap separately, because preventing `touchend` would
 * also swallow the taps the whole app is built on.
 *
 * Inside the iOS app this is belt-and-braces: a WKWebView does honour
 * `user-scalable=no`, so the gestures never reach the page.
 */
export function lockZoom(target: Document = document): () => void {
  const stop = (event: Event) => {
    event.preventDefault();
  };

  // Safari's proprietary pinch events. Not in any standard, so they are added
  // by name rather than typed.
  const gestures = ['gesturestart', 'gesturechange', 'gestureend'];
  for (const name of gestures) target.addEventListener(name, stop, { passive: false });

  // Everywhere else: a second finger on the glass is a pinch, and a pinch is
  // the one gesture this app does not have. One finger is untouched, so
  // scrolling and every tap still work exactly as before.
  const onTouchMove = (event: TouchEvent) => {
    if (event.touches.length > 1) event.preventDefault();
  };
  target.addEventListener('touchmove', onTouchMove, { passive: false });

  return () => {
    for (const name of gestures) target.removeEventListener(name, stop);
    target.removeEventListener('touchmove', onTouchMove);
  };
}
