import { addDays, dayKey, isSameDay, startOfDay, startOfWeek } from './date';
import type { Assignment, Entry, Exam, Pomodoro, Slot, StudyNote } from './types';

/* ── Assignments ─────────────────────────────────────────── */

export type DueState = 'done' | 'overdue' | 'today' | 'soon' | 'later';

/** "Soon" is inside the next three days — near enough to act on. */
export function dueState(a: Assignment, now: Date = new Date()): DueState {
  if (a.status === 'done') return 'done';
  const due = new Date(a.due);
  if (Number.isNaN(due.getTime())) return 'later';
  const days = Math.floor((startOfDay(due).getTime() - startOfDay(now).getTime()) / 86_400_000);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days <= 3) return 'soon';
  return 'later';
}

/** "Due today", "Tomorrow", "3 days left", "Overdue by 2 days". */
export function dueLabel(a: Assignment, now: Date = new Date()): string {
  if (a.status === 'done') {
    return a.doneAt ? `Done ${new Date(a.doneAt).toLocaleDateString()}` : 'Done';
  }
  const due = new Date(a.due);
  if (Number.isNaN(due.getTime())) return 'No date';
  const days = Math.round(
    (startOfDay(due).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  if (days === 0) return 'Due today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Overdue by a day';
  if (days < 0) return `Overdue by ${Math.abs(days)} days`;
  if (days <= 6) return `${days} days left`;
  return due.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Open things first, soonest first, done things last and most recent first. */
export function sortAssignments(list: Assignment[]): Assignment[] {
  return [...list].sort((a, b) => {
    const aDone = a.status === 'done';
    const bDone = b.status === 'done';
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone) {
      return new Date(b.doneAt ?? b.due).getTime() - new Date(a.doneAt ?? a.due).getTime();
    }
    return new Date(a.due).getTime() - new Date(b.due).getTime();
  });
}

export function openAssignments(list: Assignment[]): Assignment[] {
  return sortAssignments(list).filter((a) => a.status !== 'done');
}

/** The next few due, for the dashboard. Undated or done items never appear. */
export function dueSoon(list: Assignment[], limit = 3): Assignment[] {
  return openAssignments(list).slice(0, limit);
}

export function overdueCount(list: Assignment[], now: Date = new Date()): number {
  return list.filter((a) => dueState(a, now) === 'overdue').length;
}

/* ── Exams ───────────────────────────────────────────────── */

const DAY = 86_400_000;

/** Whole days from today to the exam date, in her local calendar. */
export function daysUntil(date: string, now: Date = new Date()): number {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return Number.NaN;
  const target = new Date(y, m - 1, d);
  return Math.round((startOfDay(target).getTime() - startOfDay(now).getTime()) / DAY);
}

export function examLabel(exam: Exam, now: Date = new Date()): string {
  const days = daysUntil(exam.date, now);
  if (Number.isNaN(days)) return 'No date';
  if (exam.done) return 'Done';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 0) return `${Math.abs(days)} days ago`;
  return `In ${days} days`;
}

/** The soonest exam that has not happened yet and is not marked done. */
export function nextExam(exams: Exam[], now: Date = new Date()): Exam | null {
  const upcoming = exams
    .filter((e) => !e.done && daysUntil(e.date, now) >= 0)
    .sort((a, b) => daysUntil(a.date, now) - daysUntil(b.date, now));
  return upcoming[0] ?? null;
}

export function sortExams(exams: Exam[], now: Date = new Date()): Exam[] {
  return [...exams].sort((a, b) => {
    const aPast = daysUntil(a.date, now) < 0 || a.done;
    const bPast = daysUntil(b.date, now) < 0 || b.done;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return a.date.localeCompare(b.date);
  });
}

export interface RevisionProgress {
  done: number;
  total: number;
  fraction: number;
}

export function revisionProgress(exam: Exam): RevisionProgress {
  const total = exam.revision.length;
  const done = exam.revision.filter((r) => r.done).length;
  return { done, total, fraction: total === 0 ? 0 : done / total };
}

/* ── Timetable ───────────────────────────────────────────── */

export function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  return Number.isFinite(mins) && mins > 0 ? mins : 0;
}

