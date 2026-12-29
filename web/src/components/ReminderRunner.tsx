import { useEffect } from 'react';
import { useStore } from '../store';
import { useToast } from './Toast';
import { dayRange } from '../date';
import { studyMinutes } from '../logic';
import { dueNow, localDateKey, reminderBody } from '../reminders';
import { useAppReady } from '../ready';

/**
 * The only thing in the app that raises a reminder.
 *
 * What it can honestly do: while LouiseFit is open, it checks the clock every
 * half minute and shows anything that has come due; when the app is opened, it
 * checks immediately, so a reminder whose time passed overnight is waiting.
 * What it cannot do: fire while the app is closed. A web app has no background
 * timer, and the platform will not run one — so nobody is ever told otherwise.
 *
 * A notification is shown when the browser has granted permission, and a toast
 * is shown either way: inside the app, this is the surface that always works.
 */
export function ReminderRunner() {
  const { reminders, firedReminders, settings, entries, markRemindersFired } = useStore();
  const notify = useToast();
  // The splash can be ten seconds on the first open of the day. A toast behind
  // it is a reminder she never sees, so nothing is said until the app is on
  // screen — the notice then fires on the first check after it lifts.
  const ready = useAppReady();

  useEffect(() => {
    if (!ready) return;

    function check() {
      const now = new Date();
      const day = localDateKey(now);
      const due = dueNow(reminders, now, firedReminders);

      // The evening study nudge used to live in Profile. It is the same rule —
      // past her time, behind her goal, once a day — expressed as one more
      // notice so there is a single place that decides what gets said.
      const clock = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes(),
      ).padStart(2, '0')}`;
      const nudgeKey = `study:evening:${day}`;
      const nudgeDue =
        settings.remindersEnabled &&
        clock >= settings.reminderTime &&
        !firedReminders.includes(nudgeKey) &&
        studyMinutes(entries, dayRange(now)) < settings.dailyStudyGoal;

      const notices: { key: string; title: string; body: string }[] = due.map((d) => ({
        key: d.key,
        title: d.reminder.title,
        body: reminderBody(d.reminder),
      }));
      if (nudgeDue) {
        notices.push({
          key: nudgeKey,
          title: 'Evening study reminder',
          body: "You haven't logged any study time today. A 15-minute session still counts.",
        });
      }
      if (notices.length === 0) return;

      const canNotify =
        typeof Notification !== 'undefined' && Notification.permission === 'granted';
      for (const notice of notices) {
        if (!canNotify) continue;
        try {
          new Notification(notice.title, {
            body: notice.body,
            icon: '/icon-192.png',
            tag: notice.key,
          });
        } catch {
          // Some browsers only allow a notification from a user gesture. The
          // toast below still shows it, so nothing is lost.
        }
      }

      const first = notices[0];
      notify(notices.length === 1 ? `Reminder · ${first.title}` : `${notices.length} reminders due`);
      markRemindersFired(notices.map((n) => n.key));
    }

    check();
    const id = window.setInterval(check, 30_000);
    const onVisible = () => {
      if (!document.hidden) check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [
    ready,
    reminders,
    firedReminders,
    settings.remindersEnabled,
    settings.reminderTime,
    settings.dailyStudyGoal,
    entries,
    notify,
    markRemindersFired,
  ]);

  return null;
}
