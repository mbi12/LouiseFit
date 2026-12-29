/**
 * What she reads while she is actually training.
 *
 * Deliberately not a random quote generator: every line is tied to where she is
 * in the session, because "you're doing great" repeated at random is noise. The
 * rules are pure and tested, so the copy can be rewritten without the timing
 * drifting.
 */

export type Moment = 'start' | 'early' | 'middle' | 'late' | 'long' | 'resting';

export interface SessionContext {
  /** Whole minutes elapsed. */
  minutes: number;
  setsDone: number;
  /** Sets she planned, 0 when the activity is logged by time. */
  targetSets: number;
  /** Whole seconds left of a rest, or null when not resting. */
  restLeft: number | null;
  /** Her own name, if she has put one in. */
  name: string;
}

const LINES: Record<Moment, string[]> = {
  start: [
    'First minute. The hard part is already behind you.',
    'You showed up. That is the whole trick.',
    'Start slow. You have the rest of the session to be impressive.',
  ],
  early: [
    'Good rhythm. Keep it boring.',
    'Nothing heroic needed yet — just keep going.',
    'This is the part that counts, and you are in it.',
  ],
  middle: [
    'Halfway is a feeling, not a number. Keep moving.',
    'Form over speed. You have time.',
    'You are further along than you think.',
    'Breathe out on the hard part.',
  ],
  late: [
    'The last stretch. Make it look easy.',
    'Whatever is left, you have more.',
    'Almost there — finish strong.',
  ],
  long: [
    'Long session. That is discipline, not luck.',
    'Still here? That is the difference.',
    'Tired is fine. Stopped is not.',
  ],
  resting: [
    'Rest is part of the work.',
    'Breathe. Next set comes when you are ready.',
    'Two more breaths, then back in.',
  ],
};

/**
 * Which beat of the session this is: a new line roughly every 75 seconds.
 * Deliberately monotonic — folding the rest countdown in would walk the beat
 * backwards and flip the line back to one she has already read.
 */
export function beat(context: SessionContext): number {
  return Math.floor((context.minutes * 60) / 75);
}

export function momentFor(context: SessionContext): Moment {
  if (context.restLeft !== null) return 'resting';
  if (context.minutes < 1) return 'start';
  if (context.minutes < 6) return 'early';
  if (context.minutes < 18) return 'middle';
  if (context.minutes < 40) return 'late';
  return 'long';
}

/**
 * The line to show now. `beat` advances it through the pool so the same words
 * don't sit on screen for the whole session; context decides which pool.
 */
export function prompt(context: SessionContext): string {
  const moment = momentFor(context);

  // A counted set beats a generic line, when she is doing sets.
  if (moment !== 'resting' && context.targetSets > 0 && context.setsDone > 0) {
    const left = Math.max(0, context.targetSets - context.setsDone);
    if (left === 0) return 'Every set done. Log it and go be proud.';
    if (left === 1) return 'One set left. Make it the good one.';
  }

  const pool = LINES[moment];
  const line = pool[beat(context) % pool.length];
  const name = context.name.trim();
  return name && moment === 'start' ? `${name} — ${line}` : line;
}

/** A short label for the live card: what she is doing and how far in. */
export function sessionLabel(activity: string, setsDone: number, targetSets: number): string {
  if (targetSets > 0) return `${activity} · set ${Math.min(setsDone + 1, targetSets)} of ${targetSets}`;
  return activity;
}

/** Whole seconds left of a rest, floored at zero. */
export function restSecondsLeft(restUntil: number | null, now: number): number | null {
  if (restUntil === null) return null;
  return Math.max(0, Math.ceil((restUntil - now) / 1000));
}
