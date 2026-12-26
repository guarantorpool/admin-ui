import type { BackupRun, BackupRuns } from '@/api/backups';
import { formatDateTime } from './format';

/** The GP API raises BACKUP_MISSING when no backup succeeded within this many hours (BlockCoop #269). */
export const MAX_AGE_HOURS = 26;

/** "1.4 MB": bytes in steps of 1024, one decimal from KB up; "—" when unknown. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return unit === 0 ? `${value} B` : `${value.toFixed(1)} ${units[unit]}`;
}

export interface BackupState {
  /** red when no backup succeeded within MAX_AGE_HOURS or the newest run failed */
  ok: boolean;
  headline: string;
  detail: string | null;
}

/**
 * The status card: the last successful backup, and why it is red when it is. `data` is the first page (the newest
 * run first); `backupMissing` is the GP API's own 26-hour check, the one that raises BACKUP_MISSING, so the card and
 * the alert agree whatever the browser's clock says.
 */
export function backupState(data: Pick<BackupRuns, 'lastSucceeded' | 'backupMissing' | 'results'>): BackupState {
  const last = data.lastSucceeded ?? null;
  const newest: BackupRun | null = data.results?.[0] ?? null;
  const missing = data.backupMissing ?? !last;
  const newestFailed = newest?.status === 'failed';
  const headline = last
    ? `Last backup: ${formatDateTime(last.finishedAt, { zone: true })}, ${formatBytes(last.sizeBytes)}`
    : 'No backup has succeeded yet';
  let detail: string | null = null;
  if (newestFailed) detail = `The latest run failed${newest?.error ? `: ${newest.error}` : '.'}`;
  else if (last && missing) detail = `No backup has succeeded in the last ${MAX_AGE_HOURS} hours.`;
  return { ok: !!last && !missing && !newestFailed, headline, detail };
}
