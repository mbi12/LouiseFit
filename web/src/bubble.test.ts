// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  DEAD_ZONE,
  MAX_STRETCH,
  bubbleTarget,
  dragOutcome,
  give,
  rubber,
} from './bubble';

/* These are the numbers the feel was tuned against, measured by simulating the
   spring loop. If a change moves them, the bubble will feel different — which is
   allowed, but it should be deliberate. */
describe('bubble physics', () => {
  it('holds still inside the dead zone, but strains', () => {
    const out = dragOutcome(DEAD_ZONE);
    expect(out.moved).toBe(0);
    expect(out.strain).toBeCloseTo(0.133, 3);
  });

  it('travels less than the finger at every distance past the dead zone', () => {
    for (const delta of [20, 40, 68, 100, 140]) {
      expect(dragOutcome(delta).moved).toBeLessThan(delta - DEAD_ZONE);
    }
  });

  it('matches the tuned travel table', () => {
    expect(dragOutcome(40).moved).toBeCloseTo(22.94, 2);
    expect(dragOutcome(100).moved).toBeCloseTo(72.32, 2);
    expect(dragOutcome(200).moved).toBeCloseTo(135.91, 2);
  });

  it('swells as it is fought, and caps', () => {
    expect(dragOutcome(40).strain).toBeCloseTo(0.141, 3);
    expect(dragOutcome(100).strain).toBeCloseTo(0.221, 3);
    expect(dragOutcome(400).strain).toBe(MAX_STRETCH);
  });

  it('is symmetric in both directions', () => {
    for (const d of [4, 16, 55, 180]) {
      expect(dragOutcome(-d).moved).toBeCloseTo(-dragOutcome(d).moved, 6);
      expect(dragOutcome(-d).strain).toBeCloseTo(dragOutcome(d).strain, 6);
    }
  });

  it('never moves backwards as the pull grows', () => {
    let last = -Infinity;
    for (let d = 0; d <= 400; d += 4) {
      const moved = dragOutcome(d).moved;
      expect(moved).toBeGreaterThanOrEqual(last - 1e-9);
      last = moved;
    }
  });

  it('resists harder the further it is pulled', () => {
    // Fraction of the finger's own motion that the bubble keeps.
    const keep = (d: number) => dragOutcome(d).moved / (d - DEAD_ZONE);
    expect(keep(40)).toBeGreaterThan(keep(100));
    expect(keep(100)).toBeGreaterThan(keep(300));
    // give(d) = dR/(d + R), so the fraction kept tends to R/(d + R).
    expect(give(1000) / 1000).toBeCloseTo(520 / 1520, 6);
  });

  it('rubber-bands past the ends of the bar', () => {
    expect(rubber(10, 22)).toBeCloseTo(6.9, 1);
    expect(rubber(20, 22)).toBeCloseTo(10.5, 1);
    expect(rubber(40, 22)).toBeCloseTo(14.2, 1);
    expect(rubber(80, 22)).toBeCloseTo(17.3, 1);
    expect(rubber(10_000, 22)).toBeLessThan(22);
  });

  it('stays inside the bar and gives a little past the edges', () => {
    expect(bubbleTarget(0, 50, 28, 190)).toBeCloseTo(50, 6);
    // Past an edge it keeps going, but by less than the 22px give.
    expect(bubbleTarget(-200, 50, 28, 190)).toBeGreaterThan(6);
    expect(bubbleTarget(-200, 50, 28, 190)).toBeLessThan(28);
    expect(bubbleTarget(400, 180, 28, 190)).toBeGreaterThan(190);
    expect(bubbleTarget(400, 180, 28, 190)).toBeLessThan(212);
  });
});
