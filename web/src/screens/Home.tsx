import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import {
  Card,
  Donut,
  Empty,
  Group,
  Legend,
  Mini,
  Row,
  Section,
  WeekStrip,
} from '../components/ui';
import { Icon } from '../components/Icon';
import type { TabKey } from '../components/TabBar';
import { dayKey, dayRange, formatDayLabel, formatMinutes, formatShortDate, formatTimeOfDay, startOfWeek, weekdayShort, weekRange } from '../date';
import {
  dayBuckets,
  goalFraction,
  recentEntries,
  streaks,
  studyMinutes,
  workoutCount,
  workoutMinutes,
} from '../logic';
import type { Entry } from '../types';
import { Celebration } from '../components/Celebration';
import { useAppReady } from '../ready';
import { markCelebrated, shouldCelebrate } from '../celebration';
import { plannedRoutine } from '../training';
import { dailyLine } from '../daily';
import { dueLabel, dueSoon, examLabel, nextExam, revisionProgress, todaySlots } from '../study';
import { HabitSheet } from '../components/HabitSheet';
import { haptic } from '../haptics';
import {
  activeHabits,
  habitDoneToday,
  openHabits,
  waterLine,
  waterToday,
} from '../wellness';
import { QuickAdd } from '../components/QuickAdd';

