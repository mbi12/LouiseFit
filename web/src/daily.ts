/**
 * The single sentence at the top of Home.
 *
 * Written for someone who is doing this on her own, on a phone, between other
 * things — so: short, no exclamation marks, nothing that assumes how she feels
 * or what she has done. Chosen by the calendar day, so it is the same all day
 * and different tomorrow.
 */

const LINES = [
  'Ten minutes counts. Ten minutes is how most of this gets done.',
  'You do not have to feel like it first. Start, and the feeling follows.',
  'Small and finished beats big and abandoned.',
  'The days you least want to are the ones that hold the habit together.',
  'Some days are for the minimum. The minimum still counts.',
  'You are allowed to be proud of a quiet day.',
  'Progress is mostly unglamorous. That is what makes it real.',
  'Nothing here needs to be perfect to be worth doing.',
  'Rest is part of the plan, not a break from it.',
  'One session does not make a week. Neither does one missed one.',
];

/** Stable for the whole of a local day, and never the same two days running. */
export function dailyLine(d: Date = new Date()): string {
  const start = new Date(d.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((d.getTime() - start.getTime()) / 86_400_000);
  return LINES[((dayOfYear % LINES.length) + LINES.length) % LINES.length];
}

export const DAILY_LINE_COUNT = LINES.length;
