import { useState } from 'react';
import { useStore } from '../store';
import { Card, Empty, Stepper } from '../components/ui';
import { useToast } from '../components/Toast';
import {
  formatDayLabel,
  formatMinutes,
  formatTimeOfDay,
  weekRange,
} from '../date';
import { summaryLine, workoutCount, workoutMinutes } from '../logic';
import { WORKOUT_ACTIVITIES, workoutModeFor, type Entry } from '../types';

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
      notify(`Saved ${activity}`);
      setNotes('');
    }
  }

  return (
    <>
      <Card title="Log a workout">
        <div className="chip-row" role="group" aria-label="Activity">
          {WORKOUT_ACTIVITIES.map((a) => (
            <button
              key={a}
              type="button"
              className="chip"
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
          Save workout
        </button>
      </Card>

      <Card>
        <div className="stat-grid">
          <div className="stat">
            <span className="stat__label accent-berry">Workouts this week</span>
            <span className="stat__value">{weekWorkouts}</span>
          </div>
          <div className="stat">
            <span className="stat__label accent-coral">Minutes moved</span>
            <span className="stat__value">{weekMoveMin}</span>
            <span className="stat__hint">Cardio only — strength is counted by sets.</span>
          </div>
        </div>
      </Card>

      <Card title="Workout history" flush>
        {history.length === 0 ? (
          <Empty
            title="No workouts yet"
            body="Pick an activity above and save your first session."
          />
        ) : (
          <div className="list">
            {history.map((e) => (
              <button
                key={e.id}
                type="button"
                className="list__item"
                onClick={() => onEditEntry(e)}
                aria-label={`Edit ${e.title} workout`}
              >
                <span className="list__icon list__icon--workout" aria-hidden="true">
                  🏅
                </span>
                <span className="list__body">
                  <span className="list__title">{e.title}</span>
                  <span className="list__meta">
                    {formatDayLabel(new Date(e.date))} · {formatTimeOfDay(e.date)}
                    {e.notes ? ` · ${e.notes}` : ''}
                  </span>
                </span>
                <span className="list__value accent-berry">{summaryLine(e)}</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      {history.length > 0 && (
        <p className="tiny" style={{ textAlign: 'center' }}>
          Total logged: {history.length} workouts ·{' '}
          {formatMinutes(history.reduce((s, e) => s + (e.minutes ?? 0), 0))} of cardio
        </p>
      )}
    </>
  );
}
