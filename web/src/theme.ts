/**
 * Night mode.
 *
 * The palette lives in styles.css as `[data-theme='dark']`; this is the only
 * place that decides which one is on, so there is never a component guessing.
 * The choice is hers and it is remembered with the rest of her settings.
 */

/** The colour the browser tints its own chrome (iOS status bar, Android tab). */
export const THEME_COLOUR = { light: '#fdeef4', dark: '#171219' } as const;

export type Theme = keyof typeof THEME_COLOUR;

/**
 * Puts the palette on the document. `doc` is a parameter so a test can watch it
 * happen without a real page.
 */
export function applyTheme(night: boolean, doc: Document = document): void {
  const root = doc.documentElement;
  root.dataset.theme = night ? 'dark' : 'light';

  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', night ? THEME_COLOUR.dark : THEME_COLOUR.light);
}

/**
 * The palette currently on the document — what the boot script set before React
 * existed, so the first frame and every frame after it agree.
 */
export function currentTheme(doc: Document = document): Theme {
  return doc.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}
