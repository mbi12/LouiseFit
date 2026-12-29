import { useState } from 'react';
import { useStore } from '../store';
import { Sheet, Stepper } from './ui';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { ENERGY_LABELS, MOOD_LABELS, type Scale } from '../types';
import { todayCheckin } from '../wellness';

const SCALE: Scale[] = [1, 2, 3, 4, 5];

/**
 * One day's check-in. Every field is optional: she can write only her mood, only
 * how she slept, or a line of notes, and the rest stays blank.
 */
export function CheckinSheet({ onClose }: { onClose: () => void }) {
  const { checkins, saveCheckin } = useStore();
  const notify = useToast();
  const existing = todayCheckin(checkins);

  const [mood, setMood] = useState<Scale | undefined>(existing?.mood);
  const [energy, setEnergy] = useState<Scale | undefined>(existing?.energy);
  const [sleep, setSleep] = useState(existing?.sleepHours ?? 8);
  const [trackSleep, setTrackSleep] = useState(existing?.sleepHours !== undefined);
  const [water, setWater] = useState(existing?.water ?? 0);
  const [note, setNote] = useState(existing?.note ?? '');

  function save() {
    saveCheckin({
      mood,
      energy,
      sleepHours: trackSleep ? sleep : undefined,
      water,
      note: note.trim(),
    });
    haptic('medium');
    notify(existing ? 'Today updated' : 'Saved for today');
    onClose();
  }

  return (
    <Sheet title="How today felt" onClose={onClose}>
      <div className="field">
        <span className="field__label" id="checkin-mood">
          Mood
        </span>
        <div className="chip-row" role="group" aria-labelledby="checkin-mood">
          {SCALE.map((v) => (
            <button
              key={v}
              type="button"
              className="chip"
              aria-pressed={mood === v}
              onClick={() => {
                setMood(mood === v ? undefined : v);
                haptic('light');
              }}
            >
              {MOOD_LABELS[v]}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field__label" id="checkin-energy">
          Energy
        </span>
        <div className="chip-row" role="group" aria-labelledby="checkin-energy">
          {SCALE.map((v) => (
            <button
              key={v}
              type="button"
              className="chip"
              aria-pressed={energy === v}
              onClick={() => {
                setEnergy(energy === v ? undefined : v);
                haptic('light');
              }}
            >
              {ENERGY_LABELS[v]}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field__label" id="checkin-sleep-label">
          Sleep
        </span>
        <div className="chip-row" role="group" aria-labelledby="checkin-sleep-label">
          <button
            type="button"
            className="chip"
            aria-pressed={!trackSleep}
            onClick={() => setTrackSleep(false)}
          >
            Not counting
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={trackSleep}
            onClick={() => setTrackSleep(true)}
          >
            Last night
          </button>
        </div>
        {trackSleep && (
          <Stepper
            label="Hours slept"
            value={sleep}
            onChange={setSleep}
            min={0}
            max={14}
            step={0.5}
            format={(v) => `${v} h`}
          />
        )}
      </div>

      <Stepper
        label="Water"
        value={water}
        onChange={setWater}
        min={0}
        max={30}
        format={(v) => `${v} ${v === 1 ? 'glass' : 'glasses'}`}
      />

      <div className="field">
        <label className="field__label" htmlFor="checkin-note">
          Anything about today (optional)
        </label>
        <textarea
          id="checkin-note"
          className="input"
          rows={3}
          maxLength={300}
          placeholder="Only if you want to"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <p className="tiny">
        Kept on this device with everything else. A day you skip is just a day — nothing here is
        scored.
      </p>

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={save}>
          Save
        </button>
      </div>
    </Sheet>
  );
}
