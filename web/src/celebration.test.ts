// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { markCelebrated, shouldCelebrate } from './celebration';

describe('goal celebration', () => {
  beforeEach(() => localStorage.clear());

  it('only fires once the goal is actually met', () => {
    expect(shouldCelebrate(0, 60)).toBe(false);
    expect(shouldCelebrate(59, 60)).toBe(false);
    expect(shouldCelebrate(60, 60)).toBe(true);
    expect(shouldCelebrate(90, 60)).toBe(true);
  });

  it('is once a day', () => {
    expect(shouldCelebrate(60, 60)).toBe(true);
    markCelebrated();
    expect(shouldCelebrate(60, 60)).toBe(false);
    expect(shouldCelebrate(120, 60)).toBe(false);
  });

  it('comes back the next day', () => {
    markCelebrated(new Date(2026, 11, 29, 23, 0));
    expect(shouldCelebrate(60, 60, new Date(2026, 11, 29, 23, 30))).toBe(false);
    expect(shouldCelebrate(60, 60, new Date(2026, 11, 30, 7, 0))).toBe(true);
  });

  it('ignores a nonsense goal', () => {
    expect(shouldCelebrate(60, 0)).toBe(false);
    expect(shouldCelebrate(60, -5)).toBe(false);
  });
});
