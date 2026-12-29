import { useState } from 'react';
import { useStore } from '../store';
import { Segmented, Sheet } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { activityOptions, activityMode, subjectOptions, type EntryKind } from '../types';

/**
 * The fastest honest way to get something on the record: what, how long, save.
 * Everything else (distance, weight, notes) lives in the study and sports
 * screens — this is for the ten minutes she did in a gap and would otherwise
 * forget.
 */
export function QuickAdd({ onClose }: { onClose: () => void }) {
  const { addEntry, settings } = useStore();
  const notify = useToast();

  const [kind, setKind] = useState<EntryKind>('study');
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(15);
  const [error, setError] = useState<string | null>(null);

  const options =
    kind === 'study' ? subjectOptions(settings.subjects) : activityOptions(settings.activities);
  const chosen = title && options.includes(title) ? title : options[0];

  function save() {
    const draft =
      kind === 'study'
        ? { kind, title: chosen, minutes }
        : activityMode(chosen, settings.activities) === 'cardio'
          ? { kind, title: chosen, minutes }
          : { kind, title: chosen, sets: 1, reps: Math.max(1, minutes) };
    const err = addEntry(draft);
    if (err) {
      setError(err);
      return;
    }
    haptic('medium');
    notify(`Added ${chosen}`);
    onClose();
  }

  return (
    <Sheet title="Quick add" onClose={onClose}>
      <Segmented
        label="What kind"
        value={kind}
        options={[
          { value: 'study', label: 'Study' },
          { value: 'workout', label: 'Training' },
        ]}
        onChange={(v) => {
          setKind(v as EntryKind);
          setTitle('');
          setError(null);
        }}
      />

      <div className="field">
        <label className="field__label" htmlFor="quick-title">
          {kind === 'study' ? 'Subject' : 'Activity'}
        </label>
        <select
          id="quick-title"
          className="input"
          value={chosen}
          onChange={(e) => setTitle(e.target.value)}
        >
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="quick-minutes">
          {kind === 'study' ? 'Minutes' : 'Minutes · or reps if it was sets'}
        </label>
        <input
          id="quick-minutes"
          className="input"
          inputMode="numeric"
          value={String(minutes)}
          onChange={(e) => setMinutes(Math.max(1, Math.min(600, Number(e.target.value) || 1)))}
        />
      </div>

      <p className="tiny">
        It is stamped with the time you save it. Open it from the list afterwards to change the date,
        add distance, weight or a note.
      </p>

      {error && <p className="error">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={save}>
          <Icon name="check" size={17} />
          Add it
        </button>
      </div>
    </Sheet>
  );
}
