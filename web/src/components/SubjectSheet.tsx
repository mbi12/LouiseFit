import { useState } from 'react';
import { useStore } from '../store';
import { Sheet, Stepper } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { DEFAULT_SUBJECT_INFO, SUBJECT_COLORS, SUBJECT_ICONS } from '../types';
import type { SubjectColor, SubjectIcon } from '../types';

/** Colour, icon, weekly target and a line of context for one subject. */
export function SubjectSheet({
  subject,
  create = false,
  onClose,
}: {
  subject: string;
  /** A brand new subject: ask for the name too. */
  create?: boolean;
  onClose: () => void;
}) {
  const { settings, setSubjectInfo, addSubject } = useStore();
  const notify = useToast();
  const info = settings.subjectInfo[subject] ?? DEFAULT_SUBJECT_INFO;

  const [name, setName] = useState(create ? '' : subject);
  const [color, setColor] = useState<SubjectColor>(info.color);
  const [icon, setIcon] = useState<SubjectIcon>(info.icon);
  const [goal, setGoal] = useState(info.weeklyGoal);
  const [note, setNote] = useState(info.note);

  return (
    <Sheet title={create ? 'New subject' : subject} onClose={onClose}>
      {create && (
        <div className="field">
          <label className="field__label" htmlFor="subject-name">
            Name
          </label>
          <input
            id="subject-name"
            className="input"
            placeholder="e.g. Biology"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={30}
          />
        </div>
      )}
      <div className="field">
        <span className="field__label">Colour</span>
        <div className="chip-row" role="group" aria-label="Subject colour">
          {SUBJECT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch swatch--${c}`}
              aria-pressed={color === c}
              aria-label={c}
              onClick={() => {
                setColor(c);
                haptic('light');
              }}
            />
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field__label">Icon</span>
        <div className="chip-row" role="group" aria-label="Subject icon">
          {SUBJECT_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              className="chip"
              aria-pressed={icon === i}
              aria-label={i}
              onClick={() => {
                setIcon(i);
                haptic('light');
              }}
            >
              <Icon name={i} size={16} />
            </button>
          ))}
        </div>
      </div>

      <Stepper
        label="Minutes a week"
        value={goal}
        onChange={setGoal}
        min={0}
        max={1200}
        step={15}
        format={(v) => (v === 0 ? 'No target' : `${v} min`)}
      />

      <div className="field">
        <label className="field__label" htmlFor="subject-note">
          A line about it (optional)
        </label>
        <input
          id="subject-note"
          className="input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="e.g. exam in June, weakest topic is calculus"
        />
      </div>

      <button
        type="button"
        className="btn btn--primary btn--block"
        onClick={() => {
          const finalName = (create ? name : subject).trim();
          if (!finalName) {
            notify('Give it a name first');
            return;
          }
          addSubject(finalName);
          setSubjectInfo(finalName, { color, icon, weeklyGoal: goal, note: note.trim() });
          haptic('medium');
          notify(`${finalName} saved`);
          onClose();
        }}
      >
        <Icon name="check" size={17} />
        Save subject
      </button>
    </Sheet>
  );
}
