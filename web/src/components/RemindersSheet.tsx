import { useState } from 'react';
import { useStore } from '../store';
import { Card, Empty, Row, Segmented, Sheet, Switch } from './ui';
import { Icon, type IconName } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import {
  REMINDER_KINDS,
  WEEKDAY_ORDER,
  WEEKDAY_NAMES,
  defaultTitle,
  describeNext,
  describeWhen,
  draftReminder,
  nextUp,
  validTime,
} from '../reminders';
import type { Reminder, ReminderKind } from '../types';
import { dayKey } from '../date';

const KIND_ICONS: Record<ReminderKind, IconName> = {
  workout: 'dumbbell',
  study: 'book',
  assignment: 'flag',
  exam: 'target',
  habit: 'check',
  water: 'bolt',
  custom: 'bell',
};

type Repeat = 'daily' | 'weekdays' | 'weekends' | 'days' | 'once';

const REPEAT_OPTIONS: { value: Repeat; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekends', label: 'Weekends' },
  { value: 'days', label: 'Pick days' },
  { value: 'once', label: 'One date' },
];

function repeatOf(reminder: Reminder): Repeat {
  if (reminder.date) return 'once';
  const days = [...reminder.days].sort((a, b) => a - b);
  if (days.length === 0 || days.length === 7) return 'daily';
  if (days.join(',') === '1,2,3,4,5') return 'weekdays';
  if (days.join(',') === '0,6') return 'weekends';
  return 'days';
}

function daysFor(mode: Repeat, chosen: number[]): number[] {
  if (mode === 'daily') return [];
  if (mode === 'weekdays') return [1, 2, 3, 4, 5];
  if (mode === 'weekends') return [0, 6];
  return [...new Set(chosen)].sort((a, b) => a - b);
}

/**
 * Her reminders, in one place: what is on, what is next, and the plain truth
 * about when they can actually appear. Adding and editing happen in this sheet
 * rather than behind another — one screen, one back.
 */
