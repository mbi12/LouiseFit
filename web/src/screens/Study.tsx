import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import {
  Card,
  Empty,
  Group,
  ProgressRing,
  Row,
  Section,
  Segmented,
  Stepper,
} from '../components/ui';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  formatClock,
  formatDayLabel,
  formatMinutes,
  formatTimeOfDay,
  localStamp,
  weekRange,
} from '../date';
import { studyMinutes, summaryLine, timerIsActive } from '../logic';
import { subjectOptions, type Entry } from '../types';
import { haptic } from '../haptics';

type WakeLockLike = { release: () => Promise<void> };

const TARGETS = [15, 25, 50];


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
    settings,
    addSubject,
  } = useStore();
  const notify = useToast();

  const [manualSubject, setManualSubject] = useState<string>(subjectOptions(settings.subjects)[0]);
  const [manualCustom, setManualCustom] = useState('');
  const [manualMinutes, setManualMinutes] = useState(30);
  const [manualWhen, setManualWhen] = useState(() => localStamp(new Date()));
  const [target, setTarget] = useState(25);
  const [error, setError] = useState<string | null>(null);

  const active = timerIsActive(timer);
  const lockRef = useRef<WakeLockLike | null>(null);

  const fraction = Math.min(1, timerMs / (target * 60_000));
  const stateText = timer.running ? 'Focusing' : active ? 'Paused' : 'Ready';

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
        // Not fatal — the timer is timestamp-based.
      });
    return () => {
      cancelled = true;
      void lockRef.current?.release().catch(() => {});
      lockRef.current = null;
    };
  }, [timer.running]);

  function handleFinish() {
    const saved = finishTimer();
    if (saved) {
      haptic('medium');
      notify(`Saved ${saved.minutes} min of ${saved.title}`);
    } else {
      haptic('light');
      notify('Nothing to save yet — let the timer run a few seconds.');
    }
  }

  // "Other" is how she adds her own subject: type it once and it stays in the list.
  const subjects = subjectOptions(settings.subjects);
  const isCustom = manualSubject === 'Other';
  const manualTitle = isCustom ? manualCustom.trim() || 'Other' : manualSubject;

  const week = weekRange(0);
  const weekStudy = studyMinutes(entries, week);
  const sessions = entries
    .filter((e) => e.kind === 'study')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <>
      <Section>
        <Card>
          <div className="row-between">
            <span className="hero__eyebrow" >
              Focus session
            </span>
            <span className="tiny">{timer.subject}</span>
          </div>

          <div className="chip-row" role="group" aria-label="Subject">
            {subjects.map((s) => (
              <button
                key={s}
                type="button"
                className="chip chip--accent"
                aria-pressed={timer.subject === s}
                disabled={active}
                onClick={() => setTimerSubject(s)}
              >
                {s}
              </button>
            ))}
          </div>

          {!active && (
            <Segmented
              label="Session length"
              value={String(target)}
              onChange={(v) => setTarget(Number(v))}
              options={TARGETS.map((t) => ({ value: String(t), label: `${t} min` }))}
            />
          )}

          <div className="timer">
            <ProgressRing
              fraction={fraction}
              label={formatClock(timerMs)}
              sub={`of ${target} min`}
              size={200}
              stroke={14}
            />
            <span className="timer__state">{stateText}</span>
          </div>

          <div className="timer__actions">
            {!active && (
              <button
                type="button"
                className="btn btn--primary btn--block"
                onClick={() => {
                  haptic('light');
                  startTimer();
                }}
              >
                <Icon name="play" size={17} />
                Start focus session
              </button>
            )}
            {timer.running && (
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    haptic('light');
                    pauseTimer();
                  }}
                >
                  <Icon name="pause" size={17} />
                  Pause
                </button>
                <button type="button" className="btn btn--primary" onClick={handleFinish}>
                  <Icon name="check" size={17} />
                  Finish
                </button>
              </>
            )}
            {active && !timer.running && (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    haptic('light');
                    resumeTimer();
                  }}
                >
                  <Icon name="play" size={17} />
                  Resume
                </button>
                <button type="button" className="btn btn--secondary" onClick={handleFinish}>
                  <Icon name="check" size={17} />
                  Finish
                </button>
              </>
            )}
          </div>

          {active && (
            <button
              type="button"
              className="btn btn--danger btn--sm btn--block"
              onClick={() => {
                discardTimer();
                haptic('light');
                notify('Session discarded');
              }}
            >
              Discard session
            </button>
          )}

          <p className="timer__hint">
            {active
              ? 'Subject is locked while running so the log stays accurate. Time comes from timestamps, so locking your phone loses nothing.'
              : 'Time is derived from timestamps — locking your phone or closing the app never loses a session.'}
          </p>
        </Card>
      </Section>

      <Section title="Log time manually">
        <Card>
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
              {subjects.map((s) => (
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
          {isCustom && (
            <div className="field">
              <label className="field__label" htmlFor="manual-custom">
                Name it
              </label>
              <input
                id="manual-custom"
                className="input"
                placeholder="e.g. Biology"
                value={manualCustom}
                onChange={(e) => setManualCustom(e.target.value)}
                maxLength={30}
              />
            </div>
          )}
          <div className="field">
            <label className="field__label" htmlFor="manual-when">
              When
            </label>
            <input
              id="manual-when"
              className="input"
              type="datetime-local"
              value={manualWhen}
              onChange={(e) => setManualWhen(e.target.value)}
            />
          </div>
          {error && <p className="error">{error}</p>}
          <button
            type="button"
            className="btn btn--secondary btn--block"
            onClick={() => {
              const when = new Date(manualWhen);
              if (Number.isNaN(when.getTime())) {
                setError('That date and time could not be read.');
                return;
              }
              const err = addEntry(
                { kind: 'study', title: manualTitle, minutes: manualMinutes },
                when,
              );
              if (!err && isCustom) addSubject(manualTitle);
              if (!err) haptic('medium');
              setError(err);
              if (!err) {
                notify(`Logged ${manualMinutes} min of ${manualTitle}`);
                // Back to now, so a second entry isn't written to yesterday.
                setManualWhen(localStamp(new Date()));
                setManualCustom('');
              }
            }}
          >
            Save study session
          </button>
        </Card>
      </Section>

      <Section
        title="History"
        action={<span className="section__action">{formatMinutes(weekStudy)} this week</span>}
      >
        {sessions.length === 0 ? (
          <Card>
            <Empty
              icon="book"
              title="No sessions yet"
              body="Run the focus timer or log time manually and it will show up here."
            />
          </Card>
        ) : (
          <Group>
            {sessions.map((e) => (
              <Row
                key={e.id}
                icon="book"
                tone="lavender"
                title={e.title}
                sub={`${formatDayLabel(new Date(e.date))} · ${formatTimeOfDay(e.date)}${
                  e.notes ? ` · ${e.notes}` : ''
                }`}
                value={summaryLine(e)}
                chevron
                onClick={() => onEditEntry(e)}
                ariaLabel={`Edit ${e.title} study session`}
              />
            ))}
          </Group>
        )}
      </Section>
    </>
  );
}
