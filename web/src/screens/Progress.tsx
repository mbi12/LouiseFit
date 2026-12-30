import { useMemo, useState } from 'react';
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
  WeekBars,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { dayKey, formatDayLabel, formatMinutes, weekdayLong, weekLabel, weekRange } from '../date';
import {
  dayBuckets,
  streaks,
  studyMinutes,
  weekBuckets,
  workoutCount,
  workoutMinutes,
} from '../logic';
import type { Entry } from '../types';
import { monthGrid, movementHistory, recordsFor } from '../training';
import { heaviestSet, totalDistance, totalSets, weeklyTrend } from '../fitness';
import { consistency, heatmap, monthMinutes, subjectBreakdown } from '../study';
import { longLook } from '../longLook';
import { formatMinutes as fmtMin } from '../date';
import { CheckinSheet } from '../components/CheckinSheet';
import { useToast } from '../components/Toast';
import { shareWeekCard, weekCardData } from '../shareCard';
import { HabitSheet } from '../components/HabitSheet';
import { haptic } from '../haptics';
import { MOOD_LABELS, type Habit } from '../types';
import { milestones as milestonesFor, nextUp, unseen } from '../achievements';
import {
  allTime,
  barPercent,
  bestRunOfDays,
  bestStudyMonth,
  habitHistory,
  monthBuckets,
  monthPeak,
} from '../analytics';
import {
  activeHabits,
  checkinDays,
  cycleState,
  habitDoneToday,
  habitLine,
  habitWeek,
  lastSleep,
  moodAverage,
  moodSeries,
  sleepAverage,
  todayCheckin,
  waterLine,
  waterProgress,
  waterToday,
} from '../wellness';