export function RemindersSheet({ onClose }: { onClose: () => void }) {
  const {
    settings,
    updateSettings,
    reminders,
    saveReminder,
    deleteReminder,
  } = useStore();
  const notify = useToast();

  const [permission, setPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [mode, setMode] = useState<Repeat>('daily');
  const [confirmDelete, setConfirmDelete] = useState(false);

  function startNew(kind: ReminderKind = 'custom') {
    const draft = draftReminder(kind);
    setEditing(draft);
    setMode('daily');
    setConfirmDelete(false);
    haptic('light');
  }

  function startEdit(reminder: Reminder) {
    setEditing({ ...reminder });
    setMode(repeatOf(reminder));
    setConfirmDelete(false);
    haptic('light');
  }

  function patch(next: Partial<Reminder>) {
    setEditing((current) => (current ? { ...current, ...next } : current));
  }

  function commit() {
    if (!editing) return;
    const title = editing.title.trim();
    if (!title) {
      notify('Give the reminder a name first');
      return;
    }
    saveReminder({
      ...editing,
      title,
      time: validTime(editing.time) ? editing.time : '18:00',
      days: daysFor(mode, editing.days),
      date:
        mode === 'once'
          ? editing.date && /^\d{4}-\d{2}-\d{2}$/.test(editing.date)
            ? editing.date
            : dayKey(new Date())
          : undefined,
    });
    notify(editing.id ? 'Reminder updated' : 'Reminder saved');
    haptic('medium');
    setEditing(null);
    setConfirmDelete(false);
  }

  async function askPermission() {
    if (typeof Notification === 'undefined') {
      notify('This browser cannot show notifications');
      return;
    }
    let result = Notification.permission;
    if (result === 'default') result = await Notification.requestPermission();
    setPermission(result);
    notify(
      result === 'granted'
        ? 'Notifications allowed'
        : result === 'denied'
          ? 'Notifications are blocked in Settings'
          : 'Notifications not allowed yet',
    );
    haptic(result === 'granted' ? 'medium' : 'light');
  }

  function sendTest() {
    try {
      new Notification('LouiseFit', {
        body: 'This is what a reminder looks like.',
        icon: '/icon-192.png',
      });
      notify('Test notification sent');
    } catch {
      notify('The browser would not show it — check Settings');
    }
  }

  const upcoming = nextUp(reminders, new Date());
  const onCount = reminders.filter((r) => r.enabled).length;

  if (editing) {
    return (
      <Sheet title={editing.id ? 'Edit reminder' : 'New reminder'} onClose={() => setEditing(null)}>
        <div className="field">
          <label className="field__label" htmlFor="reminder-title">
            What it is
          </label>
          <input
            id="reminder-title"
            className="input"
            value={editing.title}
            maxLength={60}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </div>

        <div className="field">
          <span className="field__label" id="reminder-kind-label">
            Kind
          </span>
          <div className="chip-row" role="group" aria-labelledby="reminder-kind-label">
            {REMINDER_KINDS.map(({ kind, label }) => (
              <button
                key={kind}
                type="button"
                className="chip"
                aria-pressed={editing.kind === kind}
                onClick={() => {
                  const wasDefault = editing.title === defaultTitle(editing.kind);
                  patch({ kind, title: wasDefault ? defaultTitle(kind) : editing.title });
                  haptic('light');
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="reminder-when">
            Time
          </label>
          <input
            id="reminder-when"
            className="input"
            type="time"
            value={editing.time}
            onChange={(e) => patch({ time: e.target.value })}
          />
        </div>

        <Segmented label="How often" options={REPEAT_OPTIONS} value={mode} onChange={setMode} />

        {mode === 'days' && (
          <div className="chip-row" role="group" aria-label="Days of the week">
            {WEEKDAY_ORDER.map((day) => (
              <button
                key={day}
                type="button"
                className="chip"
                aria-pressed={editing.days.includes(day)}
                aria-label={WEEKDAY_NAMES[day]}
                onClick={() => {
                  const has = editing.days.includes(day);
                  patch({
                    days: has ? editing.days.filter((d) => d !== day) : [...editing.days, day],
                  });
                  haptic('light');
                }}
              >
                {WEEKDAY_NAMES[day]}
              </button>
            ))}
          </div>
        )}

        {mode === 'once' && (
          <div className="field">
            <label className="field__label" htmlFor="reminder-date">
              Date
            </label>
            <input
              id="reminder-date"
              className="input"
              type="date"
              value={editing.date ?? dayKey(new Date())}
              onChange={(e) => patch({ date: e.target.value })}
            />
          </div>
        )}

        <div className="row-between" style={{ marginTop: 14 }}>
          <span className="stepper__label">Switched on</span>
          <Switch
            checked={editing.enabled}
            onChange={(v) => patch({ enabled: v })}
            label="Reminder switched on"
          />
        </div>

        <button type="button" className="btn btn--block" onClick={commit} style={{ marginTop: 16 }}>
          {editing.id ? 'Save reminder' : 'Add reminder'}
        </button>

        {editing.id && (
          <button
            type="button"
            className="btn btn--secondary btn--block"
            style={{ marginTop: 8 }}
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                haptic('light');
                return;
              }
              deleteReminder(editing.id);
              notify('Reminder deleted');
              haptic('medium');
              setEditing(null);
              setConfirmDelete(false);
            }}
          >
            {confirmDelete ? 'Tap again to delete it' : 'Delete reminder'}
          </button>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title="Reminders" onClose={onClose}>
      <Card>
        <div className="row-between">
          <span className="hero__eyebrow">On this phone</span>
          <Icon name="bell" size={18} />
        </div>
        <p className="wellness__line">
          Reminders appear while LouiseFit is open, and the first time you open it after their time
          has passed. They cannot wake the phone while the app is closed — a web app has no
          background timer, and LouiseFit does not pretend otherwise.
        </p>
        <p className="tiny">
          {upcoming
            ? `Next: ${upcoming.reminder.title} · ${describeNext(upcoming.reminder, upcoming.at, new Date())}.`
            : onCount > 0
              ? 'Nothing else is scheduled in the next month.'
              : 'Nothing is scheduled yet.'}{' '}
          {onCount === 0 ? 'No reminders are switched on.' : `${onCount} switched on.`}
        </p>
      </Card>

      <Card flat>
        <div className="row-between">
          <div>
            <span className="field__label">Notifications</span>
            <p className="tiny">
              {permission === 'granted'
                ? 'Allowed. A reminder will also appear on the phone itself.'
                : permission === 'denied'
                  ? 'Blocked. iPhone: Settings › Notifications › LouiseFit.'
                  : permission === 'unsupported'
                    ? 'This browser has none. Reminders still appear inside the app.'
                    : 'Not asked yet. Until you allow them, reminders show inside the app only.'}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button type="button" className="btn btn--sm" onClick={() => void askPermission()}>
              Allow notifications
            </button>
          )}
          {permission === 'granted' && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={sendTest}>
              Send a test
            </button>
          )}
        </div>
      </Card>

      <Card flat>
        <div className="row-between">
          <div>
            <span className="field__label">Evening study nudge</span>
            <p className="tiny">
              Once a day, after this time, only if you are behind your daily goal. It never counts a
              missed day against you.
            </p>
          </div>
          <Switch
            checked={settings.remindersEnabled}
            onChange={(v) => {
              if (!v) {
                updateSettings({ remindersEnabled: false });
                return;
              }
              void askPermission().then(() => updateSettings({ remindersEnabled: true }));
            }}
            label="Evening study nudge"
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="reminder-nudge-time">
            After
          </label>
          <input
            id="reminder-nudge-time"
            className="input"
            type="time"
            value={settings.reminderTime}
            onChange={(e) => {
              if (validTime(e.target.value)) updateSettings({ reminderTime: e.target.value });
            }}
          />
        </div>
      </Card>

      <div className="row-between" style={{ margin: '18px 0 8px' }}>
        <span className="field__label">Your reminders</span>
        <button type="button" className="section__action" onClick={() => startNew()}>
          + Add
        </button>
      </div>

      {reminders.length === 0 ? (
        <Empty
          icon="bell"
          title="No reminders yet"
          body="A reminder is a time and a day — nothing to set up in advance. Pick a kind to start."
          action={
            <div className="chip-row" role="group" aria-label="Start a reminder">
              {(['workout', 'study', 'habit', 'water'] as ReminderKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="chip"
                  onClick={() => startNew(kind)}
                >
                  {defaultTitle(kind)}
                </button>
              ))}
            </div>
          }
        />
      ) : (
        <Card flat>
          {reminders.map((reminder) => (
            <Row
              key={reminder.id}
              icon={KIND_ICONS[reminder.kind]}
              tone={reminder.enabled ? 'pink' : 'muted'}
              title={reminder.title}
              sub={reminder.enabled ? describeWhen(reminder) : `Off · ${describeWhen(reminder)}`}
              onClick={() => startEdit(reminder)}
              chevron
              ariaLabel={`Edit ${reminder.title}`}
            />
          ))}
        </Card>
      )}

      <p className="note" style={{ marginTop: 12 }}>
        Times use this phone's clock, and the days are the days you picked here. Changing the
        phone's time zone moves them with it.
      </p>
    </Sheet>
  );
}
