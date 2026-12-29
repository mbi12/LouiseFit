// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { lockZoom } from './noZoom';

/**
 * The app must not behave like a web page you can pinch around. `touch-action`
 * in the stylesheet covers double-tap; this covers the pinch itself, which is
 * the one iOS ignores a viewport lock for.
 */

let unlock: (() => void) | null = null;

afterEach(() => {
  unlock?.();
  unlock = null;
});

function gesture(type: string) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  document.dispatchEvent(event);
  return event;
}

function touchMove(touches: number) {
  const event = new Event('touchmove', { bubbles: true, cancelable: true }) as TouchEvent;
  Object.defineProperty(event, 'touches', {
    value: Array.from({ length: touches }, () => ({})),
  });
  document.dispatchEvent(event);
  return event;
}

describe('the zoom lock', () => {
  it('refuses the pinch gestures Safari does not let a viewport lock stop', () => {
    unlock = lockZoom(document);
    expect(gesture('gesturestart').defaultPrevented).toBe(true);
    expect(gesture('gesturechange').defaultPrevented).toBe(true);
    expect(gesture('gestureend').defaultPrevented).toBe(true);
  });

  it('refuses two fingers on the glass, and leaves one finger alone', () => {
    unlock = lockZoom(document);
    expect(touchMove(2).defaultPrevented).toBe(true);
    // Scrolling and every tap in the app are one-finger: untouched.
    expect(touchMove(1).defaultPrevented).toBe(false);
  });

  it('lets go of the gestures when it is unlocked', () => {
    unlock = lockZoom(document);
    unlock();
    unlock = null;
    expect(gesture('gesturestart').defaultPrevented).toBe(false);
    expect(touchMove(2).defaultPrevented).toBe(false);
  });
});
