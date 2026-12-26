import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { listBackups, type BackupRun } from '@/api/backups';
import { PageHeader } from '@/components/shell/AppShell';
import { Banner } from '@/components/ui/badge';
import { Pager, PAGE_SIZES } from '@/components/ui/pager';
import { Muted, StatusPill } from '@/components/ui/parts';
import { Rows, type Column } from '@/components/ui/rows';
import { backupState, formatBytes } from '@/lib/backups';
import { formatDate, formatTime, zoneLabel } from '@/lib/format';
import { can } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { NoAccess } from '@/pages/Placeholders';
import { useGrants } from '@/session/SessionProvider';

// The nightly database backups (BlockCoop #269): the backup script records every run, and this lists them with a
// status card. Read only: the backups are encrypted in R2, out of the portal's reach, so there is nothing to download.

const DEFAULT_SIZE = 25;

export function BackupsPage() {
  const grants = useGrants();
  if (!can(grants, 'PARAMETERS.READ')) return <NoAccess />;
  return <Backups />;
}

const status = (r: BackupRun) => (r.status === 'succeeded' ? { text: 'Succeeded', tone: 'ok' as const } : { text: 'Failed', tone: 'bad' as const });

function StatusCell({ run }: { run: BackupRun }) {
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusPill label={status(run)} />
      {run.error ? <span className="text-xs font-normal text-ink-3">{run.error}</span> : null}
    </span>
  );
}

const COLUMNS: Column<BackupRun>[] = [
  { header: 'Date', cell: (r) => formatDate(r.finishedAt) },
  { header: `Time (${zoneLabel()})`, cell: (r) => formatTime(r.finishedAt) },
  { header: 'Size', cell: (r) => formatBytes(r.sizeBytes), figure: true },
  { header: 'File', cell: (r) => (r.fileName ? <code className="font-mono text-xs">{r.fileName.replace(/^db-backups\//, '')}</code> : '—') },
  { header: 'Status', cell: (r) => <StatusCell run={r} /> }
];

function Backups() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const sizeParam = Number(params.get('size'));
  const size = (PAGE_SIZES as readonly number[]).includes(sizeParam) ? sizeParam : DEFAULT_SIZE;

  const update = (changes: { page?: number; size?: number }) => {
    const next = new URLSearchParams(params);
    if (changes.size !== undefined) {
      if (changes.size === DEFAULT_SIZE) next.delete('size');
      else next.set('size', String(changes.size));
      next.delete('page');
    }
    if (changes.page !== undefined) {
      if (changes.page === 1) next.delete('page');
      else next.set('page', String(changes.page));
    }
    setParams(next, { replace: true });
  };

  const query = useQuery({
    queryKey: ['backups', 'list', { page, size }],
    queryFn: () => listBackups({ page, size }),
    placeholderData: keepPreviousData
  });

  // the card always speaks for the newest run, so it reads the first page whatever page the list is on
  const latest = useQuery({ queryKey: ['backups', 'status'], queryFn: () => listBackups({ page: 1, size: 1 }) });

  const total = query.data?.totalResults ?? 0;
  const card = latest.data ? <StatusCard data={latest.data} /> : null;
  const list = query.isPending ? (
    <p className="m-0 px-4 py-5 text-muted">Loading backups…</p>
  ) : query.isError ? (
    <div className="p-3.5">
      <Banner tone="bad">{errorMessage(query.error)}</Banner>
    </div>
  ) : !query.data.results?.length ? (
    <p className="m-0 px-4 py-5 text-muted">No backup runs recorded yet.</p>
  ) : (
    <Rows
      label="Backup runs"
      rows={query.data.results}
      rowKey={(r) => String(r.id)}
      columns={COLUMNS}
      grid="grid-cols-[110px_90px_90px_minmax(220px,1fr)_minmax(180px,1.2fr)]"
      minWidth={760}
      sub={(r) => [formatTime(r.finishedAt), formatBytes(r.sizeBytes), r.error].filter(Boolean).join(' · ')}
    />
  );

  return (
    <>
      <PageHeader />
      <div className="flex flex-col gap-3.5">
        <Muted>The database is backed up every night at 02:00 Nairobi time, encrypted and stored in Cloudflare R2. Each run is listed here, newest first.</Muted>
        {card}
        <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface', query.isFetching && !query.isPending && 'opacity-70')} aria-busy={query.isFetching}>
          {list}
          {total > 0 ? <Pager page={page} size={size} total={total} onPage={(p) => update({ page: p })} onSize={(s) => update({ size: s })} /> : null}
        </section>
      </div>
    </>
  );
}

function StatusCard({ data }: { data: Parameters<typeof backupState>[0] }) {
  const state = backupState(data);
  return (
    <Banner tone={state.ok ? 'ok' : 'bad'} aria-label="Backup status">
      <span className="block">
        {state.headline} {state.ok ? '✓' : null}
      </span>
      {state.detail ? <span className="block text-sm font-normal">{state.detail}</span> : null}
    </Banner>
  );
}
