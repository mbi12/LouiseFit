import { useRef, useState } from 'react';
import { readNotes, noteHeading } from '../notes';
import { useStore } from '../store';
import { Card, Group, Row, Section, Stepper, Switch } from '../components/ui';
import { DASHBOARD_CARDS } from '../types';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { formatFullDate, greeting } from '../date';
import { backupIsDue } from '../backup';
import { haptic } from '../haptics';
import { CloudSheet, type CloudMode } from '../components/CloudSheet';
import { cloudStatusLine } from '../components/SaveCopy';
import { readPhoto } from '../avatar';
import { clearOnboarded } from '../onboarding';
import { STORAGE_KEYS, privacyInventory, presentKeys, sensitiveThings } from '../privacy';
import { RemindersSheet } from '../components/RemindersSheet';
import { nextUp, describeNext } from '../reminders';

/** One line under the photo buttons, so the state is never a guess. */
function _settingsLine(avatar: string | undefined, busy: boolean, error: string | null): string {
  if (error) return error;
  if (busy) return 'Shrinking it…';
  return avatar ? 'Saved on this phone, 160 px' : 'A small square is enough';
}

export function ProfileScreen() {
  const {
    settings,
    updateSettings,
    entries,
    clearAllData,
    exportData,
    importData,
    setCycle,
    cloud,
    cloudBusy,
    syncCloud,
    stopCloud,
  } = useStore();
  const { checkins, habits, assignments, exams, notes, slots, reminders } = useStore();
  const notify = useToast();
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [weight, setWeight] = useState(settings.bodyWeightKg ? String(settings.bodyWeightKg) : '');
  const photoRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  async function choosePhoto(file: File) {
    setPhotoError(null);
    setPhotoBusy(true);
    const result = await readPhoto(file);
    setPhotoBusy(false);
    if (!result.dataUrl) {
      setPhotoError(result.error ?? 'That photo could not be used.');
      haptic('light');
      return;
    }
    updateSettings({ avatar: result.dataUrl });
    haptic('medium');
    notify('Photo saved');
  }

  async function restore(file: File) {
    setImportError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setImportError('That file is not readable as a backup.');
      haptic('light');
      return;
    }
    const result = importData(parsed);
    if (!result.ok) {
      setImportError(result.error);
      haptic('light');
      return;
    }
    haptic('medium');
    const parts = [`Restored ${result.added} ${result.added === 1 ? 'entry' : 'entries'}`];
    if (result.skipped > 0) parts.push(`${result.skipped} already here`);
    notify(parts.join(' · '));
  }
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [cloudSheet, setCloudSheet] = useState<CloudMode | null>(null);
  const upcoming = nextUp(reminders, new Date());
  const remindersOn = reminders.filter((r) => r.enabled).length + (settings.remindersEnabled ? 1 : 0);

  const initial = (settings.name.trim() || 'L').slice(0, 1).toUpperCase();
  const privacy = { entries, settings, checkins, habits, assignments, exams, notes, slots, reminders };
  const sensitive = sensitiveThings(privacy);

  return (
    <>
      <Section>
        <Card>
          <div className="row-between">
            <div className="row" style={{ gap: 14, padding: 0, border: 'none' }}>
              <span
                aria-hidden="true"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 999,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'var(--accent-ink)',
                  background: 'linear-gradient(155deg, #ffd9e9, var(--accent))',
                  boxShadow: '0 8px 20px rgba(240, 120, 170, 0.35)',
                  overflow: 'hidden',
                  flex: 'none',
                }}
              >
                {settings.avatar ? (
                  <img src={settings.avatar} alt="" className="avatar__img" />
                ) : settings.name.trim() ? (
                  initial
                ) : (
                  <Icon name="sparkle" size={20} />
                )}
              </span>
              <div className="stack">
                <span className="row__title">{settings.name.trim() || 'Your space'}</span>
                <span className="row__sub">Study · Move · Grow</span>
              </div>
            </div>
            <Icon name="sparkle" size={20} />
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

          <div className="field">
            <label className="field__label" htmlFor="age">
              Age
            </label>
            <input
              id="age"
              className="input"
              placeholder="Optional"
              inputMode="numeric"
              maxLength={3}
              value={settings.age ? String(settings.age) : ''}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                updateSettings({ age: digits ? Number(digits) : undefined });
              }}
            />
          </div>
          <p className="tiny">
            Asked once on the welcome screen. It is not used to score anything, and nobody but you
            can read it — not the app, not the database.
          </p>

          <div className="row-between" style={{ marginTop: 14 }}>
            <div className="stack" style={{ gap: 1 }}>
              <span className="stepper__label">Photo</span>
              <span className="tiny">
                {_settingsLine(settings.avatar, photoBusy, photoError)}
              </span>
            </div>
            <div className="btn-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => photoRef.current?.click()}
              >
                {settings.avatar ? 'Change' : 'Add'}
              </button>
              {settings.avatar && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => {
                    updateSettings({ avatar: undefined });
                    haptic('light');
                    notify('Photo removed');
                  }}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Choose a photo"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void choosePhoto(file);
              e.target.value = '';
            }}
          />

          <div className="field" style={{ marginTop: 14 }}>
            <span className="field__label">How it reads</span>
            <p className="preview">{greeting(new Date())}{settings.name.trim() ? `, ${settings.name.trim()}` : ''}</p>
          </div>

          {/* The questions are asked once. This is the way back to them that
              does not mean wiping the whole log. */}
          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              haptic('light');
              clearOnboarded();
              window.location.reload();
            }}
          >
            <Icon name="sparkle" size={16} />
            Show the welcome questions again
          </button>
        </Card>
      </Section>


      <Section title="Daily goal">
        <Card>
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

      <Section title="Wellness">
        <Card>
          <Stepper
            label="Water a day"
            value={settings.waterGoal}
            onChange={(v) => updateSettings({ waterGoal: v })}
            min={1}
            max={20}
            format={(v) => `${v} ${v === 1 ? 'glass' : 'glasses'}`}
          />
          <p className="tiny">
            Used for the row of glasses on Home and in Progress. It is a reminder, not a rule.
          </p>
        </Card>
      </Section>

      <Section title="Cycle">
        <Card>
          <div className="row-between">
            <span className="field__label">Keep track of my cycle</span>
            <Switch
              checked={settings.cycle.enabled}
              onChange={(v) => {
                setCycle({ enabled: v });
                haptic('light');
              }}
              label="Keep track of my cycle"
            />
          </div>
          {settings.cycle.enabled ? (
            <>
              <div className="field">
                <label className="field__label" htmlFor="cycle-start">
                  First day of your last period
                </label>
                <input
                  id="cycle-start"
                  className="input"
                  type="date"
                  value={settings.cycle.lastStart ?? ''}
                  onChange={(e) => setCycle({ lastStart: e.target.value || undefined })}
                />
              </div>
              <Stepper
                label="Usual length"
                value={settings.cycle.length}
                onChange={(v) => setCycle({ length: v })}
                min={20}
                max={45}
                format={(v) => `${v} days`}
              />
              <p className="tiny">
                Only day counting: no predictions about how you will feel, and nobody but you can
                read it. Turn it off and what you entered is kept, but nothing is shown.
              </p>
            </>
          ) : (
            <p className="tiny">
              Off by default. If you turn it on, Progress shows the day you are on and when the next
              one is expected from your own dates.
            </p>
          )}
        </Card>
      </Section>

      <Section title="Focus timer">
        <Card>
          <Stepper
            label="Focus block"
            value={settings.pomodoro.focus}
            onChange={(v) => updateSettings({ pomodoro: { ...settings.pomodoro, focus: v } })}
            min={5}
            max={120}
            step={5}
            format={(v) => `${v} min`}
          />
          <Stepper
            label="Break"
            value={settings.pomodoro.break}
            onChange={(v) => updateSettings({ pomodoro: { ...settings.pomodoro, break: v } })}
            min={1}
            max={30}
            format={(v) => `${v} min`}
          />
          <Stepper
            label="Long break"
            value={settings.pomodoro.longBreak}
            onChange={(v) => updateSettings({ pomodoro: { ...settings.pomodoro, longBreak: v } })}
            min={5}
            max={60}
            step={5}
            format={(v) => `${v} min`}
          />
          <Stepper
            label="Long break every"
            value={settings.pomodoro.cycles}
            onChange={(v) => updateSettings({ pomodoro: { ...settings.pomodoro, cycles: v } })}
            min={1}
            max={8}
            format={(v) => `${v} blocks`}
          />
          <p className="tiny">
            The ring on Study fills to the focus block. When it does, you can log the session and take
            the break — a longer one after every {settings.pomodoro.cycles} blocks.
          </p>
        </Card>
      </Section>

      <Section title="Training goals">
        <Card>
          <Stepper
            label="Workouts per week"
            value={settings.weeklyWorkouts}
            onChange={(v) => updateSettings({ weeklyWorkouts: v })}
            min={0}
            max={14}
            format={(v) => (v === 0 ? 'No target' : String(v))}
          />
          <Stepper
            label="Minutes moving per week"
            value={settings.weeklyMoveMinutes}
            onChange={(v) => updateSettings({ weeklyMoveMinutes: v })}
            min={0}
            max={900}
            step={15}
            format={(v) => (v === 0 ? 'No target' : `${v} min`)}
          />
          <div className="field">
            <label className="field__label" htmlFor="body-weight">
              Body weight in kg (optional)
            </label>
            <input
              id="body-weight"
              className="input"
              inputMode="decimal"
              placeholder="e.g. 62"
              value={weight}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                setWeight(raw);
                const n = Number(raw);
                updateSettings({
                  bodyWeightKg: raw && n >= 25 && n <= 250 ? n : undefined,
                });
              }}
            />
          </div>
          <p className="tiny">
            Used for one thing only: estimating the calories in a cardio session. It is never shown
            anywhere else, and nobody but you can read it. Leave it blank and no estimate appears.
          </p>
        </Card>
      </Section>

      <Section title="Dashboard">
        <Card>
          <p className="tiny">
            Everything on Home is yours to keep or drop. The focus card at the top always stays.
          </p>
          {DASHBOARD_CARDS.map((c) => (
            <div className="row-between" key={c.key} style={{ marginTop: 12 }}>
              <div className="stack" style={{ gap: 1 }}>
                <span className="stepper__label">{c.label}</span>
                <span className="tiny">{c.sub}</span>
              </div>
              <Switch
                checked={settings.dashboard[c.key]}
                onChange={(v) =>
                  updateSettings({ dashboard: { ...settings.dashboard, [c.key]: v } })
                }
                label={c.label}
              />
            </div>
          ))}
        </Card>
      </Section>

      <Section title="Look">
        <Card flat>
          <Row
            icon="moon"
            tone="lavender"
            title="Night mode"
            sub={
              settings.night
                ? 'Plum ground, same pink — easier at midnight'
                : 'For studying in the dark, when white is too bright'
            }
            accessory={
              <Switch
                checked={settings.night}
                onChange={(v) => {
                  updateSettings({ night: v });
                  haptic('light');
                }}
                label="Night mode"
              />
            }
          />
        </Card>
      </Section>

      <Section title="Reminders">
        <Card flat>
          <Row
            icon="bell"
            tone="accent"
            title="Reminders"
            sub={
              upcoming
                ? `Next: ${upcoming.reminder.title}, ${describeNext(upcoming.reminder, upcoming.at, new Date())}`
                : remindersOn > 0
                  ? 'Nothing else scheduled in the next month'
                  : 'Workout, study, water — your own times'
            }
            value={remindersOn > 0 ? `${remindersOn} on` : 'Off'}
            valueTone={remindersOn > 0 ? 'pink' : undefined}
            onClick={() => {
              setRemindersOpen(true);
              haptic('light');
            }}
            chevron
            ariaLabel="Open reminders"
          />
          <p className="tiny" style={{ marginTop: 10 }}>
            A reminder appears while LouiseFit is open, and the first time you open it after its
            time. It cannot wake the phone while the app is closed — no web app can, and this one
            says so rather than pretending.
          </p>
        </Card>
      </Section>

      <Section title="Privacy">
        <Card>
          <div className="row-between">
            <span className="hero__eyebrow">
              {cloud ? 'Scrambled before it leaves' : 'Nothing leaves this phone'}
            </span>
            <Icon name="lock" size={18} />
          </div>
          <p className="wellness__line">
            {cloud
              ? 'The cloud copy is on. Every entry is encrypted on this phone first, and the database holds only that scrambled text — no names, no dates, no sentences. Nobody can read it without your password or your recovery code, including whoever runs the database.'
              : 'The cloud copy is off, so there is nothing to send and nothing is sent. No analytics, no tracking script, no crash reporting and no advertising — and with the copy off the app makes no network requests at all, which is why it works in flight mode.'}
          </p>
          <p className="tiny">
            {cloud
              ? 'Nothing is ever stored in a readable form in the cloud. Your password is not stored anywhere either — only a one-way token made from it, which the database uses to check that a write really came from you.'
              : 'Your entries, your name, your photo, your check-ins and anything you wrote are kept in this browser on this device only. Turn the cloud copy on above and an encrypted copy goes up too; that is the only thing that ever leaves.'}
          </p>
        </Card>

        <Card flat>
          <div className="row-between">
            <span className="field__label">What is on this phone</span>
            <span className="tiny">counted now</span>
          </div>
          {privacyInventory(privacy).map((row) => (
            <div className="row-between" key={row.label} style={{ marginTop: 8 }}>
              <span className="tiny" style={{ color: 'var(--text-2)' }}>
                {row.label}
              </span>
              <span className="tiny" style={{ color: 'var(--text)' }}>
                {row.value}
              </span>
            </div>
          ))}
        </Card>

        <Card flat>
          <span className="field__label">Where it lives</span>
          <p className="tiny">
            Everything above is one entry in this browser's storage on this phone, under the key{' '}
            <strong>louisefit:state</strong>. {presentKeys(localStorage).length} of the app's{' '}
            {STORAGE_KEYS.length} keys have anything in them right now. The other two hold a single
            value each, no personal detail: the date the goal celebration last fired, and whether
            the welcome questions have been answered. Which reminders have already been shown is
            kept inside the main entry, not on its own.
          </p>
          <p className="tiny">
            Anyone who can unlock this phone and open this browser can read the app. It is not
            separately password-protected, because there is nowhere to keep a password.
          </p>
        </Card>

        {(sensitive.photo || sensitive.cycle) && (
          <Card flat>
            <span className="field__label">Delete just this</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              {sensitive.photo && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm btn--block"
                  onClick={() => {
                    updateSettings({ avatar: undefined });
                    notify('Photo deleted');
                    haptic('medium');
                  }}
                >
                  Delete my photo
                </button>
              )}
              {sensitive.cycle && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm btn--block"
                  onClick={() => {
                    setCycle({ lastStart: undefined, enabled: false });
                    notify('Cycle dates deleted');
                    haptic('medium');
                  }}
                >
                  Delete my cycle dates
                </button>
              )}
            </div>
          </Card>
        )}

        <Card flat>
          <span className="field__label">Worth knowing</span>
          <p className="tiny">
            A backup file you export is a plain JSON file: unencrypted, and readable by anyone you
            send it to. Keep it somewhere you trust, or don't keep one.
          </p>
          <p className="tiny">
            Deleting the app, clearing the browser's website data, or restoring the phone removes
            everything — there is no copy to recover. Safari also clears a website's storage after
            seven days without use unless the app is on the home screen, which is one more reason to
            install it.
          </p>
        </Card>
      </Section>

      <Section title="Cloud copy">
        {cloud ? (
          <Group>
            <Row
              icon="lock"
              tone="lavender"
              title={cloud.username}
              sub={cloudStatusLine(cloud.syncedAt)}
              value={cloudBusy ? 'Working…' : undefined}
            />
            <Row
              icon="download"
              title="Copy now"
              sub="A few seconds after every change it goes up on its own"
              chevron
              onClick={() => {
                void syncCloud().then(() => notify('Copy in the cloud, just now'));
              }}
            />
            <Row
              icon="close"
              tone="peach"
              title="Turn the cloud copy off"
              sub="Deletes the copy in the cloud — this phone keeps everything"
              chevron
              onClick={() => {
                void stopCloud().then(() => notify('Cloud copy deleted'));
              }}
            />
          </Group>
        ) : (
          <Group>
            <Row
              icon="lock"
              tone="lavender"
              title="Turn the cloud copy on"
              sub="A username and a password you use once — then it copies itself"
              chevron
              onClick={() => setCloudSheet('on')}
            />
            <Row
              icon="upload"
              title="Sign in and get my log back"
              sub="On this phone or a new one — what comes back is added, never replaces"
              chevron
              onClick={() => setCloudSheet('restore')}
            />
            <Row
              icon="info"
              tone="muted"
              title="Forgot your password?"
              sub="Your recovery code sets a new one and brings the log back"
              chevron
              onClick={() => setCloudSheet('recover')}
            />
          </Group>
        )}
        <p className="tiny">
          {cloud
            ? 'The cloud holds ciphertext only. Nobody — not the database, not me — can read an entry without your password or your recovery code.'
            : 'Encrypted on this phone before it leaves. Your password opens it; your recovery code is the way back if you forget it.'}
        </p>
      </Section>

      <Section title="Your data">
        {backupIsDue(entries.length, settings.lastBackupAt) && (
          <Card>
            <p className="muted" style={{ margin: 0 }}>
              {entries.length} entries and no server behind them — this phone holds the only
              copy. Save a backup below; it takes a second.
            </p>
          </Card>
        )}
        <Group>
          <Row
            icon="download"
            title="Export JSON"
            sub={
              settings.lastBackupAt
                ? `Last backup ${formatFullDate(new Date(settings.lastBackupAt))}`
                : 'Save a copy of everything'
            }
            chevron
            onClick={async () => {
              const result = await exportData();
              notify(
                result === 'shared'
                  ? 'Copy sent — keep it in Files or a chat'
                  : result === 'saved'
                    ? 'Backup saved to your downloads'
                    : 'Could not make the backup',
              );
            }}
          />
          <Row
            icon="upload"
            tone="lavender"
            title="Restore from backup"
            sub={importError ?? 'Pick a LouiseFit JSON file — nothing here is replaced'}
            chevron
            onClick={() => fileRef.current?.click()}
          />
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Choose a backup file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void restore(file);
              e.target.value = '';
            }}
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
          <Card>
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

      {settings.seenNotes.length > 0 && (
        <Section title="Notes for you">
          <Card>
            {readNotes(settings.seenNotes).map((note) => (
              <div key={note.id} className="stack" style={{ gap: 2 }}>
                <span className="tiny">{noteHeading(note.id)}</span>
                <p className="from-him__text">{note.text}</p>
              </div>
            ))}
          </Card>
        </Section>
      )}

      <Section title="Install">
        <Card>
          <div className="row" style={{ gap: 10, padding: 0, border: 'none' }}>
            <span className="row__icon row__icon--lavender">
              <Icon name="bolt" size={17} />
            </span>
            <div className="stack">
              <span className="row__title">Add to Home Screen</span>
              <span className="row__sub">Safari → Share → Add to Home Screen</span>
            </div>
          </div>
          <p className="tiny">
            LouiseFit 1.0 · build {__BUILD__} · {entries.length} entries · works offline once
            installed
          </p>
        </Card>
      </Section>
      {remindersOpen && <RemindersSheet onClose={() => setRemindersOpen(false)} />}
      {cloudSheet && (
        <CloudSheet
          mode={cloudSheet}
          onClose={() => setCloudSheet(null)}
          onDone={(what) => {
            if (what === 'on') notify('Cloud copy on — every change goes up from now');
            if (what === 'restored') notify('Your log is back');
            if (what === 'recovered') notify('New password set — your log is back');
          }}
        />
      )}
    </>
  );
}
