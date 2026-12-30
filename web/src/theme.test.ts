// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_COLOUR, applyTheme, currentTheme } from './theme';
import { DEFAULT_SETTINGS, SCHEMA_VERSION, sanitizeState } from './storage';

/**
 * Night mode is one attribute on <html> and one meta tag. If either drifts, the
 * phone's own chrome (status bar, address bar) is the thing that looks broken,
 * so both are checked.
 */

beforeEach(() => {
  document.head.innerHTML = '<meta name="theme-color" content="#fdeef4" />';
  delete document.documentElement.dataset.theme;
});

describe('the palette on the document', () => {
  it('turns the page dark and tells the browser', () => {
    applyTheme(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(currentTheme()).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOUR.dark,
    );
  });

  it('goes back to blush, not to nothing', () => {
    applyTheme(true);
    applyTheme(false);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(currentTheme()).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOUR.light,
    );
  });

  it('survives a page with no meta tag', () => {
    document.head.innerHTML = '';
    expect(() => applyTheme(true)).not.toThrow();
    expect(currentTheme()).toBe('dark');
  });

  it('reports whatever the boot script left behind, and never guesses', () => {
    // No attribute at all is day, not a crash.
    expect(currentTheme()).toBe('light');
    document.documentElement.dataset.theme = 'dark';
    expect(currentTheme()).toBe('dark');
  });
});

describe('the saved choice', () => {
  it('is off by default, and only a real yes turns it on', () => {
    expect(DEFAULT_SETTINGS.night).toBe(false);

    const loaded = sanitizeState({ version: SCHEMA_VERSION, settings: { night: true } });
    expect(loaded?.settings.night).toBe(true);

    // A half-written value in an old backup must not turn the lights off.
    const broken = sanitizeState({ version: SCHEMA_VERSION, settings: { night: 'yes' } });
    expect(broken?.settings.night).toBe(false);
  });
});
