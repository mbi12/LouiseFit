import { useState } from 'react';
import { Segmented, Sheet } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { activityMode, type Entry, type EntryDraft, type EntryKind } from '../types';
import { haptic } from '../haptics';
import { useToast } from './Toast';
import { localStamp } from '../date';

export function EntryEditor({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { updateEntry, deleteEntry, restoreEntry, settings } = useStore();
  const notify = useToast();
  // Kind is editable: a run logged as study should be fixable, not deleted.
  const [kind, setKind] = useState<EntryKind>(entry.kind);
  const [title, setTitle] = useState(entry.title);
  const [minutes, setMinutes] = useState(String(entry.minutes ?? ''));
  const [sets, setSets] = useState(String(entry.sets ?? ''));
  const [reps, setReps] = useState(String(entry.reps ?? ''));
  const [distance, setDistance] = useState(String(entry.distanceKm ?? ''));
  const [weight, setWeight] = useState(String(entry.weightKg ?? ''));
  const [notes, setNotes] = useState(entry.notes ?? '');
  const [when, setWhen] = useState(localStamp(new Date(entry.date)));
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const isCardio = kind === 'workout' && activityMode(title, settings.activities) === 'cardio';

  function buildDraft(): EntryDraft {
    const draft: EntryDraft = { kind, title: title.trim() };
    if (kind === 'study') {
      draft.minutes = Number(minutes);
    } else if (isCardio) {
      draft.minutes = Number(minutes);
      if (distance.trim()) draft.distanceKm = Number(distance);
    } else {
      draft.sets = Number(sets);
      draft.reps = Number(reps);
      if (weight.trim()) draft.weightKg = Number(weight);
    }
    // Keep the routine link: editing the numbers shouldn't detach the entry
    // from the session that produced it.
    if (entry.routineId) draft.routineId = entry.routineId;
    if (notes.trim()) draft.notes = notes.trim();
    return draft;
  }

  function save() {
    const parsed = new Date(when);
    if (Number.isNaN(parsed.getTime())) {
      setError('That date and time could not be read.');
      return;
    }
    const err = updateEntry(entry.id, buildDraft(), parsed);
    if (err) {
      setError(err);
      return;
    }
    haptic('medium');
    onClose();
  }

  return (
    <Sheet title="Edit entry" onClose={onClose}>
      <Segmented
        label="Type"
        value={kind}
        options={[
          { value: 'study', label: 'Study' },
          { value: 'workout', label: 'Workout' },
        ]}
        onChange={(v) => {
          const next = v as EntryKind;
          setKind(next);
          setError(null);
          // Carry over sensible numbers instead of dumping her on a form that
          // fails validation because the field it switched to was empty.
          if (next === 'study' && !minutes) setMinutes(String(entry.minutes ?? 30));
          if (next === 'workout' && activityMode(title, settings.activities) === 'cardio' && !minutes) {
            setMinutes(String(entry.minutes ?? 30));
          }
          if (next === 'workout' && !sets) setSets('3');
          if (next === 'workout' && !reps) setReps('12');
        }}
      />

      <div className="field">
        <label className="field__label" htmlFor="edit-title">
          {kind === 'study' ? 'Subject' : 'Activity'}
        </label>
        <input
          id="edit-title"
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={40}
        />
      </div>

      {kind === 'study' && (
        <div className="field">
          <label className="field__label" htmlFor="edit-minutes">
            Minutes
          </label>
          <input
            id="edit-minutes"
            className="input"
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ''))}
          />
        </div>
      )}

      {kind === 'workout' && isCardio && (
        <>
          <div className="field">
            <label className="field__label" htmlFor="edit-cardio-min">
              Minutes
            </label>
            <input
              id="edit-cardio-min"
              className="input"
              inputMode="numeric"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="edit-distance">
              Distance in km (optional)
            </label>
            <input
              id="edit-distance"
              className="input"
              inputMode="decimal"
              value={distance}
              onChange={(e) => setDistance(e.target.value.replace(/[^0-9.]/g, ''))}
            />
          </div>
        </>
      )}

      {kind === 'workout' && !isCardio && (
        <>
        <div className="btn-row">
          <div className="field">
            <label className="field__label" htmlFor="edit-sets">
              Sets
            </label>
            <input
              id="edit-sets"
              className="input"
              inputMode="numeric"
              value={sets}
              onChange={(e) => setSets(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="edit-reps">
              Reps
            </label>
            <input
              id="edit-reps"
              className="input"
              inputMode="numeric"
              value={reps}
              onChange={(e) => setReps(e.target.value.replace(/[^0-9]/g, ''))}
            />
          </div>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="edit-weight">
            Heaviest set in kg (optional)
          </label>
          <input
            id="edit-weight"
            className="input"
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ''))}
          />
        </div>
        </>
      )}

      <div className="field">
        <label className="field__label" htmlFor="edit-when">
          When
        </label>
        <input
          id="edit-when"
          className="input"
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
        />
      </div>

      <div className="field">
        <label className="field__label" htmlFor="edit-notes">
          Notes (optional)
        </label>
        <input
          id="edit-notes"
          className="input"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={140}
        />
      </div>

      {error && <p className="error">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={save}>
          <Icon name="check" size={17} />
          Save changes
        </button>
      </div>

      {confirming ? (
        <div className="btn-row">
          <button type="button" className="btn btn--secondary" onClick={() => setConfirming(false)}>
            Keep it
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              const removed = entry;
              deleteEntry(removed.id);
              haptic('medium');
              notify('Entry deleted', {
                label: 'Undo',
                run: () => restoreEntry(removed),
              });
              onClose();
            }}
          >
            Yes, delete
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn--danger btn--block"
          onClick={() => setConfirming(true)}
        >
          <Icon name="trash" size={17} />
          Delete this entry
        </button>
      )}
    </Sheet>
  );
}
