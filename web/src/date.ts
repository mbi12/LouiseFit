/** Date helpers. Weeks start on Monday; all ranges are half-open [start, end). */

export const DAY_MS = 86_400_000;

export interface Range {
  start: Date;
  /** Exclusive. */
  end: Date;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Monday 00:00 of the week containing d. */
export function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  const mondayIndex = (s.getDay() + 6) % 7; // Sunday = 0 -> 6
  return addDays(s, -mondayIndex);
}

export function dayRange(d: Date): Range {
  const start = startOfDay(d);
  return { start, end: addDays(start, 1) };
}

/** weekOffset 0 = this week, -1 = last week. */
export function weekRange(weekOffset: number, now: Date = new Date()): Range {
  const start = addDays(startOfWeek(now), weekOffset * 7);
  return { start, end: addDays(start, 7) };
}

export function inRange(date: Date, range: Range): boolean {
  const t = date.getTime();
  return t >= range.start.getTime() && t < range.end.getTime();
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_LONG = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function weekdayShort(d: Date): string {
  return WEEKDAY_SHORT[(d.getDay() + 6) % 7];
}

export function weekdayLong(d: Date): string {
  return WEEKDAY_LONG[(d.getDay() + 6) % 7];
}

/** "34 min" / "1 h 05 m" */
export function formatMinutes(total: number): string {
  const mins = Math.max(0, Math.round(total));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')} m`;
}

/** "01:24" for a millisecond count. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDayLabel(d: Date, now: Date = new Date()): string {
  if (isSameDay(d, now)) return 'Today';
  if (isSameDay(d, addDays(now, -1))) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatTimeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const SHORT_DATE = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** "Mon 29 Dec" — the compact form, still used where space is tight. */
export function formatShortDate(d: Date): string {
  return SHORT_DATE.format(d);
}

const LONG_DATE = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const FULL_DATE = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** "Tuesday, 29 December 2026" — the day line at the top of Home. */
export function formatLongDate(d: Date): string {
  return LONG_DATE.format(d);
}

/** "29 December 2026" — the same date without repeating the weekday. */
export function formatFullDate(d: Date): string {
  return FULL_DATE.format(d);
}

export function weekLabel(weekOffset: number): string {
  if (weekOffset === 0) return 'This week';
  if (weekOffset === -1) return 'Last week';
  if (weekOffset === 1) return 'Next week';
  return `${Math.abs(weekOffset)} weeks ago`;
}

/**
 * A stable key for "this calendar day, locally". Used by the once-a-day things
 * (the full splash, the goal celebration) so they are decided by the clock and
 * not by a running timer that a reload would reset.
 */
/**
 * The local calendar day as `yyyy-mm-dd`, zero-padded — the app's one day key.
 *
 * Everything that names a day (check-ins, habit ticks, streaks, reminder
 * notices, the "already shown" log) uses this string, so two subsystems can
 * never write `2026-5-3` and `2026-05-03` and fail to match. It is local, not
 * UTC: a day at the phone, which is the only day she experiences.
 */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** yyyy-mm-ddThh:mm in local time, which is what <input type="datetime-local"> wants. */
export function localStamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}
