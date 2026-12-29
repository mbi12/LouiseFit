import { useState } from 'react';
import { useStore } from '../store';
import { Sheet, Switch } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { subjectOptions, type Exam } from '../types';
import { revisionProgress } from '../study';

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function inTwoWeeks(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return isoDate(d);
}

export function ExamSheet({ exam, onClose }: { exam?: Exam; onClose: () => void }) {
  const { settings, addExam, updateExam, deleteExam, addRevision, toggleRevision } = useStore();
  const notify = useToast();
  const subjects = subjectOptions(settings.subjects);

  const [title, setTitle] = useState(exam?.title ?? '');
  const [subject, setSubject] = useState(exam?.subject ?? subjects[0]);
  const [date, setDate] = useState(exam?.date ?? inTwoWeeks());
  const [time, setTime] = useState(exam?.time ?? '');
  const [notes, setNotes] = useState(exam?.notes ?? '');
  const [item, setItem] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const progress = exam ? revisionProgress(exam) : null;

  function save() {
    if (!title.trim()) {
      setError('Give the exam a name first.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Pick a date.');
      return;
    }
    if (exam) {
      updateExam(exam.id, {
        title: title.trim(),
        subject,
        date,
        time: time || undefined,
        notes: notes.trim() || undefined,
      });
      notify('Exam updated');
    } else {
      const id = addExam({
        title: title.trim(),
        subject,
        date,
        time: time || undefined,
        notes: notes.trim() || undefined,
      });
      if (!id) {
        setError('That could not be saved. Check the date.');
        return;
      }
      notify('Exam added');
    }
    haptic('medium');
    onClose();
  }

  return (
    <Sheet title={exam ? 'Edit exam' : 'New exam'} onClose={onClose}>
      <div className="field">
        <label className="field__label" htmlFor="ex-title">
          Exam
        </label>
        <input
          id="ex-title"
          className="input"
          placeholder="e.g. Biology Paper 1"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
        />
      </div>

      <div className="field">
        <label className="field__label" htmlFor="ex-subject">
          Subject
        </label>
        <select
          id="ex-subject"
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

      <div className="btn-row">
        <div className="field">
          <label className="field__label" htmlFor="ex-date">
            Date
          </label>
          <input
            id="ex-date"
            className="input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ex-time">
            Time (optional)
          </label>
          <input
            id="ex-time"
            className="input"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="ex-notes">
          Notes (optional)
        </label>
        <textarea
          id="ex-notes"
          className="input"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={1000}
          placeholder="Which topics, which room…"
        />
      </div>

      {exam && (
        <>
          <div className="field">
            <span className="field__label">
              Revision {progress && progress.total > 0 ? `· ${progress.done} of ${progress.total}` : ''}
            </span>
            {exam.revision.length > 0 && (
              <div className="stack" style={{ gap: 6 }}>
                {exam.revision.map((r) => (
                  <div className="row-between" key={r.id}>
                    <span className="tiny" style={{ textDecoration: r.done ? 'line-through' : 'none' }}>
                      {r.text}
                    </span>
                    <Switch
                      checked={r.done}
                      onChange={() => {
                        toggleRevision(exam.id, r.id);
                        haptic('light');
                      }}
                      label={`Revision: ${r.text}`}
                    />
                  </div>
                ))}
              </div>
            )}
            <div className="input-row">
              <input
                className="input"
                placeholder="Add a topic to revise"
                value={item}
                onChange={(e) => setItem(e.target.value)}
                maxLength={200}
                aria-label="Revision topic"
              />
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  if (!item.trim()) return;
                  addRevision(exam.id, item);
                  setItem('');
                  haptic('light');
                }}
              >
                Add
              </button>
            </div>
          </div>

          <div className="row-between">
            <span className="stepper__label">Exam is over</span>
            <Switch
              checked={exam.done}
              onChange={(v) => {
                updateExam(exam.id, { done: v });
                haptic('light');
              }}
              label="Exam is over"
            />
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
          {exam ? 'Save' : 'Add it'}
        </button>
      </div>

      {exam &&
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
                deleteExam(exam.id);
                haptic('medium');
                notify('Exam deleted');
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
            Delete exam
          </button>
        ))}
    </Sheet>
  );
}
