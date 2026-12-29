/**
 * Milestones, worked out from the log every time rather than stored — so nothing
 * is ever awarded for something she did not do, and deleting an entry takes its
 * badge away with it.
 *
 * They are deliberately not a ladder of points: each one is a plain statement of
 * something that happened, and there is no penalty for not reaching the next one.
 */

import type { Assignment, Checkin, Entry, Exam, Habit, StudyNote } from './types';
import { habitWeek, parseDay } from './wellness';

export type MilestoneGroup = 'study' | 'training' | 'everyday';

export interface Milestone {
  id: string;
  group: MilestoneGroup;
  title: string;
  /** What it took, in her words. */
  sub: string;
  /** Where she is now, never above the target. */
  value: number;
  target: number;
  earned: boolean;
  /** When she reached it, for the ones that can be dated from real entries. */
  earnedAt?: string;
}

export interface MilestoneInput {
  entries: Entry[];
  assignments: Assignment[];
  exams: Exam[];
  notes: StudyNote[];
  habits: Habit[];
  checkins: Checkin[];
  /** Her water goal, so "a full day of water" means her own number. */
  waterGoal: number;
}

/** The sorted dates of entries of one kind, for dating a milestone honestly. */
function datesOf(entries: Entry[], kind?: 'study' | 'workout'): string[] {
  return entries
    .filter((e) => (kind ? e.kind === kind : true))
    .map((e) => e.date)
    .filter((d) => !Number.isNaN(new Date(d).getTime()))
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
}

function sum(entries: Entry[], kind: 'study' | 'workout', pick: (e: Entry) => number): number {
  return entries.filter((e) => e.kind === kind).reduce((total, e) => total + pick(e), 0);
}

function make(
  meta: Omit<Milestone, 'value' | 'earned' | 'earnedAt'>,
  value: number,
  earnedAt?: string,
): Milestone {
  const capped = Math.max(0, Math.min(meta.target, Math.round(value)));
  return {
    ...meta,
    value: capped,
    earned: capped >= meta.target,
    ...(capped >= meta.target && earnedAt ? { earnedAt } : {}),
  };
}

