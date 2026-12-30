import { useState } from 'react';
import { useStore } from '../store';
import { Card } from './ui';
import { Icon } from './Icon';
import { backupIsDue } from '../backup';
import { useAppReady } from '../ready';
import { useToast } from './Toast';

/**
 * The one card about losing things, on Home rather than buried in Profile.
 *
 * There is no server. If this phone is lost, wiped, or its website data cleared,
 * the log goes with it — unless a copy exists somewhere else. The share sheet is
 * that somewhere else: on an iPhone it writes to Files or iCloud, or sends the
 * file to a chat, and none of those are touched by clearing Safari.
 *
 * It asks rarely, it does not count up at her, and it goes away the moment a
 * copy has actually left the phone.
 */
export function SaveCopy() {
  const { entries, settings, exportData } = useStore();
  const ready = useAppReady();
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  if (!ready) return null;
  if (!backupIsDue(entries.length, settings.lastBackupAt)) return null;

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

  return (
    <Card>
      <div className="row-between">
        <span className="hero__eyebrow">
          <Icon name="download" size={14} strokeWidth={2} /> Only on this phone
        </span>
        <span className="tiny">{entries.length} entries</span>
      </div>
      <p className="wellness__line">
        There is no server behind this app, so this phone is the only copy. One tap puts a copy
        somewhere that survives losing it — Files, iCloud, or a message to yourself.
      </p>
      <button
        type="button"
        className="btn btn--primary btn--sm"
        onClick={send}
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? 'Making it…' : 'Save a copy'}
      </button>
    </Card>
  );
}
