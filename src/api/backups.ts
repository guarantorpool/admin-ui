import { api } from './client';
import type { Schemas } from './types';

export type BackupRun = Schemas['BackupRunResponse'];
export type BackupRuns = Schemas['BackupRunsResponse'];

export interface BackupQuery {
  page: number;
  size: number;
}

/**
 * The nightly database backup runs, newest first, as the backup script recorded them (BlockCoop #269), with the newest
 * success and whether one is missing. Read only: the portal can't download a backup.
 */
export const listBackups = (q: BackupQuery) => api.get<BackupRuns>('/admin/backups', { query: { ...q } });