export function ProgressScreen({
  onEditEntry,
  onStart,
}: {
  onEditEntry: (entry: Entry) => void;
  /** Where "start something" goes: Progress can open the two places data comes from. */
  onStart?: (tab: 'study' | 'sports') => void;
}) {
  const {
    entries,
    settings,
    checkins,
    habits,
    assignments,
    exams,
    notes,
    addWater,
    toggleHabit,
    markMilestonesSeen,
  } = useStore();
  const [weekOffset, setWeekOffset] = useState(0);
  const [calOffset, setCalOffset] = useState(0);
  const [checkinSheet, setCheckinSheet] = useState(false);
  const [habitSheet, setHabitSheet] = useState<{ open: boolean; habit?: Habit }>({ open: false });

  const range = weekRange(weekOffset);
  const buckets = useMemo(() => dayBuckets(entries, range.start), [entries, range.start]);

  const weekStudy = studyMinutes(entries, range);
  const weekWorkouts = workoutCount(entries, range);
  const weekMove = workoutMinutes(entries, range);
  const weekTarget = settings.dailyStudyGoal * 7;
  const activeDays = buckets.filter((b) => b.studyMin > 0 || b.workouts > 0).length;
  const left = Math.max(0, weekTarget - weekStudy);
  const completion = weekTarget > 0 ? Math.min(1, weekStudy / weekTarget) : 0;

  const sessions = entries
    .filter((e) => {
      const t = new Date(e.date).getTime();
      return t >= range.start.getTime() && t < range.end.getTime();
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Momentum is deliberately not tied to the week arrows: it is the long view.
  const run = streaks(entries);
  const eightWeeks = weekBuckets(entries, 8);
  const allStudy = entries.reduce((n, e) => (e.kind === 'study' ? n + (e.minutes ?? 0) : n), 0);
  const allWorkouts = entries.filter((e) => e.kind === 'workout').length;

  const bests = useMemo(() => recordsFor(entries), [entries]);
  const weekSubjects = useMemo(
    () =>
      subjectBreakdown(entries, (e) => {
        const t = new Date(e.date).getTime();
        return t >= range.start.getTime() && t < range.end.getTime();
      }),
    [entries, range.start, range.end],
  );
  const heat = useMemo(() => heatmap(entries, 10), [entries]);
  const today = useMemo(() => new Date(), []);
  const checkin = todayCheckin(checkins, today);
  const glasses = waterToday(checkins, today);
  const moodDays = useMemo(() => moodSeries(checkins, 14, today), [checkins, today]);
  const moodAvg = moodAverage(checkins, 14, today);
  const sleepAvg = sleepAverage(checkins, 14, today);
  const slept = lastSleep(checkins, today);
  const checkinCount = checkinDays(checkins, 14, today);
  const myHabits = activeHabits(habits);
  const cycle = cycleState(settings.cycle, today);
  const months = useMemo(() => monthBuckets(entries, checkins, 6, today), [entries, checkins, today]);
  const bestMonth = bestStudyMonth(months);
  const totals = useMemo(() => allTime(entries), [entries]);
  const bestRun = useMemo(() => bestRunOfDays(entries), [entries]);
  const since = useMemo(() => longLook(entries, today), [entries, today]);
  const myMilestones = useMemo(
    () =>
      milestonesFor({
        entries,
        assignments,
        exams,
        notes,
        habits,
        checkins,
        waterGoal: settings.waterGoal,
      }, today),
    [entries, assignments, exams, notes, habits, checkins, settings.waterGoal],
  );
  const earnedlist = myMilestones.filter((m) => m.earned);
  const soon = nextUp(myMilestones, 3);
  const fresh = unseen(myMilestones, settings.seenMilestones);
  const chartPeak = monthPeak(months);
  const sincePeak = Math.max(1, ...(since?.weeks.map((w) => w.minutes) ?? [0]));
  const monthStudy = monthMinutes(entries);
  // Before anything is logged, six of these sections could only say "nothing yet
  // here". They are held back until they have something real to show; the card at
  // the top says where they went.
  const hasLog = entries.length > 0;

  const notify = useToast();
  const [sharing, setSharing] = useState(false);
  // Only this week counts: a card with seven empty bars is not worth sending.
  const week = useMemo(() => weekCardData(entries), [entries]);
  const hasWeek = week.activeDays > 0;

  const shareWeek = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const result = await shareWeekCard(week);
      if (result === 'shared') notify('Shared');
      else if (result === 'saved') notify('Saved — it is in your downloads');
      else notify('Could not make the picture');
    } finally {
      setSharing(false);
    }
  };
  const studyDays = consistency(entries, 28);
  const movements = useMemo(() => movementHistory(entries), [entries]);
  const weightTrend = useMemo(() => weeklyTrend(entries, 8, heaviestSet), [entries]);
  const distanceTrend = useMemo(() => weeklyTrend(entries, 8, totalDistance), [entries]);
  const setsTrend = useMemo(() => weeklyTrend(entries, 8, totalSets), [entries]);
  const hasWeightTrend = weightTrend.some((p) => p.value > 0);
  const hasDistanceTrend = distanceTrend.some((p) => p.value > 0);
  const hasSetsTrend = setsTrend.some((p) => p.value > 0);
  const bestRows = [
    { key: 'weight', label: 'Heaviest set', icon: 'dumbbell' as const, unit: ' kg', best: bests.weight },
    { key: 'reps', label: 'Most reps in a set', icon: 'bolt' as const, unit: '', best: bests.reps },
    { key: 'distance', label: 'Furthest distance', icon: 'flag' as const, unit: ' km', best: bests.distance },
    { key: 'duration', label: 'Longest session', icon: 'timer' as const, unit: ' min', best: bests.duration },
  ];
  const hasBest = bestRows.some((r) => r.best !== null);

  const calBase = new Date(new Date().getFullYear(), new Date().getMonth() + calOffset, 1);
  const grid = monthGrid({
    year: calBase.getFullYear(),
    month: calBase.getMonth(),
    entries,
    plan: settings.plan,
    routines: settings.routines,
  });

  const dayFormatter = (d: Date) =>
    d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <>
      <Section>
        {hasWeek && (
          <Card>
            <div className="row-between">
              <span className="hero__eyebrow">Your week, as a picture</span>
              <Icon name="sparkle" size={18} />
            </div>
            <p className="tiny">
              Focus, workouts and the run you are on, drawn onto one card you can send to anyone.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={shareWeek}
              disabled={sharing}
              aria-busy={sharing}
            >
              {sharing ? 'Making it…' : 'Share my week'}
            </button>
          </Card>
        )}
        {entries.length === 0 && (
          <Card tone="peach">
            <div className="row-between">
              <span className="hero__eyebrow">Starting point</span>
              <Icon name="sparkle" size={18} />
            </div>
            <p className="wellness__line">
              Nothing is logged yet, so the study and training figures here are honestly zero. One
              session is enough to start the week's numbers, the streak and the calendar — and to
              bring in personal bests, training trends, your subject split and the day-by-day
              breakdown, which stay out of the way until there is something to put in them.
            </p>
            {onStart && (
              <div className="btn-row" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => onStart('study')}
                >
                  <Icon name="book" size={17} />
                  Start studying
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => onStart('sports')}
                >
                  <Icon name="dumbbell" size={17} />
                  Start training
                </button>
              </div>
            )}
          </Card>
        )}

        <Card>
          <div className="week">
            <button
              type="button"
              className="week__btn"
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label="Previous week"
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <div className="week__meta">
              <span className="week__label">{weekLabel(weekOffset)}</span>
              <span className="week__range">
                {dayFormatter(range.start)} – {dayFormatter(new Date(range.end.getTime() - 1))}
              </span>
            </div>
            <button
              type="button"
              className="week__btn"
              onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
              disabled={weekOffset >= 0}
              aria-label="Next week"
            >
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
        </Card>

        {/* The two figures she came for, above the fold and in colour, rather than
            three screens down under the wellness cards. */}
        <div className="grid-2">
          <Mini
            tone="lavender"
            icon="book"
            label="Study"
            value={formatMinutes(weekStudy)}
            hint={`${activeDays} active ${activeDays === 1 ? 'day' : 'days'}`}
          />
          <Mini
            tone="pink"
            icon="dumbbell"
            label="Workouts"
            value={String(weekWorkouts)}
            hint={weekMove > 0 ? `${weekMove} min moved` : 'Sets and reps'}
          />
        </div>
      </Section>

      <Section title="Today">
        <Card>
          <div className="row-between">
            <span className="field__label">How today felt</span>
            <span className="tiny">
              {checkinCount > 0 ? `${checkinCount} of the last 14 days` : 'nothing yet'}
            </span>
          </div>
          <p className="wellness__line">
            {checkin
              ? [
                  checkin.mood ? `Mood: ${MOOD_LABELS[checkin.mood].toLowerCase()}` : null,
                  typeof checkin.sleepHours === 'number' ? `${checkin.sleepHours} h asleep` : null,
                  checkin.note ? `“${checkin.note}”` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : 'Where you are today, in as few taps as you like.'}
          </p>
          <button
            type="button"
            className="btn btn--secondary btn--block"
            onClick={() => setCheckinSheet(true)}
          >
            <Icon name="check" size={17} />
            {checkin ? 'Update today' : 'Check in'}
          </button>

          <div className="row-between" style={{ marginTop: 14 }}>
            <span className="field__label">Water</span>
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
              onClick={() => {
                addWater(-1);
                haptic('light');
              }}
              aria-label="Remove a glass"
              disabled={glasses === 0}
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
          <div className="meter" aria-hidden="true">
            <span
              className="meter__fill"
              style={{ width: `${Math.round(waterProgress(glasses, settings.waterGoal) * 100)}%` }}
            />
          </div>
        </Card>
      </Section>

      {(checkins.length > 0 || settings.cycle.enabled) && (
        <Section title="Mood and sleep">
          <Card flat>
            <span className="field__label">Last 14 days</span>
            <div className="mood-row" role="img" aria-label="Mood for the last fourteen days">
              {moodDays.map((d) => (
                <span
                  key={d.key}
                  className={`mood-dot${d.mood ? ` mood-dot--${d.mood}` : ''}`}
                  title={`${d.date.toDateString()}: ${d.mood ? MOOD_LABELS[d.mood] : 'no check-in'}`}
                />
              ))}
            </div>
            <p className="tiny">
              {moodAvg === null && sleepAvg === null
                ? 'Check in a few days and the shape of your weeks shows up here — no scores, no targets.'
                : [
                    moodAvg !== null ? `Mood ${moodAvg.toFixed(1)} of 5 on average` : null,
                    slept !== null ? `last night ${slept} h` : null,
                    sleepAvg !== null ? `${sleepAvg.toFixed(1)} h a night` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
            {settings.cycle.enabled && (
              <p className="tiny">
                {cycle
                  ? `Day ${cycle.day} of your cycle · next expected in ${cycle.daysUntil} days, by your own ${cycle.length}-day length.`
                  : 'Add the first day of your last period in Profile and the day count appears here.'}
              </p>
            )}
          </Card>
        </Section>
      )}

      <Section
        title="Habits"
        action={
          <button
            type="button"
            className="section__action"
            onClick={() => setHabitSheet({ open: true })}
          >
            + New
          </button>
        }
      >
        {myHabits.length === 0 ? (
          <Card>
            <Empty
              icon="sparkle"
              title="No habits yet"
              body="Sleep, water, a walk, ten minutes of stretching. Add one and tick it on the days you do it — there is no streak to lose."
              action={
                <button
                  type="button"
                  className="btn btn--secondary btn--block"
                  onClick={() => setHabitSheet({ open: true })}
                >
                  Add a habit
                </button>
              }
            />
          </Card>
        ) : (
          <div className="habit-list">
            {myHabits.map((h) => {
              const week = habitWeek(h, today);
              const doneToday = habitDoneToday(h, today);
              return (
                <div className={`habit${week.met ? ' habit--met' : ''}`} key={h.id}>
                  <div className="habit__head">
                    <button
                      type="button"
                      className="habit__name"
                      onClick={() => setHabitSheet({ open: true, habit: h })}
                      aria-label={`Edit habit ${h.name}`}
                    >
                      {h.name}
                      <span className="habit__meta">{habitLine(h, today)}</span>
                    </button>
                    <button
                      type="button"
                      className={`habit__tick${doneToday ? ' habit__tick--on' : ''}`}
                      aria-pressed={doneToday}
                      aria-label={`${doneToday ? 'Untick' : 'Tick'} ${h.name} today`}
                      onClick={() => {
                        toggleHabit(h.id, dayKey(today));
                        haptic(doneToday ? 'light' : 'medium');
                      }}
                    >
                      <Icon name="check" size={17} />
                    </button>
                  </div>
                  <div className="habit__days" role="group" aria-label={`${h.name} this week`}>
                    {week.days.map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        className={`habit__day${d.done ? ' habit__day--done' : ''}${
                          d.ahead ? ' habit__day--ahead' : ''
                        }`}
                        aria-label={`${d.date.toDateString()}${d.done ? ', done' : ''}`}
                        aria-pressed={d.done}
                        disabled={d.ahead}
                        onClick={() => {
                          toggleHabit(h.id, d.key);
                          haptic('light');
                        }}
                      >
                        {d.date.getDate()}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Milestones">
        {fresh.length > 0 && (
          <Card tone="accent">
            <div className="row-between">
              <span className="hero__eyebrow">New</span>
              <Icon name="sparkle" size={18} />
            </div>
            <p className="wellness__line">
              {fresh.map((m) => m.title).join(' · ')} — earned from what you actually did.
            </p>
            <button
              type="button"
              className="btn btn--secondary btn--block"
              onClick={() => {
                markMilestonesSeen(fresh.map((m) => m.id));
                haptic('light');
              }}
            >
              Noted
            </button>
          </Card>
        )}

        <Card flat>
          <div className="row-between">
            <span className="field__label">Reached</span>
            <span className="tiny">
              {earnedlist.length} of {myMilestones.length}
            </span>
          </div>
          <div className="meter" aria-hidden="true" style={{ marginTop: 8 }}>
            <span
              className="meter__fill"
              style={{ width: `${Math.round((earnedlist.length / myMilestones.length) * 100)}%` }}
            />
          </div>
          <p className="tiny">
            Worked out from your log every time you open this, so nothing is awarded twice and
            nothing is awarded for nothing.
          </p>
        </Card>

        {earnedlist.length > 0 ? (
          <Group>
            {earnedlist.map((m) => (
              <Row
                key={m.id}
                icon={m.group === 'study' ? 'book' : m.group === 'training' ? 'dumbbell' : 'sparkle'}
                tone={m.group === 'study' ? 'lavender' : m.group === 'training' ? 'pink' : 'accent'}
                title={m.title}
                sub={
                  m.earnedAt
                    ? `${m.sub} · ${formatDayLabel(new Date(m.earnedAt))}`
                    : m.sub
                }
                value="Earned"
                valueTone="pink"
              />
            ))}
          </Group>
        ) : (
          <Card>
            <Empty
              icon="sparkle"
              title="Nothing reached yet"
              body="The first session, the first workout, a full week — they appear here as they happen."
            />
          </Card>
        )}

        {soon.length > 0 && (
          <Card flat>
            <span className="field__label">Closest</span>
            {soon.map((m) => (
              <div key={m.id} className="soon">
                <div className="row-between">
                  <span className="soon__title">{m.title}</span>
                  <span className="tiny">
                    {m.value} / {m.target}
                  </span>
                </div>
                <div className="meter" style={{ marginTop: 6 }}>
                  <span
                    className="meter__fill"
                    style={{ width: `${Math.round((m.value / m.target) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="tiny">Nothing here expires. It will still be waiting next month.</p>
          </Card>
        )}
      </Section>

      {hasLog && (
        <Section title="Personal bests">
          {hasBest ? (
            <Group>
              {bestRows.map((r) =>
                r.best ? (
                  <Row
                    key={r.key}
                    icon={r.icon}
                    tone="pink"
                    title={r.label}
                    sub={`${r.best.title} · ${formatDayLabel(new Date(r.best.date))}`}
                    value={`${Math.round(r.best.value * 10) / 10}${r.unit}`}
                    valueTone="pink"
                  />
                ) : (
                  <Row key={r.key} icon={r.icon} title={r.label} value="—" />
                ),
              )}
            </Group>
          ) : (
            <Card>
              <Empty
                icon="bolt"
                title="No bests yet"
                body="Log a workout with a weight or a distance and your personal bests start here — they update the moment you beat one."
              />
            </Card>
          )}
        </Section>
      )}

      {movements.length > 0 && (
        <Section title="Movements">
          <Group>
            {movements.map((m) => (
              <Row
                key={m.name}
                icon="dumbbell"
                tone="pink"
                title={m.name}
                sub={`${m.sessions} ${m.sessions === 1 ? 'session' : 'sessions'} · last ${formatDayLabel(
                  new Date(m.lastDate),
                )}${m.bestWeightKg ? ` · best ${m.bestWeightKg} kg` : ''}`}
                value={`${m.lastSets} × ${m.lastReps}${
                  m.lastWeightKg ? ` · ${m.lastWeightKg} kg` : ''
                }`}
                valueTone="pink"
              />
            ))}
          </Group>
          <p className="tiny">
            Taken from sessions started from a routine, where each movement is ticked off on its
            own. Sessions logged by hand record totals, not movements.
          </p>
        </Section>
      )}

      {hasLog && (
        <Section title="Training trends">
          {hasWeightTrend || hasDistanceTrend || hasSetsTrend ? (
            <Card flat>
              {hasWeightTrend && (
                <>
                  <span className="field__label">Heaviest set · last 8 weeks</span>
                  <WeekBars
                    label="Heaviest working weight per week, last eight weeks"
                    unit="kg"
                    data={weightTrend}
                  />
                </>
              )}
              {hasSetsTrend && (
                <>
                  <span className="field__label" style={{ marginTop: 12 }}>
                    Sets logged · last 8 weeks
                  </span>
                  <WeekBars label="Sets logged per week, last eight weeks" unit="sets" data={setsTrend} />
                </>
              )}
              {hasDistanceTrend && (
                <>
                  <span className="field__label" style={{ marginTop: 12 }}>
                    Distance · last 8 weeks
                  </span>
                  <WeekBars
                    label="Kilometres per week, last eight weeks"
                    unit="km"
                    data={distanceTrend}
                  />
                </>
              )}
              <p className="tiny" style={{ marginTop: 6 }}>
                Weight bars are the heaviest set in each week, not an average — one good set is the
                thing worth seeing.
              </p>
            </Card>
          ) : (
            <Card>
              <Empty
                icon="chart"
                title="No trends yet"
                body="Add a weight, a distance or some sets to a workout and the last eight weeks appear here."
              />
            </Card>
          )}
        </Section>
      )}

      <Section title="Momentum">
        <div className="grid-2">
          <Mini
            tone="accent"
            icon="bolt"
            label="Streak"
            value={`${run.current}`}
            hint={
              run.current > 1
                ? `${run.current === 1 ? 'day' : 'days'} in a row`
                : 'log something today'
            }
          />
          <Mini
            tone="lavender"
            icon="target"
            label="Best run"
            value={`${run.best}`}
            hint="days in a row"
          />
        </div>
        <Card flat>
          <span className="field__label">Study minutes · last 8 weeks</span>
          <WeekBars
            label="Study minutes per week, last eight weeks"
            data={eightWeeks.map((w) => ({
              label: w.label,
              value: w.value,
              isToday: w.isToday,
            }))}
          />
          <p className="tiny" style={{ marginTop: 6 }}>
            All time: {formatMinutes(allStudy)} studied · {allWorkouts}{' '}
            {allWorkouts === 1 ? 'workout' : 'workouts'} logged
          </p>
        </Card>
      </Section>

      <Section title="Training calendar">
        <Card flat>
          <div className="cal__head">
            <button
              type="button"
              className="week__btn"
              onClick={() => setCalOffset((m) => m - 1)}
              aria-label="Previous month"
            >
              <Icon name="chevronLeft" size={18} />
            </button>
            <span className="cal__label">{grid.label}</span>
            <button
              type="button"
              className="week__btn"
              onClick={() => setCalOffset((m) => Math.min(0, m + 1))}
              disabled={calOffset >= 0}
              aria-label="Next month"
            >
              <Icon name="chevronRight" size={18} />
            </button>
          </div>

          <div className="cal__dow" aria-hidden="true">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={`${d}-${i}`}>{d}</span>
            ))}
          </div>

          <div className="cal" role="grid" aria-label={`Training calendar, ${grid.label}`}>
            {grid.weeks.map((week, wi) => (
              <div className="cal__row" role="row" key={wi}>
                {week.map((cell) => (
                  <div
                    role="gridcell"
                    key={cell.date.toISOString()}
                    className={`cal__cell${cell.inMonth ? '' : ' cal__cell--out'}${
                      cell.isToday ? ' cal__cell--today' : ''
                    }${cell.planned ? ' cal__cell--planned' : ''}`}
                    title={`${cell.date.toDateString()}${cell.planned ? ` · planned: ${cell.planned}` : ''}${
                      cell.trained ? ' · trained' : ''
                    }${cell.studied ? ' · studied' : ''}`}
                  >
                    <span className="cal__num">{cell.date.getDate()}</span>
                    <span className="cal__dots" aria-hidden="true">
                      {cell.trained && <i className="cal__dot cal__dot--train" />}
                      {cell.studied && <i className="cal__dot cal__dot--study" />}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="cal__legend">
            <span className="cal__key">
              <i className="cal__dot cal__dot--train" /> Trained
            </span>
            <span className="cal__key">
              <i className="cal__dot cal__dot--study" /> Studied
            </span>
            <span className="cal__key">
              <i className="cal__ring" /> Planned
            </span>
          </div>
          {settings.routines.length === 0 && (
            <p className="tiny">Add a routine in Sports and its days show here as planned.</p>
          )}
        </Card>
      </Section>

      {hasLog && (
        <Section title="Study by subject">
          {weekSubjects.length === 0 ? (
            <Card>
              <Empty
                icon="book"
                title="No study this week"
                body="Log a session and the split between your subjects appears here."
              />
            </Card>
          ) : (
            <Card>
              <div className="donut">
                <Donut
                  size={112}
                  thickness={16}
                  centerValue={formatMinutes(weekStudy)}
                  centerLabel="Studied"
                  segments={weekSubjects.map((s) => ({
                    value: s.minutes,
                    color: `var(--subject-${settings.subjectInfo[s.subject]?.color ?? 'blush'})`,
                  }))}
                />
                <Legend
                  items={weekSubjects.slice(0, 5).map((s) => ({
                    color: `var(--subject-${settings.subjectInfo[s.subject]?.color ?? 'blush'})`,
                    name: s.subject,
                    value: formatMinutes(s.minutes),
                  }))}
                />
              </div>
              <p className="tiny">
                {monthStudy > 0
                  ? `${fmtMin(monthStudy)} studied this month · ${studyDays} of the last 28 days had a session.`
                  : 'Colours come from each subject — set them in Study → Subjects.'}
              </p>
            </Card>
          )}
        </Section>
      )}

      <Section title="Consistency">
        <Card flat>
          <span className="field__label">Last 10 weeks</span>
          <div className="heat" role="img" aria-label="Study heatmap for the last ten weeks">
            {heat.map((week, wi) => (
              <div className="heat__col" key={wi}>
                {week.map((day) => (
                  <span
                    key={day.date.toISOString()}
                    className={`heat__cell heat__cell--${day.level}`}
                    title={`${day.date.toDateString()}: ${day.minutes} min`}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="cal__legend">
            <span className="cal__key">
              <i className="heat__cell heat__cell--0" /> Nothing
            </span>
            <span className="cal__key">
              <i className="heat__cell heat__cell--2" /> Some
            </span>
            <span className="cal__key">
              <i className="heat__cell heat__cell--4" /> A lot
            </span>
          </div>
          <p className="tiny">
            Shade is relative to your own busiest day, not to a target.
          </p>
        </Card>
      </Section>

      <Section title="Long view">
        {since && (
          <Card flat>
            <div className="row-between">
              <span className="field__label">Every week since you started</span>
              <span className="tiny">{since.weeks.length} {since.weeks.length === 1 ? 'week' : 'weeks'}</span>
            </div>
            <div
              className="since__bars"
              role="img"
              aria-label={`Study minutes for each week since ${since.firstLabel}`}
            >
              {since.weeks.map((week) => (
                <span
                  key={week.start}
                  className={`since__bar${week.minutes > 0 ? '' : ' since__bar--quiet'}`}
                  style={{ height: `${Math.max(6, barPercent(week.minutes, sincePeak))}%` }}
                  title={`Week of ${week.label}: ${week.minutes > 0 ? formatMinutes(week.minutes) : 'nothing logged'}`}
                />
              ))}
            </div>
            <p className="tiny">
              You started on {since.firstLabel} — {since.days} {since.days === 1 ? 'day' : 'days'} ago.{' '}
              {since.best
                ? `Your biggest week so far was the week of ${since.best.label}, at ${formatMinutes(since.best.minutes)}.`
                : 'No week has any study in it yet.'}
            </p>
          </Card>
        )}

        <Card flat>
          <div className="row-between">
            <span className="field__label">Last six months</span>
            <span className="tiny">
              {totals.studyMinutes > 0
                ? `${formatMinutes(totals.studyMinutes)} studied in all`
                : 'nothing logged yet'}
            </span>
          </div>
          <div className="months" role="img" aria-label="Study minutes and workouts for the last six months">
            {months.map((m) => (
              <div className="months__col" key={m.key}>
                <div className="months__bars">
                  <span
                    className="months__bar months__bar--study"
                    style={{ height: `${barPercent(m.studyMinutes, chartPeak)}%` }}
                    title={`${m.label}: ${formatMinutes(m.studyMinutes)} studied`}
                  />
                  <span
                    className="months__bar months__bar--move"
                    style={{
                      height: `${barPercent(m.moveMinutes, chartPeak)}%`,
                    }}
                    title={`${m.label}: ${m.workouts} workouts, ${formatMinutes(m.moveMinutes)}`}
                  />
                </div>
                <span className="months__label">{m.label}</span>
              </div>
            ))}
          </div>
          <div className="cal__legend">
            <span className="cal__key">
              <i className="dot dot--study" /> Study
            </span>
            <span className="cal__key">
              <i className="dot dot--move" /> Training
            </span>
          </div>
          <p className="tiny">
            {bestMonth
              ? `Your biggest study month so far is ${bestMonth.label}, at ${formatMinutes(bestMonth.studyMinutes)}.`
              : 'No month has any study in it yet.'}
          </p>
        </Card>

        <Group>
          <Row
            icon="book"
            tone="lavender"
            title="Every study session"
            value={totals.studyMinutes > 0 ? formatMinutes(totals.studyMinutes) : 'None yet'}
          />
          <Row
            icon="dumbbell"
            tone="pink"
            title="Every workout"
            value={totals.workouts > 0 ? `${totals.workouts}` : 'None yet'}
          />
          <Row
            icon="timer"
            tone="accent"
            title="Every hour moved"
            value={totals.moveMinutes > 0 ? formatMinutes(totals.moveMinutes) : 'None yet'}
          />
          <Row
            icon="target"
            tone="muted"
            title="Days with something logged"
            value={`${totals.activeDays}`}
          />
          <Row
            icon="bolt"
            tone="lavender"
            title="Longest run of days"
            value={bestRun > 0 ? `${bestRun}` : '—'}
          />
          {totals.distanceKm > 0 && (
            <Row
              icon="flag"
              tone="accent"
              title="Distance covered"
              value={`${Math.round(totals.distanceKm * 10) / 10} km`}
            />
          )}
          {myHabits.length > 0 && (
            <Row
              icon="sparkle"
              tone="pink"
              title="Habit weeks met"
              value={`${myHabits.reduce((total, h) => total + habitHistory(h).weeksMet, 0)}`}
            />
          )}
        </Group>
        <p className="tiny">
          {totals.firstEntry
            ? `Everything here starts on ${formatDayLabel(new Date(totals.firstEntry))}.`
            : 'Log one session and the totals start from there.'}
        </p>
      </Section>

      <Section title="Balance">
        <Card>
          <div className="donut">
            <Donut
              size={112}
              thickness={16}
              centerValue={`${Math.round(completion * 100)}%`}
              centerLabel="Target"
              segments={[
                { value: weekStudy, color: 'var(--accent)' },
                { value: weekMove, color: 'var(--lavender)' },
                { value: left, color: 'var(--pink)' },
              ]}
            />
            <Legend
              items={[
                { color: 'var(--accent)', name: 'Study', value: formatMinutes(weekStudy) },
                {
                  color: 'var(--lavender)',
                  name: 'Training',
                  value: `${weekWorkouts}×`,
                },
                { color: 'var(--pink)', name: 'Left', value: formatMinutes(left) },
              ]}
            />
          </div>
          <p className="tiny">
            Target is your daily goal × 7. Every figure is calculated from the date on each
            entry — nothing here is hard-coded.
          </p>
        </Card>
      </Section>

      <Section title="Daily study">
        <Card flat>
          <WeekBars
            data={buckets.map((b) => ({ label: b.label, value: b.studyMin, isToday: b.isToday }))}
          />
        </Card>
      </Section>

      {hasLog && (
        <Section title="Day by day">
          {activeDays === 0 ? (
            <Card>
              <Empty
                icon="calendar"
                title="Nothing recorded this week"
                body="Log a study session or a workout and the breakdown appears here."
              />
            </Card>
          ) : (
            <Group>
              {buckets
                .filter((b) => b.studyMin > 0 || b.workouts > 0)
                .map((b) => {
                  const bits: string[] = [];
                  if (b.studyMin > 0) bits.push(`${b.studyMin} min`);
                  if (b.workouts > 0)
                    bits.push(`${b.workouts} ${b.workouts === 1 ? 'workout' : 'workouts'}`);
                  return (
                    <Row
                      key={b.date.toISOString()}
                      icon="calendar"
                      tone={b.isToday ? 'accent' : 'muted'}
                      title={`${weekdayLong(b.date)}${b.isToday ? ' · today' : ''}`}
                      sub={formatDayLabel(b.date)}
                      value={bits.join(' · ')}
                    />
                  );
                })}
            </Group>
          )}
        </Section>
      )}

      {hasLog && (
        <Section title="Sessions">
          {sessions.length === 0 ? (
            <Card>
              <Empty
                icon="flag"
                title="No sessions in this week"
                body="Use the arrows above to move between weeks."
              />
            </Card>
          ) : (
            <Group>
              {sessions.map((e) => (
                <Row
                  key={e.id}
                  icon={e.kind === 'study' ? 'book' : 'dumbbell'}
                  tone={e.kind === 'study' ? 'lavender' : 'pink'}
                  title={e.title}
                  sub={formatDayLabel(new Date(e.date))}
                  value={e.kind === 'study' ? `${e.minutes ?? 0} min` : 'Workout'}
                  chevron
                  onClick={() => onEditEntry(e)}
                  ariaLabel={`Edit ${e.title}`}
                />
              ))}
            </Group>
          )}
        </Section>
      )}

      {checkinSheet && <CheckinSheet onClose={() => setCheckinSheet(false)} />}
      {habitSheet.open && (
        <HabitSheet habit={habitSheet.habit} onClose={() => setHabitSheet({ open: false })} />
      )}
    </>
  );
}
