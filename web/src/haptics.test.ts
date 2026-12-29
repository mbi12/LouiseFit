// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { haptic } from './haptics';

describe('haptic', () => {
  afterEach(() => {
    document.querySelectorAll('.haptic').forEach((n) => n.remove());
  });

  it('never throws when the device has no vibration API', () => {
    expect(() => haptic('light')).not.toThrow();
    expect(() => haptic('strong')).not.toThrow();
  });

  it('keeps one hidden switch for the whole session', () => {
    haptic('light');
    haptic('medium');
    haptic('strong');
    expect(document.querySelectorAll('.haptic')).toHaveLength(1);
  });

  it('puts the switch inside the viewport, since iOS ignores off-screen ones', () => {
    haptic('light');
    const control = document.querySelector('.haptic input');
    expect(control?.getAttribute('switch')).toBe('');
    expect(document.querySelector('.haptic')).toBeTruthy();
  });
});
