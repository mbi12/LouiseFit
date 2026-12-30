import { useMemo } from 'react';
import { useStore } from '../store';
import { Card } from './ui';
import { Icon } from './Icon';
import { nextNote, noteHeading } from '../notes';
import { useAppReady } from '../ready';

/**
 * A note from him, on the day it means something — the first session, a week
 * running, the night before an exam. It sits at the top of Home until she has
 * read it, and then it stays read: the id is remembered, so no note repeats and
 * nothing is ever shown for something she did not do.
 */
export function FromHim() {
  const { entries, exams, settings, markNotesSeen } = useStore();
  const ready = useAppReady();

  const note = useMemo(() => {
    // Behind the splash she would never see it, so it waits its turn.
    if (!ready) return null;
    return nextNote({
      entries,
      exams,
      now: new Date(),
      seen: settings.seenNotes,
    });
  }, [ready, entries, exams, settings.seenNotes]);

  if (!note) return null;

  return (
    <Card tone="pink">
      <div className="row-between">
        <span className="hero__eyebrow">
          <Icon name="sparkle" size={14} strokeWidth={2} /> A note for you
        </span>
        <span className="tiny">{noteHeading(note.id)}</span>
      </div>
      <p className="from-him__text">{note.text}</p>
      <button
        type="button"
        className="btn btn--secondary btn--sm"
        onClick={() => markNotesSeen([note.id])}
      >
        Read
      </button>
    </Card>
  );
}
