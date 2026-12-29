import { useMemo, useState } from 'react';
import { useStore } from '../../store';
import { Card, Empty, Section } from '../../components/ui';
import { NoteSheet } from '../../components/NoteSheet';
import { formatDayLabel, formatTimeOfDay } from '../../date';
import { searchNotes } from '../../study';
import { subjectOptions, type StudyNote } from '../../types';

export function NotesTab() {
  const { notes, settings } = useStore();
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('All');
  const [sheet, setSheet] = useState<{ open: boolean; note?: StudyNote }>({ open: false });

  const subjects = subjectOptions(settings.subjects);
  const shown = useMemo(() => searchNotes(notes, query, subject), [notes, query, subject]);

  return (
    <Section
      title="Notes"
      action={
        <button type="button" className="section__action" onClick={() => setSheet({ open: true })}>
          + New
        </button>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="note-search">
          Search
        </label>
        <input
          id="note-search"
          className="input"
          type="search"
          placeholder="Anything you have written"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="chip-row" role="group" aria-label="Filter by subject">
        {['All', ...subjects].map((s) => (
          <button
            key={s}
            type="button"
            className="chip"
            aria-pressed={subject === s}
            onClick={() => setSubject(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card>
          <Empty
            icon="book"
            title={notes.length === 0 ? 'No notes yet' : 'Nothing matches'}
            body={
              notes.length === 0
                ? 'Write down the thing you keep having to look up. Notes stay on this device with everything else.'
                : 'Try a shorter word, or a different subject.'
            }
            action={
              <button
                type="button"
                className="btn btn--secondary btn--block"
                onClick={() => setSheet({ open: true })}
              >
                Write a note
              </button>
            }
          />
        </Card>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {shown.map((n) => (
            <button
              type="button"
              className="note-card"
              key={n.id}
              onClick={() => setSheet({ open: true, note: n })}
              aria-label={`Edit note about ${n.subject}`}
            >
              <span className="note-card__head">
                <span className={`note-card__dot swatch--${settings.subjectInfo[n.subject]?.color ?? 'blush'}`} />
                <span className="note-card__subject">{n.subject}</span>
                <span className="note-card__when">
                  {formatDayLabel(new Date(n.createdAt))} · {formatTimeOfDay(n.createdAt)}
                </span>
              </span>
              <span className="note-card__body">{n.body}</span>
            </button>
          ))}
        </div>
      )}

      {sheet.open && <NoteSheet note={sheet.note} subject={subject === 'All' ? undefined : subject} onClose={() => setSheet({ open: false })} />}
    </Section>
  );
}
