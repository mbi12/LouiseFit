import { useState } from 'react';
import { Sheet } from './ui';
import { Icon } from './Icon';
import { useStore } from '../store';
import { workoutModeFor, type Entry, type EntryDraft } from '../types';
import { haptic } from '../haptics';

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function EntryEditor({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { updateEntry, deleteEntry } = useStore();
  const [title, setTitle] = useState(entry.title);
  const [minutes, setMinutes] = useState(String(entry.minutes ?? ''));
  const [sets, setSets] = useState(String(entry.sets ?? ''));
  const [reps, setReps] = useState(String(entry.reps ?? ''));
  const [distance, setDistance] = useState(String(entry.distanceKm ?? ''));
  const [notes, setNotes] = useState(entry.notes ?? '');
  const [when, setWhen] = useState(toLocalInput(entry.date));
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const isCardio = entry.kind === 'workout' && workoutModeFor(entry.title) === 'cardio';

  function buildDraft(): EntryDraft {
    const draft: EntryDraft = { kind: entry.kind, title: title.trim() };
    if (entry.kind === 'study') {
      draft.minutes = Number(minutes);
    } else if (isCardio) {
      draft.minutes = Number(minutes);
      if (distance.trim()) draft.distanceKm = Number(distance);
    } else {
      draft.sets = Number(sets);
      draft.reps = Number(reps);
    }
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
      <div className="field">
        <label className="field__label" htmlFor="edit-title">
          {entry.kind === 'study' ? 'Subject' : 'Activity'}
        </label>
        <input
          id="edit-title"
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={40}
        />
      </div>

      {entry.kind === 'study' && (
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

      {entry.kind === 'workout' && isCardio && (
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

      {entry.kind === 'workout' && !isCardio && (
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
              deleteEntry(entry.id);
              haptic('medium');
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
