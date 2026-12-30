const QUIET_MS = 14 * 86_400_000;

/**
 * Whether to point at the export button. There is no server: a `localStorage`
 * key is the only copy of her log, so losing the phone loses the year. Three
 * entries is the point where that starts to matter; after that, every two
 * weeks — a fortnight of a diary is already too much to lose, and the ask is
 * one tap.
 */
export function backupIsDue(
  entryCount: number,
  lastBackupAt: string | undefined,
  now = new Date(),
): boolean {
  if (entryCount <= 0) return false;
  if (!lastBackupAt) return entryCount >= 3;
  const last = new Date(lastBackupAt).getTime();
  if (Number.isNaN(last)) return true;
  return now.getTime() - last > QUIET_MS;
}
