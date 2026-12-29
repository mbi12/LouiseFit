import { useState } from 'react';
import { useStore } from '../store';
import { Sheet } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { subjectOptions, type StudyNote } from '../types';
import { formatDayLabel } from '../date';

/** A note about a subject, or attached to the session it came from. */
export function NoteSheet({
  note,
  subject,
  entryId,
  onClose,
}: {
  note?: StudyNote;
  subject?: string;
  entryId?: string;
  onClose: () => void;
}) {
  const { settings, addNote, deleteNote, entries } = useStore();
  const notify = useToast();
  const subjects = subjectOptions(settings.subjects);

  const [chosen, setChosen] = useState(note?.subject ?? subject ?? subjects[0]);
  const [body, setBody] = useState(note?.body ?? '');
  const [link, setLink] = useState(note?.entryId ?? entryId ?? '');
  const [error, setError] = useState<string | null>(null);

  const recentSessions = entries
    .filter((e) => e.kind === 'study')
    .slice(0, 8);
  const [confirming, setConfirming] = useState(false);

  return (
    <Sheet title={note ? 'Edit note' : 'New note'} onClose={onClose}>
      <div className="field">
        <label className="field__label" htmlFor="note-subject">
          Subject
        </label>
        <select
          id="note-subject"
          className="input"
          value={chosen}
          onChange={(e) => setChosen(e.target.value)}
        >
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label className="field__label" htmlFor="note-body">
          The note
        </label>
        <textarea
          id="note-body"
          className="input"
          rows={7}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={4000}
          placeholder="What do you want to remember?"
        />
      </div>

      {!note && recentSessions.length > 0 && (
        <div className="field">
          <label className="field__label" htmlFor="note-link">
            From a session (optional)
          </label>
          <select
            id="note-link"
            className="input"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          >
            <option value="">No session</option>
            {recentSessions.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title} · {formatDayLabel(new Date(e.date))}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="error">{error}</p>}

      <div className="btn-row">
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            if (!body.trim()) {
              setError('There is nothing written yet.');
              return;
            }
            if (note) {
              // Notes keep their first timestamp; editing is not a new note.
              deleteNote(note.id);
              addNote(chosen, body, note.entryId);
              notify('Note updated');
            } else {
              addNote(chosen, body, link || undefined);
              notify('Note saved');
            }
            haptic('medium');
            onClose();
          }}
        >
          <Icon name="check" size={17} />
          Save note
        </button>
      </div>

      {note &&
        (confirming ? (
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={() => setConfirming(false)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                deleteNote(note.id);
                haptic('medium');
                notify('Note deleted');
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
            Delete note
          </button>
        ))}
    </Sheet>
  );
}
