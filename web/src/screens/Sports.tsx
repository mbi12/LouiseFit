import { useState } from 'react';
import { useStore } from '../store';
import { Card, Empty, Group, Mini, Row, Section, Stepper } from '../components/ui';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { formatDayLabel, formatTimeOfDay, weekRange } from '../date';
import { summaryLine, workoutCount, workoutMinutes } from '../logic';
import { WORKOUT_ACTIVITIES, workoutModeFor, type Entry } from '../types';
import { haptic } from '../haptics';

export function SportsScreen({ onEditEntry }: { onEditEntry: (entry: Entry) => void }) {
  const { entries, addEntry } = useStore();
  const notify = useToast();

  const [activity, setActivity] = useState<string>(WORKOUT_ACTIVITIES[0]);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(12);
  const [minutes, setMinutes] = useState(30);
  const [distance, setDistance] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mode = workoutModeFor(activity);
  const week = weekRange(0);
  const weekWorkouts = workoutCount(entries, week);
  const weekMoveMin = workoutMinutes(entries, week);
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
    const err = addEntry(draft);
    setError(err);
    if (!err) {
      haptic('medium');
      notify(`Saved ${activity}`);
      setNotes('');
      setDistance('');
    }
  }

  return (
    <>
      <Section>
        <Card>
          <div className="row-between">
            <span className="hero__eyebrow" >Log a workout</span>
            <span className="tiny">{mode === 'cardio' ? 'Cardio' : 'Strength'}</span>
          </div>

          <div className="chip-row" role="group" aria-label="Activity">
            {WORKOUT_ACTIVITIES.map((a) => (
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
          </div>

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
        </Card>
      </Section>

      <Section title="This week">
        <div className="grid-2">
          <Mini
            tone="accent"
            icon="dumbbell"
            label="Workouts"
            value={String(weekWorkouts)}
            hint={weekWorkouts === 0 ? 'None yet' : 'Sessions logged'}
          />
          <Mini
            tone="peach"
            icon="timer"
            label="Minutes moved"
            value={String(weekMoveMin)}
            hint="Cardio only"
          />
        </div>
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
                  e.notes ? ` · ${e.notes}` : ''
                }`}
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
    </>
  );
}
