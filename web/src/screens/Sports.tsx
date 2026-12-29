import { useMemo, useState } from 'react';
import { useStore } from '../store';
import {
  Card,
  Empty,
  Group,
  Mini,
  ProgressRing,
  Row,
  Section,
  Segmented,
  Sheet,
  Stepper,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  formatClock,
  formatDayLabel,
  formatTimeOfDay,
  isSameDay,
  localStamp,
  weekRange,
} from '../date';
import { formatPace, summaryLine, workoutCount, workoutMinutes } from '../logic';
import {
  activityMode,
  activityOptions,
  PLAN_DAYS,
  type Entry,
  type PlanDay,
  type Routine,
  type WorkoutMode,
} from '../types';
import { RoutineSheet } from '../components/RoutineSheet';
import { ExerciseLibrary } from '../components/ExerciseLibrary';
import {
  beaten,
  lastPerformance,
  nextTarget,
  plannedRoutine,
  recordsFor,
  routineSummary,
  routineSets,
} from '../training';
import { estimateCalories, goalProgress } from '../fitness';
import { haptic } from '../haptics';
import { prompt, sessionLabel } from '../motivation';

export function SportsScreen({ onEditEntry }: { onEditEntry: (entry: Entry) => void }) {
  const {
    entries,
    addEntry,
    settings,
    addActivity,
    workout,
    workoutMs,
    restLeft,
    startWorkout,
    startRoutine,
    pauseWorkout,
    resumeWorkout,
    addSet,
    skipRest,
    discardWorkout,
    finishWorkout,
    setPlanDay,
    currentMove,
    nextMove,
    setMoveWeight,
    setMoveReps,
    skipMove,
  } = useStore();
  const notify = useToast();

  const activities = activityOptions(settings.activities);
  const [activity, setActivity] = useState<string>(activities[0]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMode, setNewMode] = useState<WorkoutMode>('cardio');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(12);
  const [minutes, setMinutes] = useState(30);
  const [distance, setDistance] = useState('');
  const [notes, setNotes] = useState('');
  const [when, setWhen] = useState(() => localStamp(new Date()));
  const [goalSets, setGoalSets] = useState(3);
  const [liveWeight, setLiveWeight] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; routine?: Routine }>({ open: false });
  const [library, setLibrary] = useState(false);
  const [summary, setSummary] = useState<{ entry: Entry; gains: string[] } | null>(null);

  const mode = activityMode(activity, settings.activities);
  const live = workout.startedAt !== null || workout.accumulatedMs > 0 || workout.setsDone > 0;
  const liveMinutes = Math.floor(workoutMs / 60_000);
  // A session started from a routine carries its own set target and rest.
  const liveTarget = workout.targetSets || goalSets;
  // Starting from a routine means the session walks her through its movements,
  // one at a time, and records each one separately.
  const move = currentMove;
  // Cardio has no sets to tick: only show the chips when there is a target.
  const chipCount = mode === 'strength' ? Math.max(1, liveTarget) : liveTarget;
  const nudge = useMemo(
    () => nextTarget(lastPerformance(entries, activity), mode),
    [entries, activity, mode],
  );
  const todayPlan = plannedRoutine(settings.plan, settings.routines, new Date());
  const bests = useMemo(() => recordsFor(entries), [entries]);
  const trainedToday = entries.some(
    (e) => e.kind === 'workout' && isSameDay(new Date(e.date), new Date()),
  );
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const monthWorkouts = entries.filter(
    (e) => e.kind === 'workout' && new Date(e.date).getTime() >= monthStart.getTime(),
  ).length;

  const week = weekRange(0);
  const weekWorkouts = workoutCount(entries, week);
  const weekMoveMin = workoutMinutes(entries, week);
  const goalWorkouts = goalProgress(weekWorkouts, settings.weeklyWorkouts);
  const goalMinutes = goalProgress(weekMoveMin, settings.weeklyMoveMinutes);
  const history = entries
    .filter((e) => e.kind === 'workout')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  function save() {
    const draft =
      mode === 'cardio'
        ? {
            kind: 'workout' as const,
            title: activity,
            minutes: Number(minutes),
            distanceKm: distance.trim() ? Number(distance) : undefined,
            notes: notes.trim() || undefined,
          }
        : {
            kind: 'workout' as const,
            title: activity,
            sets: Number(sets),
            reps: Number(reps),
            notes: notes.trim() || undefined,
          };
    const stamp = new Date(when);
    if (Number.isNaN(stamp.getTime())) {
      setError('That date and time could not be read.');
      return;
    }
    const err = addEntry(draft, stamp);
    setError(err);
    if (!err) {
      haptic('medium');
      notify(`Saved ${activity}`);
      setNotes('');
      setDistance('');
      setWhen(localStamp(new Date()));
    }
  }

  return (
    <>
      <Section>
        {live ? (
          <Card tone="accent">
            <div className="row-between">
              <span className="hero__eyebrow">Training now</span>
              <span className="timer__state">
                {restLeft !== null && restLeft > 0
                  ? 'Resting'
                  : workout.running
                    ? 'Moving'
                    : 'Paused'}
              </span>
            </div>

            <div className="timer">
              <ProgressRing
                fraction={liveTarget > 0 ? Math.min(1, workout.setsDone / liveTarget) : 0}
                label={formatClock(workoutMs)}
                sub={
                  move
                    ? `${move.name} · set ${Math.min(move.sets + 1, move.targetSets)} of ${move.targetSets}`
                    : sessionLabel(workout.activity, workout.setsDone, liveTarget)
                }
                size={190}
                stroke={13}
              />
            </div>

            {/* The line that talks to her while she trains. */}
            <p className="live__prompt" aria-live="polite">
              {restLeft !== null && restLeft > 0
                ? `${Math.floor(restLeft / 60)}:${String(restLeft % 60).padStart(2, '0')} rest — ${
                    prompt({
                      minutes: liveMinutes,
                      setsDone: workout.setsDone,
                      targetSets: liveTarget,
                      restLeft,
                      name: settings.name,
                    })
                  }`
                : prompt({
                    minutes: liveMinutes,
                    setsDone: workout.setsDone,
                    targetSets: liveTarget,
                    restLeft: null,
                    name: settings.name,
                  })}
            </p>

            {(() => {
              const total = move ? move.targetSets : chipCount;
              const done = move ? move.sets : workout.setsDone;
              if (total <= 0) return null;
              return (
                <div className="chip-row" role="group" aria-label="Set progress">
                  {Array.from({ length: total }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className="chip chip--accent"
                      aria-pressed={i < done}
                      // Only the next set is live: press it, rest, press the next.
                      disabled={i !== done}
                      onClick={() => {
                        // Tapping an unfilled set ticks it off — press a set, rest, repeat.
                        haptic('medium');
                        addSet();
                      }}
                      aria-label={`Set ${i + 1}${i < done ? ' done' : ''}`}
                    >
                      {i < done ? '✓' : i + 1}
                    </button>
                  ))}
                </div>
              );
            })()}

            {move && (
              <div className="live__move">
                <Stepper
                  label={`Reps for ${move.name}`}
                  value={move.reps}
                  onChange={setMoveReps}
                  min={1}
                  max={100}
                />
                {nextMove && <p className="tiny">Next: {nextMove.name}</p>}
                <button
                  type="button"
                  className="btn btn--secondary btn--sm btn--block"
                  onClick={() => {
                    haptic('light');
                    skipMove();
                  }}
                >
                  Skip {move.name}
                </button>
              </div>
            )}

            {mode === 'strength' && (
              <div className="field">
                <label className="field__label" htmlFor="live-weight">
                  {move ? `Weight for ${move.name} in kg` : 'Heaviest set in kg (optional)'}
                </label>
                <input
                  id="live-weight"
                  className="input"
                  inputMode="decimal"
                  placeholder="e.g. 20"
                  value={move ? (move.weightKg ? String(move.weightKg) : '') : liveWeight}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9.]/g, '');
                    if (move) setMoveWeight(raw ? Number(raw) : undefined);
                    else setLiveWeight(raw);
                  }}
                />
              </div>
            )}

            {restLeft !== null && restLeft > 0 && (
              <button
                type="button"
                className="btn btn--secondary btn--block"
                onClick={() => {
                  haptic('light');
                  skipRest();
                }}
              >
                <Icon name="play" size={17} />
                Ready — skip the rest
              </button>
            )}

            {mode === 'cardio' && (
              <div className="field">
                <label className="field__label" htmlFor="live-distance">
                  Distance in km (optional)
                </label>
                <input
                  id="live-distance"
                  className="input"
                  inputMode="decimal"
                  placeholder="e.g. 3.5"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value.replace(/[^0-9.]/g, ''))}
                />
              </div>
            )}

            <div className="timer__actions">
              {workout.running ? (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    haptic('light');
                    pauseWorkout();
                  }}
                >
                  <Icon name="pause" size={17} />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    haptic('light');
                    resumeWorkout();
                  }}
                >
                  <Icon name="play" size={17} />
                  Resume
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  const saved = finishWorkout({
                    reps: mode === 'strength' ? reps : undefined,
                    weightKg:
                      mode === 'strength' && liveWeight.trim() ? Number(liveWeight) : undefined,
                    distanceKm:
                      mode === 'cardio' && distance.trim() ? Number(distance) : undefined,
                  });
                  if (!saved) {
                    haptic('light');
                    setError('Nothing to save yet — give it a minute or a set.');
                    return;
                  }
                  // A personal best is worth saying out loud, once.
                  const gains = beaten(bests, recordsFor([saved, ...entries]));
                  haptic(gains.length > 0 ? 'strong' : 'medium');
                  setSummary({ entry: saved, gains });
                  setDistance('');
                  setNotes('');
                  setLiveWeight('');
                }}
              >
                <Icon name="check" size={17} />
                Finish
              </button>
            </div>

            <button
              type="button"
              className="btn btn--danger btn--sm btn--block"
              onClick={() => {
                discardWorkout();
                haptic('light');
                setError(null);
                notify('Session discarded');
              }}
            >
              Discard session
            </button>
            {error && <p className="error">{error}</p>}
          </Card>
        ) : (
        <Card>
          <div className="row-between">
            <span className="hero__eyebrow" >Log a workout</span>
            <span className="tiny">{mode === 'cardio' ? 'Cardio' : 'Strength'}</span>
          </div>

          <div className="chip-row" role="group" aria-label="Activity">
            {activities.map((a) => (
              <button
                key={a}
                type="button"
                className="chip chip--accent"
                aria-pressed={activity === a}
                onClick={() => {
                  setActivity(a);
                  setError(null);
                }}
              >
                {a}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              aria-pressed={adding}
              onClick={() => {
                setAdding((v) => !v);
                setError(null);
              }}
            >
              {adding ? 'Cancel' : '+ Yours'}
            </button>
          </div>

          {adding && (
            <div className="stack" style={{ gap: 10, padding: '4px 0 2px' }}>
              <div className="field">
                <label className="field__label" htmlFor="new-activity">
                  What do you call it?
                </label>
                <input
                  id="new-activity"
                  className="input"
                  placeholder="e.g. Hockey"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={30}
                />
              </div>
              <Segmented
                label="How do you log it?"
                value={newMode}
                options={[
                  { value: 'cardio', label: 'Time' },
                  { value: 'strength', label: 'Sets' },
                ]}
                onChange={(v) => setNewMode(v as WorkoutMode)}
              />
              <button
                type="button"
                className="btn btn--secondary btn--block"
                onClick={() => {
                  const name = newName.trim();
                  if (!name) {
                    setError('Give it a name first.');
                    return;
                  }
                  addActivity(name, newMode);
                  setActivity(name);
                  setNewName('');
                  setAdding(false);
                  setError(null);
                  haptic('light');
                }}
              >
                Add to my activities
              </button>
            </div>
          )}

          {mode === 'strength' ? (
            <>
              <Stepper label="Sets / rounds" value={sets} onChange={setSets} min={1} max={50} />
              <Stepper label="Reps / count" value={reps} onChange={setReps} min={1} max={200} step={2} />
            </>
          ) : (
            <>
              <Stepper
                label="Duration"
                value={minutes}
                onChange={setMinutes}
                min={5}
                max={300}
                step={5}
                format={(v) => `${v} min`}
              />
              <div className="field">
                <label className="field__label" htmlFor="distance">
                  Distance in km (optional)
                </label>
                <input
                  id="distance"
                  className="input"
                  inputMode="decimal"
                  placeholder="e.g. 3.5"
                  value={distance}
                  onChange={(e) => setDistance(e.target.value.replace(/[^0-9.]/g, ''))}
                />
              </div>
            </>
          )}

          <div className="field">
            <label className="field__label" htmlFor="sports-when">
              When
            </label>
            <input
              id="sports-when"
              className="input"
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="notes">
              Notes (optional)
            </label>
            <input
              id="notes"
              className="input"
              placeholder="How did it feel?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={140}
            />
          </div>

          {error && <p className="error">{error}</p>}

          <button type="button" className="btn btn--primary btn--block" onClick={save}>
            <Icon name="check" size={18} />
            Save workout
          </button>

          <button
            type="button"
            className="btn btn--secondary btn--block"
            onClick={() => setLibrary(true)}
          >
            <Icon name="book" size={16} />
            Exercise library
          </button>

          <button
            type="button"
            className="btn btn--secondary btn--block"
            onClick={() => {
              haptic('medium');
              setError(null);
              setGoalSets(mode === 'strength' ? sets : 0);
              startWorkout(activity);
            }}
          >
            <Icon name="play" size={18} />
            Start a live session
          </button>
          <p className="timer__hint">
            The clock runs from the moment you start, keeps counting with the phone locked, and
            talks you through it — set by set, with a rest timer between.
          </p>
          {nudge && <p className="timer__hint timer__hint--nudge">{nudge}</p>}
        </Card>
        )}
      </Section>

      {todayPlan && (
        <Section>
          <Card flat>
            <p className="tiny">
              Planned today: {todayPlan.name}
              {trainedToday ? ' — done.' : ' · start it whenever you are ready.'}
            </p>
          </Card>
        </Section>
      )}

      <Section
        title="Your routines"
        action={
          settings.routines.length > 0 ? (
            <button type="button" className="section__action" onClick={() => setSheet({ open: true })}>
              + New
            </button>
          ) : undefined
        }
      >
        {settings.routines.length === 0 ? (
          <Card flat>
            <Empty
              icon="dumbbell"
              title="No routines yet"
              body="Save the session you keep repeating — its moves, sets, weight and rest — and start it in one tap next time."
              action={
                <button
                  type="button"
                  className="btn btn--secondary btn--block"
                  onClick={() => setSheet({ open: true })}
                >
                  Build a routine
                </button>
              }
            />
          </Card>
        ) : (
          <>
            <div className="chip-row" role="group" aria-label="Start a routine">
              {settings.routines.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="chip chip--accent"
                  onClick={() => {
                    haptic('medium');
                    setGoalSets(routineSets(r) || 0);
                    startRoutine(r);
                    notify(`Started ${r.name}`);
                  }}
                >
                  <Icon name="play" size={13} />
                  {r.name}
                </button>
              ))}
            </div>
            <Group>
              {settings.routines.map((r) => (
                <Row
                  key={r.id}
                  icon="dumbbell"
                  tone="accent"
                  title={r.name}
                  sub={`${r.activity} · ${routineSummary(r)}`}
                  value={Object.values(settings.plan).includes(r.id) ? 'Planned' : undefined}
                  valueTone="lavender"
                  chevron
                  onClick={() => setSheet({ open: true, routine: r })}
                  ariaLabel={`Edit routine ${r.name}`}
                />
              ))}
            </Group>
            <Card flat>
              <span className="field__label">This week&rsquo;s plan</span>
              <p className="tiny">
                Put a routine on the days you mean to train. Rest is a real answer, and the calendar
                in Progress fills from this.
              </p>
              <div className="plan">
                {PLAN_DAYS.map((day, i) => (
                  <label className="plan__row" key={day}>
                    <span className="plan__day">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}
                    </span>
                    <select
                      className="input input--sm"
                      value={settings.plan[day] ?? ''}
                      onChange={(e) => {
                        setPlanDay(day as PlanDay, e.target.value || null);
                        haptic('light');
                      }}
                      aria-label={`Routine for ${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}`}
                    >
                      <option value="">Rest</option>
                      {settings.routines.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </Card>
          </>
        )}
      </Section>

      <Section title="This week">
        <div className="grid-2">
          <Mini
            tone="accent"
            icon="dumbbell"
            label="Workouts"
            value={String(weekWorkouts)}
            hint={
              settings.weeklyWorkouts > 0
                ? goalWorkouts.met
                  ? `goal ${settings.weeklyWorkouts} · met`
                  : `of ${settings.weeklyWorkouts}`
                : 'Sessions logged'
            }
          />
          <Mini
            tone="peach"
            icon="timer"
            label="Minutes moved"
            value={String(weekMoveMin)}
            hint={settings.weeklyMoveMinutes > 0 ? `goal ${settings.weeklyMoveMinutes}` : 'Cardio only'}
          />
        </div>
        <Card flat>
          <span className="field__label">Against your goals</span>
          <div className="goal">
            <div className="row-between">
              <span className="tiny">Workouts</span>
              <span className="tiny">
                {goalWorkouts.done} / {goalWorkouts.target}
              </span>
            </div>
            <div className="bar" aria-hidden="true">
              <div
                className="bar__fill"
                style={{ width: `${Math.round(goalWorkouts.fraction * 100)}%` }}
              />
            </div>
          </div>
          <div className="goal">
            <div className="row-between">
              <span className="tiny">Minutes moving</span>
              <span className="tiny">
                {goalMinutes.done} / {goalMinutes.target}
              </span>
            </div>
            <div className="bar" aria-hidden="true">
              <div
                className="bar__fill"
                style={{ width: `${Math.round(goalMinutes.fraction * 100)}%` }}
              />
            </div>
          </div>
          <p className="tiny" style={{ marginTop: 8 }}>
            {monthWorkouts} {monthWorkouts === 1 ? 'workout' : 'workouts'} this month. These goals are
            yours to set in Profile.
          </p>
        </Card>
      </Section>

      <Section title="Workout history">
        {history.length === 0 ? (
          <Card>
            <Empty
              icon="dumbbell"
              title="No workouts yet"
              body="Pick an activity above and save your first session."
            />
          </Card>
        ) : (
          <Group>
            {history.map((e) => (
              <Row
                key={e.id}
                icon="dumbbell"
                title={e.title}
                sub={`${formatDayLabel(new Date(e.date))} · ${formatTimeOfDay(e.date)}${
                  e.distanceKm && e.minutes ? ` · ${formatPace(e.minutes, e.distanceKm)}` : ''
                }${e.notes ? ` · ${e.notes}` : ''}`}
                value={summaryLine(e)}
                valueTone="pink"
                chevron
                onClick={() => onEditEntry(e)}
                ariaLabel={`Edit ${e.title} workout`}
              />
            ))}
          </Group>
        )}
      </Section>
      {sheet.open && <RoutineSheet routine={sheet.routine} onClose={() => setSheet({ open: false })} />}
      {library && <ExerciseLibrary onClose={() => setLibrary(false)} />}
      {summary && (
        <Sheet title="Session saved" onClose={() => setSummary(null)}>
          <div className="summary">
            <span className="summary__value">{summary.entry.minutes ?? summary.entry.sets ?? 0}</span>
            <span className="summary__label">
              {summary.entry.minutes
                ? `minutes · ${summary.entry.title}`
                : `sets · ${summary.entry.title}`}
            </span>
          </div>

          <p className="tiny">
            {summary.entry.sets
              ? `${summary.entry.sets} ${summary.entry.sets === 1 ? 'set' : 'sets'}${
                  summary.entry.reps ? ` × ${summary.entry.reps}` : ''
                }${summary.entry.weightKg ? ` at ${summary.entry.weightKg} kg` : ''}`
              : `${summary.entry.minutes ?? 0} min`}
            {summary.entry.distanceKm ? ` · ${summary.entry.distanceKm} km` : ''}
          </p>

          {summary.entry.moves && summary.entry.moves.length > 0 && (
            <div className="summary__moves">
              {summary.entry.moves.map((m) => (
                <div className="row-between" key={m.name}>
                  <span className="tiny">{m.name}</span>
                  <span className="tiny">
                    {m.sets} × {m.reps}
                    {m.weightKg ? ` · ${m.weightKg} kg` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}

          {summary.entry.minutes ? (
            estimateCalories({
              activity: summary.entry.title,
              minutes: summary.entry.minutes,
              weightKg: settings.bodyWeightKg,
            }) !== null ? (
              <p className="tiny">
                About{' '}
                {estimateCalories({
                  activity: summary.entry.title,
                  minutes: summary.entry.minutes,
                  weightKg: settings.bodyWeightKg,
                })}{' '}
                kcal — an estimate from the activity and the weight you entered, not a measurement.
              </p>
            ) : (
              <p className="tiny">
                Add your weight in Profile and this can estimate the calories. It would still be an
                estimate.
              </p>
            )
          ) : null}

          {summary.gains.length > 0 && (
            <div className="summary__best">
              <Icon name="sparkle" size={16} />
              <span>{summary.gains.join(' · ')}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => {
              setSummary(null);
              haptic('light');
            }}
          >
            Done
          </button>
        </Sheet>
      )}
    </>
  );
}
