import { describe, expect, it } from 'vitest';
import type { Assignment, Entry, Exam, Slot, StudyNote } from './types';
import {
  blockFraction,
  breakFor,
  consistency,
  daysUntil,
  dueLabel,
  dueSoon,
  dueState,
  examLabel,
  heatmap,
  isPreset,
  minutesBetween,
  monthMinutes,
  nextExam,
  plannedMinutes,
  revisionProgress,
  searchNotes,
  slotNow,
  sortAssignments,
  subjectBreakdown,
  weekPlannedMinutes,
} from './study';

const now = new Date(2026, 4, 12, 10, 0); // Tue 12 May 2026

const assignment = (over: Partial<Assignment>): Assignment => ({
  id: over.id ?? Math.random().toString(36),
  title: over.title ?? 'Lab report',
  subject: over.subject ?? 'Biology',
  due: over.due ?? new Date(2026, 4, 14, 17, 0).toISOString(),
  priority: over.priority ?? 'normal',
  status: over.status ?? 'todo',
  createdAt: '2026-05-01T00:00:00.000Z',
  ...over,
});

const exam = (over: Partial<Exam>): Exam => ({
  id: over.id ?? Math.random().toString(36),
  title: over.title ?? 'Biology Paper 1',
  subject: over.subject ?? 'Biology',
  date: over.date ?? '2026-05-20',
  revision: over.revision ?? [],
  done: over.done ?? false,
  ...over,
});

describe('assignments', () => {
  it('knows what is overdue, due today, soon and later', () => {
    expect(dueState(assignment({ due: new Date(2026, 4, 10, 9).toISOString() }), now)).toBe('overdue');
    expect(dueState(assignment({ due: new Date(2026, 4, 12, 23).toISOString() }), now)).toBe('today');
    expect(dueState(assignment({ due: new Date(2026, 4, 14, 9).toISOString() }), now)).toBe('soon');
    expect(dueState(assignment({ due: new Date(2026, 5, 1, 9).toISOString() }), now)).toBe('later');
    expect(dueState(assignment({ status: 'done' }), now)).toBe('done');
  });

  it('says the distance in words, including how late it is', () => {
    expect(dueLabel(assignment({ due: new Date(2026, 4, 12, 23).toISOString() }), now)).toBe(
      'Due today',
    );
    expect(dueLabel(assignment({ due: new Date(2026, 4, 13, 9).toISOString() }), now)).toBe(
      'Tomorrow',
    );
    expect(dueLabel(assignment({ due: new Date(2026, 4, 10, 9).toISOString() }), now)).toBe(
      'Overdue by 2 days',
    );
  });

  it('puts open work first, soonest first, finished work last', () => {
    const sorted = sortAssignments([
      assignment({ title: 'done', status: 'done', doneAt: '2026-05-11T00:00:00.000Z' }),
      assignment({ title: 'late', due: new Date(2026, 4, 1).toISOString() }),
      assignment({ title: 'soon', due: new Date(2026, 4, 13).toISOString() }),
    ]);
    expect(sorted.map((a) => a.title)).toEqual(['late', 'soon', 'done']);
  });

  it('only shows open work on the dashboard, capped', () => {
    const list = [
      assignment({ title: 'a', due: new Date(2026, 4, 13).toISOString() }),
      assignment({ title: 'b', due: new Date(2026, 4, 14).toISOString() }),
      assignment({ title: 'c', due: new Date(2026, 4, 15).toISOString() }),
      assignment({ title: 'd', due: new Date(2026, 4, 16).toISOString() }),
      assignment({ title: 'done', status: 'done' }),
    ];
    expect(dueSoon(list, 3).map((a) => a.title)).toEqual(['a', 'b', 'c']);
  });
});

describe('exams', () => {
  it('counts whole days in her own calendar', () => {
    expect(daysUntil('2026-05-12', now)).toBe(0);
    expect(daysUntil('2026-05-13', now)).toBe(1);
    expect(daysUntil('2026-05-02', now)).toBe(-10);
  });

  it('words the countdown without drama', () => {
    expect(examLabel(exam({ date: '2026-05-12' }), now)).toBe('Today');
    expect(examLabel(exam({ date: '2026-05-13' }), now)).toBe('Tomorrow');
    expect(examLabel(exam({ date: '2026-05-20' }), now)).toBe('In 8 days');
    expect(examLabel(exam({ date: '2026-05-01' }), now)).toBe('11 days ago');
    expect(examLabel(exam({ done: true }), now)).toBe('Done');
  });

  it('picks the soonest exam that has not happened', () => {
    const list = [
      exam({ title: 'past', date: '2026-05-01' }),
      exam({ title: 'later', date: '2026-06-01' }),
      exam({ title: 'soon', date: '2026-05-18' }),
      exam({ title: 'finished', date: '2026-05-15', done: true }),
    ];
    expect(nextExam(list, now)?.title).toBe('soon');
    expect(nextExam([], now)).toBeNull();
  });

  it('counts revision both ways', () => {
    const progress = revisionProgress(
      exam({
        revision: [
          { id: '1', text: 'Cells', done: true },
          { id: '2', text: 'Enzymes', done: false },
        ],
      }),
    );
    expect(progress).toEqual({ done: 1, total: 2, fraction: 0.5 });
    expect(revisionProgress(exam({}))).toEqual({ done: 0, total: 0, fraction: 0 });
  });
});

