import { backupState, formatBytes } from './backups';

const run = (status: 'succeeded' | 'failed', finishedAt: string, extra: Record<string, unknown> = {}) => ({
  id: 1,
  startedAt: finishedAt,
  finishedAt,
  status,
  fileName: status === 'succeeded' ? 'db-backups/blockcoop-20261226T230000Z.dump.age' : undefined,
  sizeBytes: status === 'succeeded' ? 1_468_006 : undefined,
  ...extra
});

describe('backups', () => {
  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1_468_006)).toBe('1.4 MB');
    expect(formatBytes(undefined)).toBe('—');
  });

  it('is green with the last backup in Nairobi time when one succeeded in the last 26 hours', () => {
    const ok = run('succeeded', '2026-12-26T23:01:30Z');
    const state = backupState({ lastSucceeded: ok, backupMissing: false, results: [ok] });
    expect(state.ok).toBe(true);
    expect(state.headline).toBe('Last backup: 27 Dec 2026, 02:01 EAT, 1.4 MB');
    expect(state.detail).toBeNull();
  });

  it('is red when the newest run failed, with its error', () => {
    const ok = run('succeeded', '2026-12-26T23:01:30Z');
    const failed = run('failed', '2026-12-27T01:00:00Z', { id: 2, error: 'uploading the backup (line 80)' });
    const state = backupState({ lastSucceeded: ok, backupMissing: false, results: [failed, ok] });
    expect(state.ok).toBe(false);
    expect(state.detail).toBe('The latest run failed: uploading the backup (line 80)');
  });

  it('is red when the GP API says no backup succeeded in the last 26 hours, or there is none', () => {
    const old = run('succeeded', '2026-12-26T02:00:00Z');
    expect(backupState({ lastSucceeded: old, backupMissing: true, results: [old] })).toMatchObject({ ok: false, detail: 'No backup has succeeded in the last 26 hours.' });
    expect(backupState({ lastSucceeded: undefined, backupMissing: true, results: [] })).toMatchObject({ ok: false, headline: 'No backup has succeeded yet' });
  });
});
