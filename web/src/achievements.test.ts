import { describe, expect, it } from 'vitest';
import type { Assignment, Checkin, Entry, Exam, Habit, StudyNote } from './types';
import { earned, milestones, nextUp, unseen } from './achievements';

const now = new Date(2026, 4, 13, 12); // Wed 13 May 2026

const day = (offset: number, hour = 12) => new Date(2026, 4, 13 + offset, hour).toISOString();

const study = (offset: number, minutes: number, id = `${offset}-${minutes}`): Entry => ({
  id,
  kind: 'study',
  title: 'Maths',
  date: day(offset),
  minutes,
});

const workout = (offset: number, over: Partial<Entry> = {}): Entry => ({
  id: `w${offset}`,
  kind: 'workout',
  title: 'Running',
  date: day(offset),
  minutes: 30,
  ...over,
});

const base = {
  entries: [] as Entry[],
  assignments: [] as Assignment[],
  exams: [] as Exam[],
  notes: [] as StudyNote[],
  habits: [] as Habit[],
  checkins: [] as Checkin[],
  waterGoal: 8,
};

const find = (list: ReturnType<typeof milestones>, id: string) => {
  const m = list.find((x) => x.id === id);
  if (!m) throw new Error(`no milestone ${id}`);
  return m;
};

describe('milestones', () => {
  it('awards nothing when nothing has happened', () => {
    const list = milestones(base);
    expect(earned(list)).toEqual([]);
    expect(list.every((m) => m.value === 0)).toBe(true);
    expect(find(list, 'first-session').earned).toBe(false);
  });

  it('counts real entries and dates the moment it was reached', () => {
    const list = milestones({ ...base, entries: [study(0, 30), study(1, 40)] }, now);
    const first = find(list, 'first-session');
    expect(first.earned).toBe(true);
    // The first session earned it, not the second.
    expect(first.earnedAt).toBe(day(0));
  });

  it('stops counting at the target instead of overshooting', () => {
    const list = milestones({
      ...base,
      entries: Array.from({ length: 14 }, (_, i) => study(i, 20)),
    });
    expect(find(list, 'ten-sessions')).toMatchObject({ value: 10, target: 10, earned: true });
    expect(find(list, 'twenty-hours').value).toBe(280);
  });

  it('adds up minutes rather than sessions', () => {
    const list = milestones({ ...base, entries: [study(0, 200), study(1, 120)] });
    expect(find(list, 'five-hours')).toMatchObject({ value: 300, earned: true });
  });

  it('counts training, distance and the ten hour mark separately', () => {
    const entries = [
      workout(0, { minutes: 45, distanceKm: 5 }),
      workout(1, { minutes: 30, distanceKm: 5.5 }),
      workout(2, { minutes: 600 }),
    ];
    const list = milestones({ ...base, entries });
    expect(find(list, 'first-workout').earned).toBe(true);
    expect(find(list, 'ten-hours-moving')).toMatchObject({ value: 600, earned: true });
    expect(find(list, 'marathon')).toMatchObject({ value: 11, earned: false });
  });

  it('reads assignments, notes and exams from where they actually are', () => {
    const assignments: Assignment[] = [
      {
        id: 'a1',
        title: 'Lab report',
        subject: 'Biology',
        due: day(2),
        priority: 'normal',
        status: 'done',
        createdAt: day(-3),
        doneAt: day(1),
      },
      {
        id: 'a2',
        title: 'Essay',
        subject: 'English',
        due: day(2),
        priority: 'normal',
        status: 'todo',
        createdAt: day(-1),
      },
    ];
    const notes: StudyNote[] = [
      { id: 'n1', subject: 'Biology', body: 'Cells', createdAt: day(0) },
    ];
    const exams: Exam[] = [
      { id: 'e1', title: 'Paper 1', subject: 'Biology', date: '2026-05-05', revision: [], done: true },
      { id: 'e2', title: 'Paper 2', subject: 'Biology', date: '2026-06-01', revision: [], done: false },
    ];
    const list = milestones({ ...base, assignments, notes, exams });
    expect(find(list, 'first-assignment')).toMatchObject({ earned: true, earnedAt: day(1) });
    expect(find(list, 'ten-assignments').earned).toBe(false);
    expect(find(list, 'first-note').earned).toBe(true);
    expect(find(list, 'exam-done').earned).toBe(true);
  });

  it('uses her own water goal rather than a number I picked', () => {
    const checkins: Checkin[] = [
      { id: '2026-05-12', date: '2026-05-12', water: 6, createdAt: day(-1) },
    ];
    expect(find(milestones({ ...base, checkins, waterGoal: 8 }), 'full-water').earned).toBe(false);
    expect(find(milestones({ ...base, checkins, waterGoal: 6 }), 'full-water').earned).toBe(true);
  });

  it('only counts a habit week she actually reached', () => {
    const partial: Habit = {
      id: 'h1',
      name: 'Stretch',
      perWeek: 4,
      ticks: ['2026-05-11', '2026-05-12'],
      createdAt: day(-10),
    };
    const met: Habit = { ...partial, id: 'h2', ticks: ['2026-05-11', '2026-05-12', '2026-05-13', '2026-05-14'] };
    expect(find(milestones({ ...base, habits: [partial] }, now), 'habit-week').earned).toBe(false);
    expect(find(milestones({ ...base, habits: [met] }, now), 'habit-week').earned).toBe(true);
  });

  it('needs seven days in a row, not seven entries', () => {
    const sevenDays = Array.from({ length: 7 }, (_, i) => study(i - 6, 20, `s${i}`));
    expect(find(milestones({ ...base, entries: sevenDays }), 'seven-active-days').earned).toBe(true);

    const broken = [study(0, 20), study(2, 20), study(4, 20), study(6, 20), study(8, 20), study(10, 20), study(12, 20)];
    expect(find(milestones({ ...base, entries: broken }), 'seven-active-days').earned).toBe(false);
  });
});

describe('what to show', () => {
  const list = milestones({
    ...base,
    entries: [study(0, 30), study(1, 30), workout(2), workout(3), workout(4)],
  });

  it('offers the three nearest, and never one already earned', () => {
    const soon = nextUp(list, 3);
    expect(soon).toHaveLength(3);
    expect(soon.every((m) => !m.earned)).toBe(true);
    // Closest by share of the way there: a five-day run of seven is nearer than
    // two of ten sessions.
    expect(soon[0].id).toBe('seven-active-days');
  });

  it('lists what she has not been told about yet', () => {
    const fresh = unseen(list, []);
    expect(fresh.map((m) => m.id).sort()).toEqual(
      ['first-session', 'first-workout', 'five-hours'].filter((id) =>
        earned(list).some((m) => m.id === id),
      ),
    );
    expect(unseen(list, ['first-session', 'first-workout', 'five-hours'])).toEqual([]);
  });
});