/** Every milestone, earned or not, in the order they are shown. */
export function milestones(input: MilestoneInput, now: Date = new Date()): Milestone[] {
  const { entries, assignments, exams, notes, habits, checkins, waterGoal } = input;

  const studyEntries = datesOf(entries, 'study');
  const workouts = datesOf(entries, 'workout');
  const allEntries = datesOf(entries);
  const studyMinutes = sum(entries, 'study', (e) => e.minutes ?? 0);
  const moveMinutes = sum(entries, 'workout', (e) => e.minutes ?? 0);

  const doneAssignments = assignments
    .filter((a) => a.status === 'done')
    .map((a) => a.doneAt ?? a.createdAt)
    .sort();
  const doneExams = exams.filter((e) => e.done);
  const habitWeeksMet = habits.reduce((total, h) => total + (habitWeek(h, now).met ? 1 : 0), 0);
  const fullWaterDays = checkins.filter((c) => (c.water ?? 0) >= Math.max(1, waterGoal)).length;

  const nth = (list: string[], n: number) => (list.length >= n ? list[n - 1] : undefined);

  return [
    make(
      {
        id: 'first-session',
        group: 'study',
        title: 'First session',
        sub: 'One study session logged',
        target: 1,
      },
      studyEntries.length,
      nth(studyEntries, 1),
    ),
    make(
      {
        id: 'ten-sessions',
        group: 'study',
        title: 'Ten sessions',
        sub: 'Ten study sessions logged',
        target: 10,
      },
      studyEntries.length,
      nth(studyEntries, 10),
    ),
    make(
      {
        id: 'five-hours',
        group: 'study',
        title: 'Five hours focused',
        sub: 'Five hours of study in total',
        target: 300,
      },
      studyMinutes,
      studyEntries.length > 0 ? studyEntries[studyEntries.length - 1] : undefined,
    ),
    make(
      {
        id: 'twenty-hours',
        group: 'study',
        title: 'Twenty hours focused',
        sub: 'Twenty hours of study in total',
        target: 1200,
      },
      studyMinutes,
      studyEntries.length > 0 ? studyEntries[studyEntries.length - 1] : undefined,
    ),
    make(
      {
        id: 'first-note',
        group: 'study',
        title: 'First note',
        sub: 'Something written down to keep',
        target: 1,
      },
      notes.length,
      notes.length > 0 ? notes[notes.length - 1].createdAt : undefined,
    ),
    make(
      {
        id: 'first-assignment',
        group: 'study',
        title: 'Handed in',
        sub: 'One assignment finished',
        target: 1,
      },
      doneAssignments.length,
      nth(doneAssignments, 1),
    ),
    make(
      {
        id: 'ten-assignments',
        group: 'study',
        title: 'Ten handed in',
        sub: 'Ten assignments finished',
        target: 10,
      },
      doneAssignments.length,
      nth(doneAssignments, 10),
    ),
    make(
      {
        id: 'exam-done',
        group: 'study',
        title: 'Exam behind you',
        sub: 'One exam marked as over',
        target: 1,
      },
      doneExams.length,
      doneExams.length > 0 ? doneExams[0].date : undefined,
    ),

    make(
      {
        id: 'first-workout',
        group: 'training',
        title: 'First workout',
        sub: 'One workout logged',
        target: 1,
      },
      workouts.length,
      nth(workouts, 1),
    ),
    make(
      {
        id: 'ten-workouts',
        group: 'training',
        title: 'Ten workouts',
        sub: 'Ten workouts logged',
        target: 10,
      },
      workouts.length,
      nth(workouts, 10),
    ),
    make(
      {
        id: 'fifty-workouts',
        group: 'training',
        title: 'Fifty workouts',
        sub: 'Fifty workouts logged',
        target: 50,
      },
      workouts.length,
      nth(workouts, 50),
    ),
    make(
      {
        id: 'ten-hours-moving',
        group: 'training',
        title: 'Ten hours moving',
        sub: 'Ten hours of training in total',
        target: 600,
      },
      moveMinutes,
      workouts.length > 0 ? workouts[workouts.length - 1] : undefined,
    ),
    make(
      {
        id: 'marathon',
        group: 'training',
        title: 'Forty-two kilometres',
        sub: 'A marathon of distance, in your own sessions',
        target: 42,
      },
      sum(entries, 'workout', (e) => e.distanceKm ?? 0),
      workouts.length > 0 ? workouts[workouts.length - 1] : undefined,
    ),

    make(
      {
        id: 'seven-active-days',
        group: 'everyday',
        title: 'Seven days in a row',
        sub: 'A full week with something logged every day',
        target: 7,
      },
      longestRun(allEntries),
      undefined,
    ),
    make(
      {
        id: 'first-checkin',
        group: 'everyday',
        title: 'First check-in',
        sub: 'One day written down',
        target: 1,
      },
      checkins.length,
      checkins.length > 0 ? [...checkins].sort((a, b) => (a.date < b.date ? -1 : 1))[0].date : undefined,
    ),
    make(
      {
        id: 'ten-checkins',
        group: 'everyday',
        title: 'Ten check-ins',
        sub: 'Ten days written down',
        target: 10,
      },
      checkins.length,
    ),
    make(
      {
        id: 'full-water',
        group: 'everyday',
        title: 'A full day of water',
        sub: 'Your whole water goal on one day',
        target: 1,
      },
      fullWaterDays,
    ),
    make(
      {
        id: 'habit-week',
        group: 'everyday',
        title: 'A habit kept',
        sub: 'One habit reaching its days in a week',
        target: 1,
      },
      habitWeeksMet,
    ),
  ];
}

/** Longest run of consecutive days with anything logged, ever. */
function longestRun(keys: string[]): number {
  if (keys.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < keys.length; i += 1) {
    const prev = parseDay(keys[i - 1].slice(0, 10));
    const here = parseDay(keys[i].slice(0, 10));
    if (!prev || !here) continue;
    const gap = Math.round((here.getTime() - prev.getTime()) / 86_400_000);
    run = gap === 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

export function earned(milestones: Milestone[]): Milestone[] {
  return milestones.filter((m) => m.earned);
}

/** The unearned ones she is closest to, as "how far along" rather than a goal. */
export function nextUp(list: Milestone[], count = 3): Milestone[] {
  return list
    .filter((m) => !m.earned)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, count);
}

/** Earned but never acknowledged, so the app can say so once. */
export function unseen(list: Milestone[], seen: string[]): Milestone[] {
  const known = new Set(seen);
  return list.filter((m) => m.earned && !known.has(m.id));
}
