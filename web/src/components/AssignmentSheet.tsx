import { useState } from 'react';
import { useStore } from '../store';
import { Segmented, Sheet } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { localStamp } from '../date';
import { subjectOptions, type Assignment, type AssignmentStatus, type Priority } from '../types';

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
];

const STATUSES: { value: AssignmentStatus; label: string }[] = [
  { value: 'todo', label: 'Not started' },
  { value: 'doing', label: 'In progress' },
  { value: 'done', label: 'Done' },
];

/** Tomorrow at six, which is when most things are actually due. */
function tomorrowEvening(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(18, 0, 0, 0);
  return localStamp(d);
}

export function AssignmentSheet({
  assignment,
  onClose,
}: {
  assignment?: Assignment;
  onClose: () => void;
}) {
  const { settings, addAssignment, updateAssignment, deleteAssignment } = useStore();
  const notify = useToast();
  const subjects = subjectOptions(settings.subjects);

  const [title, setTitle] = useState(assignment?.title ?? '');
  const [subject, setSubject] = useState(assignment?.subject ?? subjects[0]);
  const [due, setDue] = useState(
    assignment ? localStamp(new Date(assignment.due)) : tomorrowEvening(),
  );
  const [priority, setPriority] = useState<Priority>(assignment?.priority ?? 'normal');
  const [status, setStatus] = useState<AssignmentStatus>(assignment?.status ?? 'todo');
  const [notes, setNotes] = useState(assignment?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  function save() {
    if (!title.trim()) {
      setError('Give it a name first.');
      return;
    }
    if (Number.isNaN(new Date(due).getTime())) {
      setError('That deadline could not be read.');
      return;
    }
    if (assignment) {
      updateAssignment(assignment.id, {
        title: title.trim(),
        subject,
        due: new Date(due).toISOString(),
        priority,
        status,
        notes: notes.trim() || undefined,
      });
      notify('Assignment updated');
    } else {
      const id = addAssignment({
        title: title.trim(),
        subject,
        due: new Date(due).toISOString(),
        priority,
        notes: notes.trim() || undefined,
      });
      if (!id) {
        setError('That could not be saved. Check the deadline.');
        return;
      }
      notify('Assignment added');
    }
    haptic('medium');
    onClose();
  }

  return (
    <Sheet title={assignment ? 'Edit assignment' : 'New assignment'} onClose={onClose}>
      <div className="field">
        <label className="field__label" htmlFor="as-title">
          What is it?
        </label>
        <input
          id="as-title"
          className="input"
          placeholder="e.g. Biology lab report"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
        />
      </div>

      <div className="field">
        <label className="field__label" htmlFor="as-subject">
          Subject
        </label>
        <select
          id="as-subject"
          className="input"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        >
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="as-due">
          Due
        </label>
        <input
          id="as-due"
          className="input"
          type="datetime-local"
          value={due}
          onChange={(e) => setDue(e.target.value)}
        />
      </div>

      <Segmented
        label="Priority"
        value={priority}
        options={PRIORITIES}
        onChange={(v) => setPriority(v as Priority)}
      />

      {assignment && (
        <Segmented
          label="Status"
          value={status}
          options={STATUSES}
          onChange={(v) => setStatus(v as AssignmentStatus)}
        />
      )}

      <div className="field">
        <label className="field__label" htmlFor="as-notes">
          Notes (optional)
        </label>
        <textarea
          id="as-notes"
          className="input"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          placeholder="What exactly is being handed in?"
        />
      </div>

      {error && <p className="error">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={save}>
          <Icon name="check" size={17} />
          {assignment ? 'Save' : 'Add it'}
        </button>
      </div>

      {assignment &&
        (confirming ? (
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
                deleteAssignment(assignment.id);
                haptic('medium');
                notify('Assignment deleted');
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
            Delete assignment
          </button>
        ))}
    </Sheet>
  );
}
