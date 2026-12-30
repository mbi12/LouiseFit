import { useState } from 'react';
import { useStore } from '../store';
import { Card } from './ui';
import { Icon } from './Icon';
import { backupIsDue } from '../backup';
import { useAppReady } from '../ready';
import { useToast } from './Toast';
import { CloudSheet } from './CloudSheet';
import { formatFullDate } from '../date';

/**
 * The one card about losing things, on Home rather than buried in Profile.
 *
 * There is no server behind the everyday app, so this phone holds the only copy
 * — unless a copy exists somewhere else. Two ways out, both one tap: the cloud
 * copy (encrypted, with a sign-in she uses once), or a file she can send to
 * Files, iCloud or a chat.
 *
 * Once the cloud copy is on, this card becomes a quiet line of status rather than
 * an ask.
 */
export function SaveCopy() {
  const { entries, settings, exportData, cloud, cloudError } = useStore();
  const ready = useAppReady();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState(false);

  if (!ready) return null;

  const send = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await exportData();
      notify(
        result === 'shared'
          ? 'Sent — keep it in Files or a chat'
          : result === 'saved'
            ? 'Saved to your downloads'
            : 'Could not make the copy',
      );
    } finally {
      setBusy(false);
    }
  };

  if (cloud) {
    // On: a status line, no nagging. If it is failing, that is the one thing
    // worth saying on Home.
    if (!cloudError) return null;
    return (
      <Card>
        <div className="row-between">
          <span className="hero__eyebrow">
            <Icon name="info" size={14} strokeWidth={2} /> Cloud copy needs attention
          </span>
        </div>
        <p className="wellness__line">{cloudError}</p>
      </Card>
    );
  }

  if (!backupIsDue(entries.length, settings.lastBackupAt)) return null;

  return (
    <>
      <Card>
        <div className="row-between">
          <span className="hero__eyebrow">
            <Icon name="download" size={14} strokeWidth={2} /> Only on this phone
          </span>
          <span className="tiny">{entries.length} entries</span>
        </div>
        <p className="wellness__line">
          Turn the cloud copy on and this phone could be lost tomorrow without losing a thing — the
          entries are encrypted here first, and the sign-in is used once.
        </p>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setSheet(true)}>
            Keep it safe
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => void send()}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? 'Making it…' : 'Save a file instead'}
          </button>
        </div>
      </Card>

      {sheet && (
        <CloudSheet
          mode="on"
          onClose={() => setSheet(false)}
          onDone={(what) => {
            if (what === 'on') notify('Cloud copy on — every change goes up from now');
          }}
        />
      )}
    </>
  );
}

/** A short, honest line for Profile: when the last copy went up. */
export function cloudStatusLine(syncedAt: string | null): string {
  if (!syncedAt) return 'On, but nothing has gone up yet';
  const at = new Date(syncedAt);
  const minutes = Math.max(0, Math.round((Date.now() - at.getTime()) / 60_000));
  if (minutes < 2) return 'Copy in the cloud, just now';
  if (minutes < 60) return `Copy in the cloud, ${minutes} minutes ago`;
  return `Copy in the cloud, ${formatFullDate(at)}`;
}
