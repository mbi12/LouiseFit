import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Segmented, Sheet } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { LIBRARY_GROUPS, searchExercises, type GroupName } from '../library';
import { routineSummary } from '../training';
import { activityMode, activityOptions, type Routine, type RoutineExercise } from '../types';
import { ExerciseLibrary } from './ExerciseLibrary';
import { newId } from '../storage';

const REST_CHOICES = [30, 45, 60, 90, 120, 180];

function restLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = seconds / 60;
  return Number.isInteger(m) ? `${m} min` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** Build or edit a saved workout. Deliberately small: a name, a few moves, done. */
export function RoutineSheet({
  routine,
  onClose,
}: {
  routine?: Routine;
  onClose: () => void;
}) {
  const { settings, saveRoutine, deleteRoutine, startRoutine, duplicateRoutine } = useStore();
  const notify = useToast();

  const [name, setName] = useState(routine?.name ?? '');
  const [activity, setActivity] = useState(routine?.activity ?? 'Strength training');
  const [items, setItems] = useState<RoutineExercise[]>(routine?.exercises ?? []);
  const [group, setGroup] = useState<GroupName>('Legs & glutes');
  const [custom, setCustom] = useState('');
  const [query, setQuery] = useState('');
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const mode = activityMode(activity, settings.activities);
  const options = useMemo(() => activityOptions(settings.activities), [settings.activities]);
  const matches = useMemo(
    () =>
      searchExercises({
        query,
        group,
        favouritesOnly,
        favourites: settings.favouriteExercises,
        custom: settings.exercises,
      }).slice(0, 16),
    [query, group, favouritesOnly, settings.favouriteExercises, settings.exercises],
  );

  function addExercise(exerciseName: string) {
    const clean = exerciseName.trim().slice(0, 40);
    if (!clean) return;
    if (items.some((i) => i.name.toLowerCase() === clean.toLowerCase())) {
      setError(`${clean} is already in this routine.`);
      return;
    }
    setItems((list) => [...list, { name: clean, sets: 3, reps: 12, restSeconds: 60 }]);
    setCustom('');
    setError(null);
    haptic('light');
  }

  function move(index: number, by: number) {
    setItems((list) => {
      const next = [...list];
      const target = index + by;
      if (target < 0 || target >= next.length) return list;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
    haptic('light');
  }

  function patch(index: number, patch: Partial<RoutineExercise>) {
    setItems((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function save() {
    const clean = name.trim();
    if (!clean) {
      setError('Give the routine a name first.');
      return;
    }
    if (mode === 'strength' && items.length === 0) {
      setError('Add at least one move — otherwise there is nothing to tick off.');
      return;
    }
    saveRoutine({
      id: routine?.id ?? newId(),
      name: clean.slice(0, 40),
      activity,
      mode,
      exercises: items,
      notes: routine?.notes,
    });
    haptic('medium');
    notify(routine ? 'Routine updated' : `Saved ${clean}`);
    onClose();
  }

  return (
    <Sheet title={routine ? 'Edit routine' : 'New routine'} onClose={onClose}>
      <div className="field">
        <label className="field__label" htmlFor="routine-name">
          What is it called?
        </label>
        <input
          id="routine-name"
          className="input"
          placeholder="e.g. Glutes & Legs"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
        />
      </div>

      <div className="field">
        <span className="field__label">Logged as</span>
        <div className="chip-row" role="group" aria-label="Activity">
          {options.map((a) => (
            <button
              key={a}
              type="button"
              className="chip"
              aria-pressed={activity === a}
              onClick={() => setActivity(a)}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {mode === 'cardio' ? (
        <p className="timer__hint">
          A cardio routine is just its name — start it and the clock runs, with your distance if you
          add it.
        </p>
      ) : (
        <>
          <div className="routine-list" aria-label="Moves in this routine">
            {items.length === 0 ? (
              <p className="tiny">Nothing added yet. Pick a move below.</p>
            ) : (
              items.map((item, i) => (
                <div className="routine-item" key={`${item.name}-${i}`}>
                  <div className="routine-item__head">
                    <span className="routine-item__name">{item.name}</span>
                    <span className="routine-item__tools">
                      <button
                        type="button"
                        className="routine-item__remove"
                        onClick={() => move(i, -1)}
                        disabled={i === 0}
                        aria-label={`Move ${item.name} earlier`}
                      >
                        <Icon name="chevronLeft" size={14} />
                      </button>
                      <button
                        type="button"
                        className="routine-item__remove"
                        onClick={() => move(i, 1)}
                        disabled={i === items.length - 1}
                        aria-label={`Move ${item.name} later`}
                      >
                        <Icon name="chevronRight" size={14} />
                      </button>
                      <button
                        type="button"
                        className="routine-item__remove"
                        onClick={() => {
                          setItems((list) => list.filter((_, j) => j !== i));
                          haptic('light');
                        }}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </span>
                  </div>
                  <div className="routine-item__fields">
                    <label className="routine-item__field">
                      <span>Sets</span>
                      <input
                        className="input input--sm"
                        inputMode="numeric"
                        value={String(item.sets)}
                        onChange={(e) =>
                          patch(i, {
                            sets: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                          })
                        }
                        aria-label={`${item.name} sets`}
                      />
                    </label>
                    <label className="routine-item__field">
                      <span>Reps</span>
                      <input
                        className="input input--sm"
                        inputMode="numeric"
                        value={String(item.reps)}
                        onChange={(e) =>
                          patch(i, {
                            reps: Math.min(100, Math.max(1, Number(e.target.value) || 1)),
                          })
                        }
                        aria-label={`${item.name} reps`}
                      />
                    </label>
                    <label className="routine-item__field">
                      <span>kg</span>
                      <input
                        className="input input--sm"
                        inputMode="decimal"
                        placeholder="—"
                        value={item.weightKg ? String(item.weightKg) : ''}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9.]/g, '');
                          patch(i, { weightKg: raw ? Number(raw) : undefined });
                        }}
                        aria-label={`${item.name} weight in kilograms`}
                      />
                    </label>
                    <label className="routine-item__field routine-item__field--wide">
                      <span>Rest</span>
                      <select
                        className="input input--sm"
                        value={String(item.restSeconds)}
                        onChange={(e) => patch(i, { restSeconds: Number(e.target.value) })}
                        aria-label={`${item.name} rest`}
                      >
                        {REST_CHOICES.map((s) => (
                          <option key={s} value={s}>
                            {restLabel(s)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="field">
            <span className="field__label">Add a move</span>
            <input
              className="input"
              type="search"
              placeholder="Search the library"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search the exercise library"
            />
            <Segmented
              label="Muscle group"
              value={group}
              options={LIBRARY_GROUPS.map((g) => ({ value: g, label: g.replace(' & ', '/') }))}
              onChange={(g) => setGroup(g as GroupName)}
            />
            <div className="chip-row" role="group" aria-label="Exercises">
              <button
                type="button"
                className="chip"
                aria-pressed={favouritesOnly}
                onClick={() => setFavouritesOnly((v) => !v)}
              >
                ★
              </button>
              {matches.map(({ exercise }) => (
                <button
                  key={exercise.name}
                  type="button"
                  className="chip"
                  onClick={() => addExercise(exercise.name)}
                  title={exercise.cue}
                >
                  {exercise.name}
                </button>
              ))}
              {matches.length === 0 && <span className="tiny">No match — add your own below.</span>}
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm btn--block"
              onClick={() => setBrowsing(true)}
            >
              <Icon name="book" size={15} />
              Browse the whole library
            </button>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="routine-custom">
              Or your own
            </label>
            <div className="input-row">
              <input
                id="routine-custom"
                className="input"
                placeholder="e.g. Cable kickback"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                maxLength={40}
              />
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => addExercise(custom)}
              >
                Add
              </button>
            </div>
          </div>
        </>
      )}

      {error && <p className="error">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={save}>
          <Icon name="check" size={17} />
          {routine ? 'Save changes' : 'Save routine'}
        </button>
      </div>

      {routine && (
        <>
          {mode === 'strength' && items.length > 0 && (
            <p className="tiny">
              {routineSummary({ ...routine, exercises: items })} · rests from{' '}
              {restLabel(Math.max(...items.map((i) => i.restSeconds), 0))} down
            </p>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--block"
            onClick={() => {
              const id = duplicateRoutine(routine.id);
              haptic('light');
              notify(id ? 'Routine duplicated' : 'Routine list is full');
              if (id) onClose();
            }}
          >
            <Icon name="plus" size={16} />
            Duplicate this routine
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--block"
            onClick={() => {
              startRoutine({ ...routine, name: name.trim() || routine.name, activity, mode, exercises: items });
              haptic('medium');
              notify(`Started ${name.trim() || routine.name}`);
              onClose();
            }}
          >
            <Icon name="play" size={17} />
            Start it now
          </button>

          {confirming ? (
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setConfirming(false)}
              >
                Keep it
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  deleteRoutine(routine.id);
                  haptic('medium');
                  notify('Routine deleted');
                  onClose();
                }}
              >
                Yes, delete
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--danger btn--sm btn--block"
              onClick={() => setConfirming(true)}
            >
              <Icon name="trash" size={16} />
              Delete routine
            </button>
          )}
        </>
      )}
      {browsing && (
        <ExerciseLibrary onClose={() => setBrowsing(false)} onPick={(name) => addExercise(name)} />
      )}
    </Sheet>
  );
}
