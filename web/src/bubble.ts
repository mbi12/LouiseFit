/**
 * The maths behind the tab bar bubble's feel, kept out of the component so the
 * numbers it was tuned on can be tested rather than trusted.
 *
 * Three separate ideas, in order of how they are felt:
 *  1. a dead zone, so a pull has to be earned before anything moves;
 *  2. progressive give, so the bar is always heavier than the finger;
 *  3. strain read from what is being refused, not from raw distance.
 */

/** Pull absorbed before the bubble moves at all, in px. */
export const DEAD_ZONE = 16;
/** Progressive give: d − d²/(d + RESIST). Larger = lighter to drag. */
export const RESIST = 520;
/** Pixels of resisted pull that equal one full unit of lateral strain. */
export const STRAIN_PER_PX = 120;
/** Hard ceiling on stretch, as a fraction of the bubble's own width. */
export const MAX_STRETCH = 0.34;
/** How far past either end of the bar it can be dragged before it stops giving. */
export const EDGE_GIVE = 22;

/** Slope 1 at the start, falling away as it is stretched. */
export function give(distance: number): number {
  return distance - (distance * distance) / (distance + RESIST);
}

/** Rubber band: the first millimetres move freely, the last barely at all. */
export function rubber(over: number, limit: number): number {
  const d = Math.abs(over);
  return Math.sign(over) * limit * (1 - 1 / (d / limit + 1));
}

export interface DragOutcome {
  /** Signed px the bubble should move away from its anchor. */
  moved: number;
  /** Signed px of pull it is refusing — banked dead zone plus lost motion. */
  resisted: number;
  /** Lateral stretch, 0 … MAX_STRETCH. */
  strain: number;
}

/**
 * What a finger `delta` px from the resting centre should do to the bubble.
 * Symmetric: a pull to the left resists exactly like one to the right.
 */
export function dragOutcome(delta: number): DragOutcome {
  const dir = delta < 0 ? -1 : 1;
  const d = Math.abs(delta);
  const held = Math.max(0, d - DEAD_ZONE);
  const freed = give(held);
  const resisted = Math.min(d, DEAD_ZONE) + (held - freed) * 0.9;
  return {
    moved: dir * freed,
    resisted: dir * resisted,
    strain: Math.min(MAX_STRETCH, resisted / STRAIN_PER_PX),
  };
}

/**
 * Final position for a finger at `delta`, clamped into the bar and rubber-banded
 * past the ends. `lo`/`hi` are the restrictor edges, in bar-local px.
 */
export function bubbleTarget(
  delta: number,
  anchor: number,
  lo: number,
  hi: number,
): number {
  let want = anchor + dragOutcome(delta).moved;
  if (want < lo) want = lo + rubber(want - lo, EDGE_GIVE);
  if (want > hi) want = hi + rubber(want - hi, EDGE_GIVE);
  return want;
}
