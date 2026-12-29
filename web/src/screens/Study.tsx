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
import { POMODORO_PRESETS, subjectOptions, type Entry } from '../types';
import { haptic } from '../haptics';
import { WorkTab } from './study/Work';
import { PlanTab } from './study/Plan';
import { NotesTab } from './study/Notes';
import { SubjectSheet } from '../components/SubjectSheet';
import { blockFraction, isPreset, subjectBreakdown, todaySlots } from '../study';

type WakeLockLike = { release: () => Promise<void> };

type StudyTab = 'focus' | 'work' | 'plan' | 'notes';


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
    slots,
    setPomodoro,
    startBreak,
    endBreak,
    breakLeft,
  } = useStore();
  const notify = useToast();

  const [manualSubject, setManualSubject] = useState<string>(subjectOptions(settings.subjects)[0]);
  const [manualCustom, setManualCustom] = useState('');
  const [manualMinutes, setManualMinutes] = useState(30);
  const [manualWhen, setManualWhen] = useState(() => localStamp(new Date()));
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<StudyTab>('focus');
  const [subjectSheet, setSubjectSheet] = useState<{ open: boolean; name: string; create?: boolean }>({
    open: false,
    name: '',
  });
  const notifiedRef = useRef(false);

  const active = timerIsActive(timer);
  const lockRef = useRef<WakeLockLike | null>(null);

  const focusMin = settings.pomodoro.focus;
  const fraction = blockFraction(timerMs, focusMin);
  const blockDone = active && timerMs >= focusMin * 60_000;
  const onBreak = breakLeft !== null && breakLeft > 0;
  const stateText = onBreak ? 'On a break' : timer.running ? 'Focusing' : active ? 'Paused' : 'Ready';

  // One notification per completed block, only if she has allowed them.
  useEffect(() => {
    if (!blockDone || timer.running) return;
    if (notifiedRef.current) return;
    notifiedRef.current = true;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      new Notification('Focus block done', {
        body: `${focusMin} minutes of ${timer.subject}. Take the break.`,
        tag: 'louisefit-block',
      });
    } catch {
      // Some browsers only allow this from a service worker; the banner is on screen anyway.
    }
  }, [blockDone, timer.running, focusMin, timer.subject]);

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
        <Segmented
          label="Study section"
          value={tab}
          options={[
            { value: 'focus', label: 'Focus' },
            { value: 'work', label: 'Work' },
            { value: 'plan', label: 'Plan' },
            { value: 'notes', label: 'Notes' },
          ]}
          onChange={(v) => setTab(v as StudyTab)}
        />
      </Section>

      {tab === 'work' && <WorkTab />}
      {tab === 'plan' && <PlanTab />}
      {tab === 'notes' && <NotesTab />}

      {tab === 'focus' && (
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
            <div className="chip-row" role="group" aria-label="Focus rhythm">
              {POMODORO_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="chip"
                  aria-pressed={isPreset(settings.pomodoro, p.focus, p.break)}
                  onClick={() => {
                    setPomodoro({ focus: p.focus, break: p.break });
                    haptic('light');
                  }}
                >
                  {p.label}
                </button>
              ))}
              <span className="tiny" style={{ alignSelf: 'center' }}>
                {settings.pomodoro.focus} focus · {settings.pomodoro.break} break
              </span>
            </div>
          )}

          <div className="timer">
            <ProgressRing
              fraction={onBreak ? 1 : fraction}
              label={onBreak ? formatClock((breakLeft ?? 0) * 1000) : formatClock(timerMs)}
              sub={onBreak ? 'break' : `of ${focusMin} min`}
              size={200}
              stroke={14}
            />
            <span className="timer__state">{stateText}</span>
          </div>

          {onBreak && (
            <div className="summary__best">
              <Icon name="clock" size={16} />
              <span>
                Break · {breakLeft !== null ? `${Math.floor(breakLeft / 60)}:${String(breakLeft % 60).padStart(2, '0')}` : ''} left.
                Stand up, look at something far away.
              </span>
            </div>
          )}
          {onBreak && (
            <button
              type="button"
              className="btn btn--secondary btn--block"
              onClick={() => {
                endBreak();
                haptic('light');
              }}
            >
              <Icon name="play" size={17} />
              Back to focus
            </button>
          )}

          {blockDone && !onBreak && (
            <>
              <div className="summary__best">
                <Icon name="check" size={16} />
                <span>
                  Block done · {focusMin} minutes of {timer.subject}. Finish it to log the session, or
                  take the break and carry on.
                </span>
              </div>
              <button
                type="button"
                className="btn btn--secondary btn--block"
                onClick={() => {
                  startBreak();
                  haptic('medium');
                }}
              >
                <Icon name="clock" size={17} />
                Take a break
              </button>
            </>
          )}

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

      <Section
        title="Subjects"
        action={
          <button
            type="button"
            className="section__action"
            onClick={() => setSubjectSheet({ open: true, name: '', create: true })}
          >
            + New
          </button>
        }
      >
        <Group>
          {subjects.map((name) => {
            const info = settings.subjectInfo[name];
            const minutes = subjectBreakdown(entries).find((s) => s.subject === name)?.minutes ?? 0;
            const goal = info?.weeklyGoal ?? 0;
            return (
              <Row
                key={name}
                icon={info?.icon ?? 'book'}
                tone="lavender"
                title={name}
                sub={
                  goal > 0
                    ? `${minutes} of ${goal} min a week`
                    : minutes > 0
                      ? `${minutes} min logged`
                      : 'No target yet'
                }
                value={info?.note ? 'Info' : undefined}
                chevron
                onClick={() => setSubjectSheet({ open: true, name })}
                ariaLabel={`Edit subject ${name}`}
              />
            );
          })}
        </Group>
        <p className="tiny">
          Today&rsquo;s timetable:{' '}
          {todaySlots(slots).length === 0
            ? 'nothing scheduled.'
            : todaySlots(slots)
                .map((s) => `${s.start} ${s.subject}`)
                .join(' · ')}
        </p>
      </Section>
      </>
      )}

      {subjectSheet.open && (
        <SubjectSheet
          subject={subjectSheet.name}
          create={subjectSheet.create}
          onClose={() => setSubjectSheet({ open: false, name: '' })}
        />
      )}
    </>
  );
}
