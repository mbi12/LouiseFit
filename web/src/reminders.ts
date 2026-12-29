/**
 * When a reminder is due, in plain arithmetic.
 *
 * The honest constraint first: a web app cannot wake a phone that has the app
 * closed. Nothing here pretends otherwise. These functions answer "which of her
 * reminders are due, given the clock and what has already been said", and the
 * runner that calls them only runs while LouiseFit is open (or the moment it is
 * opened). That is the whole mechanism — no push server, no service-worker
 * `showNotification` from a timer, no promises the browser cannot keep.
 *
 * Everything is pure and takes `now` as an argument, so the behaviour on a
 * Tuesday morning is testable without waiting for Tuesday morning.
 */

import type { Reminder, ReminderKind } from './types';

export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Mon-first initials, the order the day picker shows. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const REMINDER_KINDS: { kind: ReminderKind; label: string }[] = [
  { kind: 'workout', label: 'Workout' },
  { kind: 'study', label: 'Study' },
  { kind: 'assignment', label: 'Assignment' },
  { kind: 'exam', label: 'Exam' },
  { kind: 'habit', label: 'Habit' },
  { kind: 'water', label: 'Water' },
  { kind: 'custom', label: 'Something else' },
];

const TITLES: Record<ReminderKind, string> = {
  workout: 'Workout',
  study: 'Study block',
  assignment: 'Assignment',
  exam: 'Exam revision',
  habit: 'Habit check',
  water: 'Water',
  custom: 'Reminder',
};

/** What the notification says under the title. Short, and no pressure. */
const BODIES: Record<ReminderKind, string> = {
  workout: 'A session is on your plan. Ten minutes still counts.',
  study: 'A study block is due. One subject is enough.',
  assignment: 'An assignment is due. Even a first line is a start.',
  exam: 'Revision is on your list for today.',
  habit: 'A habit is waiting for a tick — only if today suits.',
  water: 'A glass of water, if you want one.',
  custom: 'A reminder you set for yourself.',
};

export function defaultTitle(kind: ReminderKind): string {
  return TITLES[kind];
}

export function reminderBody(reminder: Reminder): string {
  return BODIES[reminder.kind];
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** The local calendar day, zero-padded. Not `toISOString()` — that is UTC. */
export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** "HH:MM", 24-hour, strictly. A reminder with any other time never fires. */
export function validTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

/** "18:00" → "6:00 pm". */
export function describeTime(time: string): string {
  if (!validTime(time)) return time;
  const [h, m] = time.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${pad2(m)} ${suffix}`;
}

/** "Mon & Wed", "Weekdays", "Every day" — never "Every Mon". */
export function describeDays(days: number[]): string {
  const set = [...new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort(
    (a, b) => a - b,
  );
  if (set.length === 0 || set.length === 7) return 'Every day';
  if (set.length === 5 && [1, 2, 3, 4, 5].every((d) => set.includes(d))) return 'Weekdays';
  if (set.length === 2 && set[0] === 0 && set[1] === 6) return 'Weekends';
  const names = set.map((d) => WEEKDAY_NAMES[d]);
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

/** "12 May" — enough for a one-off, without a year she does not need. */
export function describeDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${d} ${months[m - 1]}`;
}

/** The line under a reminder's title: "Weekdays · 6:30 pm" or "12 May · 9:00 am". */
export function describeWhen(reminder: Reminder): string {
  const day = reminder.date ? describeDate(reminder.date) : describeDays(reminder.days);
  return `${day} · ${describeTime(reminder.time)}`;
}

/** Does this reminder belong to the day named by `dateKey`? */
export function reminderRunsOn(reminder: Reminder, dateKey: string): boolean {
  if (reminder.date) return reminder.date === dateKey;
  const days = reminder.days ?? [];
  if (days.length === 0) return true;
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return false;
  return days.includes(new Date(y, m - 1, d).getDay());
}

/** One notification per reminder per day, so a reload cannot repeat it. */
export function noticeKey(reminder: Reminder, dateKey: string): string {
  return `${reminder.kind}:${reminder.id}:${dateKey}`;
}

export interface DueReminder {
  reminder: Reminder;
  /** What goes in the "already said this" list once it has been shown. */
  key: string;
}

/**
 * The reminders that should be shown now: switched on, due on this weekday (or
 * this date), past their time, and not already shown today.
 */
export function dueNow(reminders: Reminder[], now: Date, fired: string[]): DueReminder[] {
  const day = localDateKey(now);
  const clock = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const seen = new Set(fired);
  return reminders
    .filter((r) => r.enabled && validTime(r.time) && r.time <= clock && reminderRunsOn(r, day))
    .map((reminder) => ({ reminder, key: noticeKey(reminder, day) }))
    .filter((due) => !seen.has(due.key));
}

/** The next one to come, within the next month. Null when there is nothing on. */
export function nextUp(
  reminders: Reminder[],
  now: Date,
  horizonDays = 31,
): { reminder: Reminder; at: Date } | null {
  let best: { reminder: Reminder; at: Date } | null = null;
  for (const reminder of reminders) {
    if (!reminder.enabled || !validTime(reminder.time)) continue;
    const [h, m] = reminder.time.split(':').map(Number);
    for (let i = 0; i <= horizonDays; i += 1) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      if (!reminderRunsOn(reminder, localDateKey(day))) continue;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
      if (at.getTime() <= now.getTime()) continue;
      if (!best || at.getTime() < best.at.getTime()) best = { reminder, at };
      break;
    }
  }
  return best;
}

/** "in 3 hours", "tomorrow at 7:00 am", "on 12 May at 9:00 am" — for the next-up line. */
export function describeNext(reminder: Reminder, at: Date, now: Date): string {
  const today = localDateKey(now);
  const tomorrow = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const when = localDateKey(at);
  const clock = describeTime(reminder.time);
  if (when === today && at.getTime() - now.getTime() <= 60 * 60 * 1000) {
    const minutes = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60_000));
    return `in ${minutes} min`;
  }
  if (when === today) return `today at ${clock}`;
  if (when === tomorrow) return `tomorrow at ${clock}`;
  return `on ${describeDate(when)} at ${clock}`;
}

/**
 * Drop "already shown" keys older than a couple of weeks. Keeps the log from
 * growing for the life of the phone; anything older can never become due again.
 */
export function pruneFired(fired: string[], now: Date, keepDays = 21): string[] {
  const oldest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - keepDays);
  const floor = localDateKey(oldest);
  return fired.filter((key) => {
    const day = key.slice(-10);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= floor;
  });
}

/** A reminder that has never been saved yet, wired up and ready to edit. */
export function draftReminder(kind: ReminderKind = 'workout'): Reminder {
  return {
    id: '',
    kind,
    title: defaultTitle(kind),
    time: '18:00',
    days: [],
    enabled: true,
  };
}
