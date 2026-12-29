import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Card, Stepper, Switch } from '../components/ui';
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

  return (
    <>
      <Card title="Your details">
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
        <p className="tiny">Used only for the greeting on Home. Stored on this device.</p>
      </Card>

      <Card title="Study goal">
        <Stepper
          label="Daily focus goal"
          value={settings.dailyStudyGoal}
          onChange={(v) => updateSettings({ dailyStudyGoal: v })}
          min={5}
          max={600}
          step={5}
          format={(v) => `${v} min`}
        />
        <p className="tiny">Weekly targets on Progress are this goal × 7.</p>
      </Card>

      <Card title="Reminders">
        <div className="goal-row">
          <span>Evening study reminder</span>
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
          Limited by iOS: an installed web app cannot fire a notification while it is closed
          unless it has a push server. This reminder appears the next time you open LouiseFit
          after your reminder time, if you have not hit your goal. {permission === 'denied'
            ? 'Notifications are currently blocked in iOS Settings.'
            : ''}
        </p>
      </Card>

      <Card title="Your data">
        <p className="muted" style={{ margin: 0 }}>
          Everything you log stays in this browser on this device. There is no account, no server
          and no analytics.
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn--outline" onClick={exportData}>
            Export JSON
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              exportData();
              notify('Backup started');
            }}
          >
            Back up first
          </button>
        </div>
        {confirmClear ? (
          <div className="btn-row">
            <button type="button" className="btn btn--outline" onClick={() => setConfirmClear(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                clearAllData();
                setConfirmClear(false);
                notify('All data cleared');
              }}
            >
              Delete everything
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--danger btn--block"
            onClick={() => setConfirmClear(true)}
          >
            Clear all data
          </button>
        )}
      </Card>

      <Card title="Add to Home Screen">
        <p className="muted" style={{ margin: 0 }}>
          In Safari, tap the Share button, then <strong>Add to Home Screen</strong>. LouiseFit then
          opens full screen with its own icon and works offline.
        </p>
        <p className="tiny">
          LouiseFit 1.0 · {entries.length} entries stored · built as a PWA
        </p>
      </Card>
    </>
  );
}
