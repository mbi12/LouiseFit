import { useState } from 'react';
import { useStore } from '../store';
import { Sheet, Stepper } from './ui';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import type { Habit } from '../types';

/** Add a habit, or change one she already keeps. Days per week, not a streak. */
export function HabitSheet({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { addHabit, updateHabit, deleteHabit } = useStore();
  const notify = useToast();

  const [name, setName] = useState(habit?.name ?? '');
  const [perWeek, setPerWeek] = useState(habit?.perWeek ?? 5);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save() {
    const clean = name.trim();
    if (!clean) {
      setError('Give it a name first.');
      return;
    }
    if (habit) {
      updateHabit(habit.id, { name: clean, perWeek });
      notify('Habit updated');
    } else {
      const id = addHabit(clean, perWeek);
      if (!id) {
        setError('That could not be saved. There may be too many habits already.');
        return;
      }
      notify('Habit added');
    }
    haptic('medium');
    onClose();
  }

  return (
    <Sheet title={habit ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <div className="field">
        <label className="field__label" htmlFor="habit-name">
          What is it?
        </label>
        <input
          id="habit-name"
          className="input"
          placeholder="e.g. Stretch for ten minutes"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
        />
      </div>

      <Stepper
        label="Days a week"
        value={perWeek}
        onChange={setPerWeek}
        min={1}
        max={7}
        format={(v) => `${v} ${v === 1 ? 'day' : 'days'}`}
      />

      <p className="tiny">
        A target, not a streak: if you miss a day you carry on from where you are, and the week starts
        again on Monday.
      </p>

      {error && <p className="error">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={save}>
          {habit ? 'Save' : 'Add it'}
        </button>
      </div>

      {habit && (
        <div style={{ marginTop: 14 }}>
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
                  deleteHabit(habit.id);
                  notify('Habit deleted');
                  haptic('medium');
                  onClose();
                }}
              >
                Delete for good
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--danger btn--sm btn--block"
              onClick={() => setConfirming(true)}
            >
              Delete this habit
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