export function slotsFor(slots: Slot[], weekday: number): Slot[] {
  return slots
    .filter((s) => s.weekday === weekday)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function plannedMinutes(slots: Slot[], weekday: number): number {
  return slotsFor(slots, weekday).reduce((n, s) => n + minutesBetween(s.start, s.end), 0);
}

export function weekPlannedMinutes(slots: Slot[]): number {
  return Array.from({ length: 7 }, (_, i) => plannedMinutes(slots, i)).reduce((n, m) => n + m, 0);
}

/** Monday = 0, matching Slot.weekday. */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function todaySlots(slots: Slot[], now: Date = new Date()): Slot[] {
  return slotsFor(slots, weekdayIndex(now));
}

export function slotLabel(slot: Slot): string {
  return `${slot.start}–${slot.end}`;
}

/** Slots that contain this moment, for "you should be on this now". */
export function slotNow(slots: Slot[], now: Date = new Date()): Slot | null {
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return todaySlots(slots, now).find((s) => hhmm >= s.start && hhmm < s.end) ?? null;
}

/* ── Notes ───────────────────────────────────────────────── */

export function searchNotes(notes: StudyNote[], query: string, subject?: string): StudyNote[] {
  const q = query.trim().toLowerCase();
  return notes
    .filter((n) => (subject && subject !== 'All' ? n.subject === subject : true))
    .filter((n) => (q ? n.body.toLowerCase().includes(q) || n.subject.toLowerCase().includes(q) : true))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/* ── Analytics ───────────────────────────────────────────── */

export interface SubjectSlice {
  subject: string;
  minutes: number;
  /** 0–1 of the study time in the window. */
  share: number;
  sessions: number;
}

export function subjectBreakdown(entries: Entry[], within?: (e: Entry) => boolean): SubjectSlice[] {
  const map = new Map<string, { minutes: number; sessions: number }>();
  let total = 0;
  for (const e of entries) {
    if (e.kind !== 'study') continue;
    if (within && !within(e)) continue;
    const minutes = e.minutes ?? 0;
    const found = map.get(e.title) ?? { minutes: 0, sessions: 0 };
    found.minutes += minutes;
    found.sessions += 1;
    map.set(e.title, found);
    total += minutes;
  }
  return [...map.entries()]
    .map(([subject, v]) => ({
      subject,
      minutes: v.minutes,
      sessions: v.sessions,
      share: total === 0 ? 0 : v.minutes / total,
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export interface HeatCell {
  date: Date;
  minutes: number;
  /** 0 = nothing, 1–4 = how much relative to her own busiest day. */
  level: number;
}

/**
 * Weeks of days, Monday first, oldest week at the top. Levels are relative to
 * her own busiest day in the window, so the picture is about her, not a target.
 */
export function heatmap(entries: Entry[], weeks = 10, now: Date = new Date()): HeatCell[][] {
  const totals = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== 'study') continue;
    const d = new Date(e.date);
    if (Number.isNaN(d.getTime())) continue;
    const key = dayKey(d);
    totals.set(key, (totals.get(key) ?? 0) + (e.minutes ?? 0));
  }
  const max = Math.max(1, ...totals.values());
  const start = addDays(startOfWeek(now), -(weeks - 1) * 7);
  const rows: HeatCell[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const row: HeatCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(start, w * 7 + d);
      const minutes = totals.get(dayKey(date)) ?? 0;
      const level = minutes === 0 ? 0 : Math.max(1, Math.ceil((minutes / max) * 4));
      row.push({ date, minutes, level });
    }
    rows.push(row);
  }
  return rows;
}

/** Days with any study in the last `days` days, counting back from today. */
export function consistency(entries: Entry[], days = 28, now: Date = new Date()): number {
  const active = new Set<string>();
  for (const e of entries) {
    if (e.kind !== 'study') continue;
    const d = new Date(e.date);
    if (!Number.isNaN(d.getTime())) active.add(dayKey(d));
  }
  let count = 0;
  for (let i = 0; i < days; i += 1) {
    if (active.has(dayKey(addDays(now, -i)))) count += 1;
  }
  return count;
}

/** Minutes studied this calendar month. */
export function monthMinutes(entries: Entry[], now: Date = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return entries.reduce((sum, e) => {
    if (e.kind !== 'study') return sum;
    const t = new Date(e.date).getTime();
    return t >= start.getTime() && t <= now.getTime() ? sum + (e.minutes ?? 0) : sum;
  }, 0);
}

/** Focus sessions finished today. */
export function sessionsOn(entries: Entry[], now: Date = new Date()): number {
  return entries.filter((e) => e.kind === 'study' && isSameDay(new Date(e.date), now)).length;
}

/* ── Pomodoro ────────────────────────────────────────────── */

/** Which break comes next, given how many blocks she has finished. */
export function breakFor(pomodoro: Pomodoro, blocksDone: number): number {
  const cycles = Math.max(1, pomodoro.cycles);
  return (blocksDone + 1) % cycles === 0 ? pomodoro.longBreak : pomodoro.break;
}

export function blockFraction(elapsedMs: number, focusMinutes: number): number {
  if (focusMinutes <= 0) return 0;
  return Math.min(1, Math.max(0, elapsedMs / (focusMinutes * 60_000)));
}

/** The presets shown as chips, with the current one marked. */
export function isPreset(pomodoro: Pomodoro, focus: number, brk: number): boolean {
  return pomodoro.focus === focus && pomodoro.break === brk;
}
