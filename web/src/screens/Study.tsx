import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { Card, Empty, Stepper } from '../components/ui';
import { useToast } from '../components/Toast';
import { formatClock, formatDayLabel, formatMinutes, formatTimeOfDay, weekRange } from '../date';
import { studyMinutes, summaryLine, timerIsActive } from '../logic';
import { STUDY_SUBJECTS, type Entry } from '../types';

type WakeLockLike = { release: () => Promise<void> };

export function StudyScreen({ onEditEntry }: { onEditEntry: (entry: Entry) => void }) {
  const {
    entries,
    timer,
    timerMs,
    setTimerSubject,
    startTimer,
    pauseTimer,
    resumeTimer,
    discardTimer,
    finishTimer,
    addEntry,
  } = useStore();
  const notify = useToast();

  const [manualSubject, setManualSubject] = useState<string>(STUDY_SUBJECTS[0]);
  const [manualMinutes, setManualMinutes] = useState(30);
  const [error, setError] = useState<string | null>(null);

  const active = timerIsActive(timer);
  const lockRef = useRef<WakeLockLike | null>(null);

  // Keep the screen awake while a focus session runs (iOS 16.4+).
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockLike> };
    };
    if (!timer.running || !nav.wakeLock) return;
    let cancelled = false;
    nav.wakeLock
      .request('screen')
      .then((sentinel) => {
        if (cancelled) void sentinel.release();
        else lockRef.current = sentinel;
      })
      .catch(() => {
        // Not fatal — the timer itself is timestamp-based.
      });
    return () => {
      cancelled = true;
      void lockRef.current?.release().catch(() => {});
      lockRef.current = null;
    };
  }, [timer.running]);

  function handleFinish() {
    const saved = finishTimer();
    if (saved) notify(`Saved ${saved.minutes} min of ${saved.title}`);
    else notify('Nothing to save yet — let the timer run a few seconds.');
  }

  const week = weekRange(0);
  const weekStudy = studyMinutes(entries, week);
  const sessions = entries
    .filter((e) => e.kind === 'study')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <>
      <Card title="Focus session">
        <div className="chip-row" role="group" aria-label="Subject">
          {STUDY_SUBJECTS.map((s) => (
            <button
              key={s}
              type="button"
              className="chip chip--lavender"
              aria-pressed={timer.subject === s}
              disabled={active}
              onClick={() => setTimerSubject(s)}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="timer-face">
          <span className="timer-face__label">
            {timer.running ? 'Focusing' : active ? 'Paused' : 'Ready when you are'}
          </span>
          <span className="timer-face__clock" role="timer" aria-live="off">
            {formatClock(timerMs)}
          </span>
        </div>

        <div className="btn-row">
          {!active && (
            <button type="button" className="btn btn--lavender btn--block" onClick={startTimer}>
              Start focus session
            </button>
          )}
          {timer.running && (
            <>
              <button type="button" className="btn btn--ghost" onClick={pauseTimer}>
                Pause
              </button>
              <button type="button" className="btn btn--primary" onClick={handleFinish}>
                Finish
              </button>
            </>
          )}
          {active && !timer.running && (
            <>
              <button type="button" className="btn btn--lavender" onClick={resumeTimer}>
                Resume
              </button>
              <button type="button" className="btn btn--primary" onClick={handleFinish}>
                Finish
              </button>
            </>
          )}
        </div>

        {active && !timer.running && (
          <p className="tiny">Paused sessions keep their time, even if you close the app.</p>
        )}

        {active && (
          <button
            type="button"
            className="btn btn--danger btn--block"
            onClick={() => {
              discardTimer();
              notify('Session discarded');
            }}
          >
            Discard session
          </button>
        )}

        {active ? (
          <p className="tiny">Subject is locked while a session is running so the log stays accurate.</p>
        ) : (
          <p className="tiny">
            The timer keeps counting from timestamps, so locking your phone does not lose time.
          </p>
        )}
      </Card>

      <Card title="Log study time manually">
        <div className="field">
          <label className="field__label" htmlFor="manual-subject">
            Subject
          </label>
          <select
            id="manual-subject"
            className="select"
            value={manualSubject}
            onChange={(e) => setManualSubject(e.target.value)}
          >
            {STUDY_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <Stepper
          label="Minutes"
          value={manualMinutes}
          onChange={setManualMinutes}
          min={5}
          max={240}
          step={5}
          format={(v) => `${v} min`}
        />
        {error && <p className="error">{error}</p>}
        <button
          type="button"
          className="btn btn--outline btn--block"
          onClick={() => {
            const err = addEntry({ kind: 'study', title: manualSubject, minutes: manualMinutes });
            setError(err);
            if (!err) notify(`Logged ${manualMinutes} min of ${manualSubject}`);
          }}
        >
          Save study session
        </button>
      </Card>

      <Card title="Study history" action={<span className="tiny">{formatMinutes(weekStudy)} this week</span>} flush>
        {sessions.length === 0 ? (
          <Empty
            title="No sessions yet"
            body="Run the focus timer or log a session manually and it will show up here."
          />
        ) : (
          <div className="list">
            {sessions.map((e) => (
              <button
                key={e.id}
                type="button"
                className="list__item"
                onClick={() => onEditEntry(e)}
                aria-label={`Edit ${e.title} study session`}
              >
                <span className="list__icon list__icon--study" aria-hidden="true">
                  📕
                </span>
                <span className="list__body">
                  <span className="list__title">{e.title}</span>
                  <span className="list__meta">
                    {formatDayLabel(new Date(e.date))} · {formatTimeOfDay(e.date)}
                    {e.notes ? ` · ${e.notes}` : ''}
                  </span>
                </span>
                <span className="list__value accent-lavender">{summaryLine(e)}</span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
