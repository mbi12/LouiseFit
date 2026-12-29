import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Sheet } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import {
  EQUIPMENT,
  LEVELS,
  LIBRARY_GROUPS,
  searchExercises,
  type Equipment,
  type GroupName,
  type Level,
} from '../library';

/**
 * The whole library, searchable. Read-only unless `onPick` is given, which is
 * how the routine builder borrows it.
 */
export function ExerciseLibrary({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick?: (name: string) => void;
}) {
  const { settings, toggleFavouriteExercise, addCustomExercise, removeCustomExercise } = useStore();
  const notify = useToast();

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupName | 'All'>('All');
  const [equipment, setEquipment] = useState<Equipment | 'All'>('All');
  const [level, setLevel] = useState<Level | 'All'>('All');
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [openName, setOpenName] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<GroupName>('Full body');
  const [newEquipment, setNewEquipment] = useState<Equipment>('Bodyweight');

  const favourites = settings.favouriteExercises;
  const results = useMemo(
    () =>
      searchExercises({
        query,
        group,
        equipment,
        level,
        favouritesOnly,
        favourites,
        custom: settings.exercises,
      }),
    [query, group, equipment, level, favouritesOnly, favourites, settings.exercises],
  );

  const isFav = (name: string) =>
    favourites.some((f) => f.toLowerCase() === name.toLowerCase());

  return (
    <Sheet title="Exercise library" onClose={onClose}>
      <div className="field">
        <label className="field__label" htmlFor="lib-search">
          Search
        </label>
        <input
          id="lib-search"
          className="input"
          type="search"
          placeholder="Squat, glutes, dumbbells…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="chip-row" role="group" aria-label="Muscle group">
        {(['All', ...LIBRARY_GROUPS] as (GroupName | 'All')[]).map((g) => (
          <button
            key={g}
            type="button"
            className="chip"
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="btn-row">
        <div className="field">
          <label className="field__label" htmlFor="lib-equipment">
            Equipment
          </label>
          <select
            id="lib-equipment"
            className="input input--sm"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value as Equipment | 'All')}
          >
            <option value="All">Any</option>
            {EQUIPMENT.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="lib-level">
            Level
          </label>
          <select
            id="lib-level"
            className="input input--sm"
            value={level}
            onChange={(e) => setLevel(e.target.value as Level | 'All')}
          >
            <option value="All">Any</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="chip-row">
        <button
          type="button"
          className="chip"
          aria-pressed={favouritesOnly}
          onClick={() => setFavouritesOnly((v) => !v)}
        >
          ★ Favourites
        </button>
        <span className="tiny" style={{ alignSelf: 'center' }}>
          {results.length} {results.length === 1 ? 'movement' : 'movements'}
        </span>
      </div>

      <div className="lib-list">
        {results.length === 0 && (
          <p className="tiny">
            Nothing matches that. Try a shorter word, or widen the filters.
          </p>
        )}
        {results.map(({ exercise, custom }) => {
          const open = openName === exercise.name;
          return (
            <div className={`lib-item${open ? ' lib-item--open' : ''}`} key={exercise.name}>
              <div className="lib-item__head">
                <button
                  type="button"
                  className="lib-item__main"
                  onClick={() => setOpenName(open ? null : exercise.name)}
                  aria-expanded={open}
                >
                  <span className="lib-item__name">
                    {exercise.name}
                    {custom && <span className="lib-item__tag">yours</span>}
                  </span>
                  <span className="lib-item__sub">
                    {exercise.group} · {exercise.equipment} · {exercise.level}
                  </span>
                </button>
                <button
                  type="button"
                  className="lib-item__star"
                  aria-pressed={isFav(exercise.name)}
                  aria-label={`${isFav(exercise.name) ? 'Remove' : 'Add'} ${exercise.name} ${
                    isFav(exercise.name) ? 'from' : 'to'
                  } favourites`}
                  onClick={() => {
                    haptic('light');
                    toggleFavouriteExercise(exercise.name);
                  }}
                >
                  <Icon name="sparkle" size={15} />
                </button>
              </div>

              {open && (
                <div className="lib-item__body">
                  <p className="lib-item__cue">{exercise.cue}</p>
                  {exercise.steps.map((step, i) => (
                    <p className="lib-item__step" key={i}>
                      {i + 1}. {step}
                    </p>
                  ))}
                  <p className="tiny">
                    Works: {exercise.target}
                    {exercise.secondary.length > 0 ? ` · also ${exercise.secondary.join(', ')}` : ''}
                  </p>
                  <p className="tiny">
                    Start around {exercise.recommended.sets} × {exercise.recommended.reps}
                    {exercise.alternatives.length > 0
                      ? ` · or ${exercise.alternatives.join(' / ')}`
                      : ''}
                  </p>
                  <div className="btn-row">
                    {onPick && (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => {
                          onPick(exercise.name);
                          haptic('medium');
                        }}
                      >
                        <Icon name="plus" size={15} />
                        Add to routine
                      </button>
                    )}
                    {custom && (
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => {
                          removeCustomExercise(exercise.name);
                          notify(`${exercise.name} removed`);
                          setOpenName(null);
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {adding ? (
        <div className="stack" style={{ gap: 10, marginTop: 12 }}>
          <div className="field">
            <label className="field__label" htmlFor="new-ex-name">
              What do you call it?
            </label>
            <input
              id="new-ex-name"
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={40}
              placeholder="e.g. Cable kickback"
            />
          </div>
          <div className="btn-row">
            <div className="field">
              <label className="field__label" htmlFor="new-ex-group">
                Group
              </label>
              <select
                id="new-ex-group"
                className="input input--sm"
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value as GroupName)}
              >
                {LIBRARY_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="new-ex-equipment">
                Equipment
              </label>
              <select
                id="new-ex-equipment"
                className="input input--sm"
                value={newEquipment}
                onChange={(e) => setNewEquipment(e.target.value as Equipment)}
              >
                {EQUIPMENT.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                if (!newName.trim()) {
                  notify('Give it a name first');
                  return;
                }
                addCustomExercise(newName, newGroup, newEquipment);
                notify(`Added ${newName.trim()}`);
                setNewName('');
                setAdding(false);
                setQuery(newName.trim());
              }}
            >
              Save movement
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn--secondary btn--block"
          onClick={() => setAdding(true)}
        >
          <Icon name="plus" size={16} />
          Add a movement of my own
        </button>
      )}
    </Sheet>
  );
}