describe('timetable', () => {
  const slots: Slot[] = [
    { id: 'a', weekday: 0, subject: 'Maths', start: '16:00', end: '17:30' },
    { id: 'b', weekday: 0, subject: 'Biology', start: '09:00', end: '10:00' },
    { id: 'c', weekday: 2, subject: 'English', start: '18:00', end: '19:00' },
  ];

  it('works out slot lengths', () => {
    expect(minutesBetween('16:00', '17:30')).toBe(90);
    expect(minutesBetween('17:00', '17:00')).toBe(0);
    expect(minutesBetween('18:00', '17:00')).toBe(0);
  });

  it('sums the day and the week', () => {
    expect(plannedMinutes(slots, 0)).toBe(150);
    expect(plannedMinutes(slots, 1)).toBe(0);
    expect(weekPlannedMinutes(slots)).toBe(210);
  });

  it('knows what is scheduled right now', () => {
    const monday = new Date(2026, 4, 11, 16, 30); // Monday 16:30
    expect(slotNow(slots, monday)?.subject).toBe('Maths');
    expect(slotNow(slots, new Date(2026, 4, 11, 12, 0))).toBeNull();
  });
});

describe('notes', () => {
  const notes: StudyNote[] = [
    { id: '1', subject: 'Biology', body: 'Mitochondria is the powerhouse', createdAt: '2026-05-02T10:00:00.000Z' },
    { id: '2', subject: 'Maths', body: 'Chain rule practice', createdAt: '2026-05-03T10:00:00.000Z' },
  ];

  it('searches the body and the subject', () => {
    expect(searchNotes(notes, 'powerhouse').map((n) => n.id)).toEqual(['1']);
    expect(searchNotes(notes, 'maths').map((n) => n.id)).toEqual(['2']);
    expect(searchNotes(notes, 'zzz')).toEqual([]);
  });

  it('filters by subject and sorts newest first', () => {
    expect(searchNotes(notes, '', 'Biology').map((n) => n.id)).toEqual(['1']);
    expect(searchNotes(notes, '').map((n) => n.id)).toEqual(['2', '1']);
  });
});

describe('study analytics', () => {
  const entry = (over: Partial<Entry>): Entry => ({
    id: Math.random().toString(36),
    kind: 'study',
    title: over.title ?? 'Maths',
    date: over.date ?? new Date(2026, 4, 12, 9).toISOString(),
    minutes: over.minutes ?? 30,
    ...over,
  });

  it('splits the week by subject with shares', () => {
    const split = subjectBreakdown([
      entry({ title: 'Maths', minutes: 60 }),
      entry({ title: 'Maths', minutes: 30 }),
      entry({ title: 'Biology', minutes: 30 }),
      { id: 'w', kind: 'workout', title: 'Running', date: '2026-05-12T10:00:00.000Z', minutes: 20 },
    ]);
    expect(split[0]).toMatchObject({ subject: 'Maths', minutes: 90, sessions: 2 });
    expect(split[0].share).toBeCloseTo(0.75);
    expect(split[1].subject).toBe('Biology');
  });

  it('shades the heatmap against her own busiest day', () => {
    const heat = heatmap([entry({ minutes: 120 }), entry({ date: new Date(2026, 4, 11).toISOString(), minutes: 30 })], 2, now);
    expect(heat).toHaveLength(2);
    expect(heat[0]).toHaveLength(7);
    const levels = heat.flat().map((c) => c.level);
    expect(Math.max(...levels)).toBe(4);
    expect(levels.filter((l) => l === 0).length).toBeGreaterThan(0);
  });

  it('counts active days, this month and today', () => {
    const entries = [
      entry({ date: new Date(2026, 4, 12, 8).toISOString() }),
      entry({ date: new Date(2026, 4, 11, 8).toISOString() }),
      entry({ date: new Date(2026, 3, 30, 8).toISOString() }),
    ];
    expect(consistency(entries, 28, now)).toBe(3); // all three fall inside the 28-day window
    expect(monthMinutes(entries, now)).toBe(60);
  });
});

describe('pomodoro', () => {
  it('puts a long break every cycle', () => {
    const p = { focus: 25, break: 5, longBreak: 15, cycles: 4 };
    expect(breakFor(p, 0)).toBe(5);
    expect(breakFor(p, 2)).toBe(5);
    expect(breakFor(p, 3)).toBe(15);
    expect(breakFor(p, 7)).toBe(15);
  });

  it('fills the ring exactly once, and marks the current preset', () => {
    expect(blockFraction(0, 25)).toBe(0);
    expect(blockFraction(25 * 60_000, 25)).toBe(1);
    expect(blockFraction(60 * 60_000, 25)).toBe(1);
    expect(isPreset({ focus: 50, break: 10, longBreak: 15, cycles: 4 }, 50, 10)).toBe(true);
    expect(isPreset({ focus: 50, break: 10, longBreak: 15, cycles: 4 }, 25, 5)).toBe(false);
  });
});
