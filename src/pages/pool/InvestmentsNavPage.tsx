import * as React from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { approvalCountKey } from '@/api/approvals';
import { errorMessage } from '@/api/errors';
import { getInvestmentsNav, getNav, investmentsNavKey, navKey, proposeInvestmentsNav, type InvestmentsNav, type Nav } from '@/api/investments';
import { PageHeader } from '@/components/shell/AppShell';
import { Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, Lines } from '@/components/ui/card';
import { NOTE_HINT } from '@/components/ui/decision-dialog';
import { Field } from '@/components/ui/field';
import { FormDialog, textareaClass, useForm } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Muted, StatTiles, StatusPill } from '@/components/ui/parts';
import { Rows, type Column } from '@/components/ui/rows';
import { dayInZone, formatDate, formatDateTime, formatNumber, formatUsdt } from '@/lib/format';
import { can } from '@/lib/permissions';
import { navEntry, plainAmount, reserveShortfall, staleNotice } from '@/lib/reserve';
import { liquidFundsRows } from './liquidFundsRows';
import { NoAccess } from '@/pages/Placeholders';
import { useGrants } from '@/session/SessionProvider';

// Pool → Investments NAV (BlockCoop #238). The investment system manages each investment; the GP API keeps only their
// total value. One admin records it, a different one approves or rejects it in the approvals inbox, and every record
// stays in the history. Beside it, the Pool NAV it feeds and Liquid Funds, every coin in the pool Safe read on-chain.

// the backend's limit on a note
const NOTE_MAX = 500;

/** A yyyy-MM-dd day, read at noon so it never falls on the day before. */
const day = (d: string | undefined | null) => (d ? formatDate(`${d}T12:00:00Z`) : '—');

const STATUS: Record<string, { text: string; tone: 'ok' | 'warn' | 'bad' | 'neutral' }> = {
  pending: { text: 'Waiting for approval', tone: 'warn' },
  approved: { text: 'Approved', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'neutral' }
};

export function InvestmentsNavPage() {
  const grants = useGrants();
  if (!can(grants, 'POOL.READ')) return <NoAccess />;
  return <InvestmentsNavScreen />;
}

function InvestmentsNavScreen() {
  const canManage = can(useGrants(), 'POOL.MANAGE');
  const investments = useQuery({ queryKey: investmentsNavKey, queryFn: getInvestmentsNav });
  const nav = useQuery({ queryKey: navKey, queryFn: getNav });
  const [recording, setRecording] = React.useState(false);
  const current = investments.data?.current ?? null;
  const history = investments.data?.history ?? [];

  return (
    <>
      <PageHeader actions={canManage ? <Button onClick={() => setRecording(true)}>Record Investments NAV</Button> : undefined} />
      <div className="flex flex-col gap-3.5">
        <Muted>The investment system manages each investment. Here the pool keeps only their total value, the Investments NAV, in USDT. It counts once a second admin approves it in the approvals inbox.</Muted>
        <div className="grid items-start gap-3.5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Investments NAV" />
            {investments.isError ? (
              <Banner tone="bad">{errorMessage(investments.error)}</Banner>
            ) : !investments.data ? (
              <Muted>Loading…</Muted>
            ) : (
              <>
                <StatTiles tiles={[{ label: 'Latest approved', value: current ? formatNumber(current.amount, 2) : '—', unit: current ? 'USDT' : undefined, note: current ? `As of ${day(current.asOf)}` : 'None approved yet' }]} />
                {current ? (
                  <Lines
                    rows={[
                      { k: 'Recorded by', v: `${current.proposedBy ?? '—'}, ${formatDateTime(current.proposedAt, { zone: true })}` },
                      { k: 'Approved by', v: `${current.decidedBy ?? '—'}, ${formatDateTime(current.decidedAt, { zone: true })}` },
                      ...(current.note ? [{ k: 'Note', v: current.note }] : [])
                    ]}
                  />
                ) : null}
              </>
            )}
          </Card>
          <PoolNav nav={nav.data} failed={nav.isError ? errorMessage(nav.error) : null} />
        </div>

        <section className="flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface">
          <div className="border-b border-line px-4 py-3">
            <h2 className="m-0 font-heading text-[15px] font-bold">History</h2>
          </div>
          {investments.isPending ? (
            <p className="m-0 px-4 py-5 text-muted">Loading…</p>
          ) : investments.isError ? null : !history.length ? (
            <p className="m-0 px-4 py-5 text-muted">No Investments NAV has been recorded.</p>
          ) : (
            <Rows<InvestmentsNav>
              label="Investments NAV history"
              rows={history}
              rowKey={(n) => n.investmentsNavId!}
              columns={COLUMNS}
              grid="grid-cols-[1fr_1.1fr_1.6fr_1.6fr_1.1fr]"
              minWidth={880}
              sub={(n) => `${formatUsdt(n.amount)} · ${STATUS[n.status ?? '']?.text ?? n.status}`}
            />
          )}
        </section>
      </div>
      <RecordDialog open={recording} onClose={() => setRecording(false)} />
    </>
  );
}

