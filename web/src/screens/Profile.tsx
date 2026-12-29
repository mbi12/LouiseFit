import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Card, Group, Row, Section, Stepper, Switch } from '../components/ui';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { dayRange } from '../date';
import { studyMinutes } from '../logic';

const REMINDER_FLAG = 'louisefit:lastReminder';

export function ProfileScreen() {
  const { settings, updateSettings, entries, clearAllData, exportData } = useStore();
  const notify = useToast();
  const [confirmClear, setConfirmClear] = useState(false);
  const [permission, setPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  // Honest reminder behaviour: iOS will not let an installed web app schedule a
  // background local notification without a push server, so we check on open.
  useEffect(() => {
    if (!settings.remindersEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const now = new Date();
    const [h, m] = settings.reminderTime.split(':').map(Number);
    const due = new Date(now);
    due.setHours(h, m, 0, 0);
    if (now < due) return;

    const todayKey = now.toISOString().slice(0, 10);
    if (localStorage.getItem(REMINDER_FLAG) === todayKey) return;
    if (studyMinutes(entries, dayRange(now)) >= settings.dailyStudyGoal) return;

    new Notification('LouiseFit', {
      body: "You haven't logged any study time today. A 15-minute session still counts.",
      icon: '/icon-192.png',
    });
    localStorage.setItem(REMINDER_FLAG, todayKey);
  }, [settings.remindersEnabled, settings.reminderTime, settings.dailyStudyGoal, entries]);

  async function toggleReminders(next: boolean) {
    if (!next) {
      updateSettings({ remindersEnabled: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      notify('This browser cannot show notifications');
      return;
    }
    let result = Notification.permission;
    if (result === 'default') result = await Notification.requestPermission();
    setPermission(result);
    if (result !== 'granted') {
      notify('Notifications are blocked in Settings');
      updateSettings({ remindersEnabled: false });
      return;
    }
    updateSettings({ remindersEnabled: true });
    notify('Reminder on');
  }

  const initial = (settings.name.trim() || 'L').slice(0, 1).toUpperCase();

  return (
    <>
      <Section>
        <Card>
          <div className="row-between">
            <div className="row" style={{ gap: 14 }}>
              <span
                className="avatar"
                aria-hidden="true"
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 18,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 22,
                  fontWeight: 600,
                  color: '#2a0f1e',
                  background: 'linear-gradient(160deg, #ffc2d8, #ffb0cd)',
                  boxShadow: '0 0 22px rgba(255,176,205,.3)',
                }}
              >
                {initial}
              </span>
              <div className="stack">
                <span className="row__title">{settings.name.trim() || 'Your space'}</span>
                <span className="row__sub">Study · Move · Grow</span>
              </div>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="name">
              Display name
            </label>
            <input
              id="name"
              className="input"
              placeholder="Your first name"
              value={settings.name}
              maxLength={40}
              onChange={(e) => updateSettings({ name: e.target.value })}
            />
          </div>
          <p className="tiny">Used for the greeting on Home, and stored only on this device.</p>
        </Card>
      </Section>

      <Section title="Daily goal">
        <Card tight>
          <Stepper
            label="Focus per day"
            value={settings.dailyStudyGoal}
            onChange={(v) => updateSettings({ dailyStudyGoal: v })}
            min={5}
            max={600}
            step={5}
            format={(v) => `${v} min`}
          />
          <p className="tiny">Weekly targets on Progress are this goal × 7.</p>
        </Card>
      </Section>

      <Section title="Reminders">
        <Card tight>
          <div className="row-between">
            <div className="row" style={{ gap: 10 }}>
              <span className="row__icon">
                <Icon name="bell" size={17} />
              </span>
              <span className="row__title">Evening reminder</span>
            </div>
            <Switch
              checked={settings.remindersEnabled}
              onChange={(v) => void toggleReminders(v)}
              label="Evening study reminder"
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="reminder-time">
              Reminder time
            </label>
            <input
              id="reminder-time"
              className="input"
              type="time"
              value={settings.reminderTime}
              onChange={(e) => updateSettings({ reminderTime: e.target.value })}
            />
          </div>

          <p className="note">
            iOS limitation: an installed web app cannot fire a notification while it is closed
            without a push server. This reminder appears the next time you open LouiseFit after
            your reminder time, if you are behind your goal.
            {permission === 'denied' ? ' Notifications are currently blocked in iOS Settings.' : ''}
          </p>
        </Card>
      </Section>

      <Section title="Your data">
        <Group>
          <Row
            icon="download"
            tone="muted"
            title="Export JSON"
            sub="Save a copy of everything"
            chevron
            onClick={() => {
              exportData();
              notify('Backup downloaded');
            }}
          />
          <Row
            icon="lock"
            tone="muted"
            title="Private on this device"
            sub="No account, no server, no analytics"
          />
          <Row
            icon="trash"
            tone="peach"
            title="Clear all data"
            sub={`${entries.length} entries stored`}
            chevron
            onClick={() => setConfirmClear(true)}
          />
        </Group>

        {confirmClear && (
          <Card tight>
            <p className="muted" style={{ margin: 0 }}>
              This deletes every entry and resets your goal. It cannot be undone.
            </p>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => setConfirmClear(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  clearAllData();
                  setConfirmClear(false);
                  notify('All data cleared');
                }}
              >
                Delete everything
              </button>
            </div>
          </Card>
        )}
      </Section>

      <Section title="Install">
        <Card tight>
          <div className="row-between">
            <div className="row" style={{ gap: 10 }}>
              <span className="row__icon row__icon--lavender">
                <Icon name="sparkle" size={17} />
              </span>
              <div className="stack">
                <span className="row__title">Add to Home Screen</span>
                <span className="row__sub">Safari → Share → Add to Home Screen</span>
              </div>
            </div>
          </div>
          <p className="tiny">
            LouiseFit 1.0 · {entries.length} entries · works offline once installed
          </p>
        </Card>
      </Section>
    </>
  );
}
