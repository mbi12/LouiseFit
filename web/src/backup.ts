const MONTH_MS = 30 * 86_400_000;

/**
 * Whether to point at the export button. There is no server: a `localStorage`
 * key is the only copy of her log, so losing the phone loses the year. Three
 * entries is the point where that starts to matter; after that, monthly.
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
  return now.getTime() - last > MONTH_MS;
}