export function HomeScreen({
  onNavigate,
  onEditEntry,
}: {
  onNavigate: (tab: TabKey) => void;
  onEditEntry: (entry: Entry) => void;
}) {
  const {
    entries,
    settings,
    assignments,
    exams,
    slots,
    checkins,
    habits,
    addWater,
    toggleHabit,
  } = useStore();
  const cards = settings.dashboard;
  const today = new Date();
  const todayRange = dayRange(today);
  const week = weekRange(0, today);

  const todayStudy = studyMinutes(entries, todayRange);
  const todayWorkouts = workoutCount(entries, todayRange);
  const todayMove = workoutMinutes(entries, todayRange);
  const weekStudy = studyMinutes(entries, week);
  const weekWorkouts = workoutCount(entries, week);
  const recent = recentEntries(entries, 4);

  const goal = settings.dailyStudyGoal;
  const fraction = goalFraction(todayStudy, goal);
  const remaining = Math.max(0, goal - todayStudy);
  const run = streaks(entries, today);
  const planToday = plannedRoutine(settings.plan, settings.routines, today);
  // Two streaks, because ten minutes of reading and a workout are not the same
  // habit, and one should not carry the other.
  const studyRun = streaks(
    entries.filter((e) => e.kind === 'study'),
    today,
  );
  const trainRun = streaks(
    entries.filter((e) => e.kind === 'workout'),
    today,
  );
  const [quickAdd, setQuickAdd] = useState(false);
  const [habitSheet, setHabitSheet] = useState(false);
  const glasses = waterToday(checkins, today);
  const myHabits = activeHabits(habits);
  const openToday = openHabits(habits, today);
  const due = dueSoon(assignments, 3);
  const exam = nextExam(exams);
  const todaysSlots = todaySlots(slots, today);
  const who = settings.name.trim();
  const initial = (who || 'L').slice(0, 1).toUpperCase();

  const note =
    todayStudy === 0
      ? `Goal is ${formatMinutes(goal)} today — a short session still counts.`
      : remaining === 0
        ? 'Goal reached. Anything more is a bonus.'
        : `${formatMinutes(remaining)} left of today's goal.`;

  const strip = useMemo(() => {
    const buckets = dayBuckets(entries, startOfWeek(today), today);
    return buckets.map((b) => ({
      letter: weekdayShort(b.date).slice(0, 1),
      num: b.date.getDate(),
      isToday: b.isToday,
      marked: b.studyMin > 0 || b.workouts > 0,
    }));
  }, [entries, today]);

  const monthLabel = today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  // Once a day, when the goal is met — including the moment she crosses it here,
  // and again when she comes back to Home having done it somewhere else.
  const [party, setParty] = useState(false);
  const ready = useAppReady();
  useEffect(() => {
    // Behind the splash she would never see it, so it waits its turn.
    if (!ready || !shouldCelebrate(todayStudy, goal)) return;
    markCelebrated();
    setParty(true);
  }, [ready, todayStudy, goal]);

  return (
    <>
      {party && <Celebration onDone={() => setParty(false)} />}
      {/* The greeting itself is the page title in the header; repeating it here
          would say the same thing twice. This is the avatar she does not have a
          photo for yet, the date, and the day's line. */}
      <div className="home-hello">
        <span className="home-hello__avatar" aria-hidden="true">
          {settings.avatar ? (
            <img src={settings.avatar} alt="" className="avatar__img" />
          ) : who ? (
            initial
          ) : (
            <Icon name="sparkle" size={18} />
          )}
        </span>
        <div className="home-hello__body">
          <span className="home-hello__date">{formatShortDate(today)}</span>
          {cards.motivation &&
            (settings.letter?.trim() && settings.showLetter ? (
              <p className="home-hello__line home-hello__line--letter">{settings.letter.trim()}</p>
            ) : (
              <p className="home-hello__line">{dailyLine(today)}</p>
            ))}
          {!who && (
            <button
              type="button"
              className="home-hello__add"
              onClick={() => onNavigate('profile')}
            >
              Add your name
            </button>
          )}
        </div>
      </div>
      <Section>
        <Card tone="accent">
          <div className="row-between">
            <span className="hero__eyebrow">
              {formatShortDate(today)} &middot; Today&rsquo;s focus
            </span>
            <Icon name="bolt" size={20} strokeWidth={2} />
          </div>
          <div className="hero__row">
            <div className="hero__meta">
              <span className="hero__value">{formatMinutes(todayStudy)}</span>
              <p className="hero__note">{note}</p>
            </div>
          </div>
          <div className="bar" aria-hidden="true">
            <div className="bar__fill" style={{ width: `${Math.round(fraction * 100)}%` }} />
          </div>
          <span className="tiny">
            {Math.round(fraction * 100)}% of your daily goal
            {run.current > 1 ? ` · ${run.current} days in a row` : ''}
          </span>
        </Card>
      </Section>

      <Section>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate('study')}
          >
            <Icon name="play" size={17} />
            Start focus
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => onNavigate('sports')}
          >
            <Icon name="dumbbell" size={17} />
            Log workout
          </button>
        </div>
      </Section>

      {cards.plan && planToday && (
        <Section title="Today's plan">
          <Group>
            <Row
              icon="dumbbell"
              tone="accent"
              title={planToday.name}
              sub={
                todayWorkouts > 0
                  ? `Done today · ${planToday.activity}`
                  : `${planToday.activity} · not started`
              }
              value={todayWorkouts > 0 ? 'Done' : 'Open'}
              valueTone="pink"
              chevron
              onClick={() => onNavigate('sports')}
              ariaLabel={`Open today's planned routine, ${planToday.name}`}
            />
          </Group>
        </Section>
      )}

      {cards.weekStrip && (
        <Section>
          <Card flat>
            <WeekStrip monthLabel={monthLabel} days={strip} />
          </Card>
        </Section>
      )}

      {cards.streaks && (
        <Section title="Streaks">
          <div className="grid-2">
            <Mini
              tone="lavender"
              icon="book"
              label="Study"
              value={`${studyRun.current}`}
              hint={`best ${studyRun.best} · ${studyRun.current === 1 ? 'day' : 'days'} in a row`}
            />
            <Mini
              tone="accent"
              icon="bolt"
              label="Training"
              value={`${trainRun.current}`}
              hint={`best ${trainRun.best} · ${trainRun.current === 1 ? 'day' : 'days'} in a row`}
            />
          </div>
        </Section>
      )}

      {cards.weekTotals && (
        <Section title="This week">
          <div className="grid-2">
            <Mini
              tone="pink"
              icon="book"
              label="Focus"
              value={formatMinutes(weekStudy)}
              hint={`${todayStudy} min today`}
            />
            <Mini
              tone="lavender"
              icon="dumbbell"
              label="Workouts"
              value={String(weekWorkouts)}
              hint={`${todayWorkouts} today`}
            />
          </div>
        </Section>
      )}

      <Section title="Today">
        <Card>
          <div className="donut">
            <Donut
              size={104}
              thickness={15}
              centerValue={`${Math.round(fraction * 100)}%`}
              centerLabel="Goal"
              segments={[
                { value: todayStudy, color: 'var(--accent)' },
                { value: todayMove * 0.5, color: 'var(--lavender)' },
                { value: Math.max(0, remaining), color: 'var(--pink)' },
              ]}
            />
            <Legend
              items={[
                { color: 'var(--accent)', name: 'Study', value: formatMinutes(todayStudy) },
                { color: 'var(--lavender)', name: 'Training', value: `${todayWorkouts}` },
                { color: 'var(--pink)', name: 'Left', value: formatMinutes(remaining) },
              ]}
            />
          </div>
          <p className="tiny">
            {todayStudy === 0 && todayWorkouts === 0
              ? 'Nothing logged yet today — start with ten minutes.'
              : 'Study counts toward your goal; training is tracked on its own.'}
          </p>
        </Card>
      </Section>

      {cards.water && (
        <Section title="Water">
          <Card>
            <div className="row-between">
              <span className="field__label">Today</span>
              <span className="tiny">{waterLine(glasses, settings.waterGoal)}</span>
            </div>
            <div className="water" role="group" aria-label="Glasses of water today">
              {Array.from({ length: settings.waterGoal }).map((_, i) => (
                <span
                  key={i}
                  className={`water__glass${i < glasses ? ' water__glass--full' : ''}`}
                  aria-hidden="true"
                />
              ))}
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--secondary"
                aria-label="Remove a glass"
                disabled={glasses === 0}
                onClick={() => {
                  addWater(-1);
                  haptic('light');
                }}
              >
                <Icon name="minus" size={16} />
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  addWater(1);
                  haptic('light');
                }}
              >
                <Icon name="plus" size={16} />
                A glass
              </button>
            </div>
          </Card>
        </Section>
      )}

      {cards.habits && myHabits.length > 0 && (
        <Section
          title="Habits"
          action={
            <button type="button" className="section__action" onClick={() => setHabitSheet(true)}>
              + New
            </button>
          }
        >
          <Group>
            {openToday.length === 0 ? (
              <Row
                icon="check"
                tone="accent"
                title="All done for today"
                sub={`${myHabits.filter((h) => habitDoneToday(h, today)).length} of ${myHabits.length} ticked`}
              />
            ) : (
              openToday.map((h) => (
                <Row
                  key={h.id}
                  icon="sparkle"
                  tone="lavender"
                  title={h.name}
                  sub="Tap to tick it"
                  value="Tick"
                  valueTone="pink"
                  onClick={() => {
                    toggleHabit(h.id, dayKey(today));
                    haptic('medium');
                  }}
                  ariaLabel={`Tick ${h.name} today`}
                />
              ))
            )}
          </Group>
        </Section>
      )}

      {cards.studyPlan && todaysSlots.length > 0 && (
        <Section title="Today's study">
          <Group>
            {todaysSlots.map((s) => (
              <Row
                key={s.id}
                icon="clock"
                tone="lavender"
                title={s.subject}
                sub={`${s.start}–${s.end}`}
                value="Scheduled"
                valueTone="lavender"
              />
            ))}
          </Group>
        </Section>
      )}

      {cards.assignments && due.length > 0 && (
        <Section title="Due soon">
          <Group>
            {due.map((a) => (
              <Row
                key={a.id}
                icon="flag"
                tone="accent"
                title={a.title}
                sub={`${a.subject} · ${dueLabel(a, today)}`}
                value={a.priority === 'high' ? 'High' : undefined}
                valueTone="pink"
                chevron
                onClick={() => onNavigate('study')}
                ariaLabel={`Open ${a.title} in Study`}
              />
            ))}
          </Group>
        </Section>
      )}

      {cards.exams && exam && (
        <Section title="Next exam">
          <Group>
            <Row
              icon="calendar"
              tone="peach"
              title={exam.title}
              sub={`${exam.subject} · ${exam.date}${
                exam.revision.length > 0
                  ? ` · revision ${revisionProgress(exam).done}/${revisionProgress(exam).total}`
                  : ''
              }`}
              value={examLabel(exam, today)}
              valueTone="pink"
              chevron
              onClick={() => onNavigate('study')}
              ariaLabel={`Open exam ${exam.title} in Study`}
            />
          </Group>
        </Section>
      )}

      {cards.recent && (
      <Section
        title="Recent activity"
        action={
          <button type="button" className="section__action" onClick={() => setQuickAdd(true)}>
            + Quick add
          </button>
        }
      >
        {recent.length === 0 ? (
          <Card>
            <Empty
              title="Nothing logged yet"
              body="Your study sessions and workouts will appear here once you log your first one."
            />
          </Card>
        ) : (
          <Group>
            {recent.map((e) => (
              <Row
                key={e.id}
                icon={e.kind === 'study' ? 'book' : 'dumbbell'}
                tone={e.kind === 'study' ? 'lavender' : 'pink'}
                title={e.title}
                sub={`${formatDayLabel(new Date(e.date))} · ${formatTimeOfDay(e.date)}`}
                value={e.kind === 'study' ? `${e.minutes ?? 0} min` : 'Logged'}
                chevron
                onClick={() => onEditEntry(e)}
                ariaLabel={`Edit ${e.title}, ${formatDayLabel(new Date(e.date))}`}
              />
            ))}
          </Group>
        )}
      </Section>
      )}

      {quickAdd && <QuickAdd onClose={() => setQuickAdd(false)} />}
      {habitSheet && <HabitSheet onClose={() => setHabitSheet(false)} />}
    </>
  );
}