const COLUMNS: Column<InvestmentsNav>[] = [
  { header: 'As of', cell: (n) => day(n.asOf) },
  { header: 'Amount', cell: (n) => formatUsdt(n.amount), figure: true },
  { header: 'Recorded by', cell: (n) => <span title={n.note ?? undefined}>{`${n.proposedBy ?? '—'}, ${formatDateTime(n.proposedAt)}`}</span> },
  { header: 'Decided by', cell: (n) => (n.decidedBy ? `${n.decidedBy}, ${formatDateTime(n.decidedAt)}` : '—') },
  {
    header: 'Status',
    cell: (n) =>
      n.status === 'pending' ? (
        <Link to={`/approvals/investments_nav/${encodeURIComponent(n.investmentsNavId!)}`} className="no-underline" title="Open it in the approvals inbox">
          <StatusPill label={STATUS.pending!} />
        </Link>
      ) : (
        <StatusPill label={STATUS[n.status ?? ''] ?? { text: n.status ?? '—', tone: 'neutral' }} />
      )
  }
];

/**
 * Pool NAV = Liquid Funds (the Safe's USDT + its other assets at their USDT value after haircut) + the Investments NAV
 * − what the pool owes; beside it the reserve and the surplus.
 */
function PoolNav({ nav, failed }: { nav: Nav | undefined; failed: string | null }) {
  if (failed) {
    return (
      <Card>
        <CardHeader title="Pool NAV" />
        <Banner tone="bad">{failed}</Banner>
      </Card>
    );
  }
  if (!nav) {
    return (
      <Card>
        <CardHeader title="Pool NAV" />
        <Muted>Loading…</Muted>
      </Card>
    );
  }
  const entry = navEntry(nav);
  const notice = staleNotice(nav);
  const short = reserveShortfall(nav.liquidFunds, nav.requiredReserve?.total);
  return (
    <Card>
      <CardHeader title="Pool NAV" actions={<Link to="/pool/health" className="text-sm font-medium text-ink-strong underline underline-offset-4">Pool health</Link>} />
      <StatTiles tiles={[{ label: 'Pool NAV', value: entry.value, unit: entry.unread ? undefined : 'USDT', note: entry.unread ? undefined : entry.note }]} />
      {entry.unread ? <Banner tone="warn">{entry.note}</Banner> : notice ? <Banner tone="warn">{notice}</Banner> : null}
      {short ? <Banner tone="bad">Liquid Funds are {formatUsdt(short, { full: true })} below the Liquid Reserve.</Banner> : null}
      <Lines
        rows={[
          ...liquidFundsRows(nav),
          { k: '+ Investments NAV', v: formatUsdt(nav.investmentsNav) },
          { k: '− What the pool owes', v: formatUsdt(nav.owes?.total) },
          { k: 'Liquid Reserve', v: formatUsdt(nav.requiredReserve?.total) },
          { k: 'Investable surplus', v: formatUsdt(nav.investableSurplus) },
          { k: 'Pool Safe read', v: formatDateTime(nav.liquidFundsReadAt, { zone: true }) }
        ]}
      />
    </Card>
  );
}

/** Records an Investments NAV: amount, as-of date and a note. A second admin approves it before it counts. */
function RecordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, set] = useForm(open, { amount: '', day: '', note: '' });
  const today = dayInZone();
  const amount = plainAmount(f.amount, { zero: true });
  return (
    <FormDialog
      open={open}
      title="Record Investments NAV"
      description="The total value of the pool's investments, as the investment system reports it. A second admin must approve it before it counts."
      confirm="Record it"
      onClose={onClose}
      check={() => (amount === null ? 'Enter the amount, 0 or more, as a plain number such as 250000.50.' : !f.day ? 'Enter the as-of date.' : f.day > today ? "The as-of date can't be in the future." : '')}
      send={() => proposeInvestmentsNav({ amount: amount!, asOf: f.day, ...(f.note.trim() ? { note: f.note.trim() } : {}) })}
      saved={() => {
        void qc.invalidateQueries({ queryKey: ['pool'] });
        void qc.invalidateQueries({ queryKey: approvalCountKey });
      }}
      done="Investments NAV recorded. A second admin approves it in the approvals inbox."
    >
      <Field id="investments-amount" label="Amount, in USDT">
        <Input id="investments-amount" inputMode="decimal" value={f.amount} onChange={set('amount')} />
      </Field>
      <Field id="investments-day" label="As of" hint="The day the investments were worth this, in Nairobi time.">
        <Input id="investments-day" type="date" value={f.day} max={today} onChange={set('day')} aria-describedby="investments-day-hint" />
      </Field>
      <Field id="investments-note" label="Note (optional)" hint={NOTE_HINT}>
        <textarea id="investments-note" value={f.note} maxLength={NOTE_MAX} rows={2} onChange={set('note')} aria-describedby="investments-note-hint" className={textareaClass} />
      </Field>
    </FormDialog>
  );
}
