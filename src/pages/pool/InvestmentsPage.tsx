import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import { closePosition, decidePositionMovement, decideValueUpdate, getNav, getPendingPositions, listPositions, navKey, pendingPositionsKey, positionsKey, SAFE, type Nav, type Position, type PositionMovement, type ValueUpdate } from '@/api/positions';
import { PageHeader } from '@/components/shell/AppShell';
import { Badge, Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, Lines } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { DecisionDialog, NOTE_HINT, type Decision } from '@/components/ui/decision-dialog';
import { MenuRows } from '@/components/ui/menu-rows';
import { Item, Items, Muted, StatTiles, StatusPill } from '@/components/ui/parts';
import type { RowAction } from '@/components/ui/row-menu';
import type { Column } from '@/components/ui/rows';
import { formatDate, formatDateTime, formatNumber, formatUsdt } from '@/lib/format';
import { percent } from '@/lib/labels';
import { can } from '@/lib/permissions';
import { lastValued, liquidityLabel, moveRoute, navEntry, positionKind, reserveShortfall, toUnits } from '@/lib/positions';
import { cn } from '@/lib/utils';
import { NoAccess } from '@/pages/Placeholders';
import { useGrants, useSession } from '@/session/SessionProvider';
import { shortAddress } from './PoolWalletsPage';
import { LiquidityDialog, MoveDialog, NewPositionDialog, usePositionsSaved, ValueUpdateDialog, type MoveStart } from './PositionForms';

// Pool → Investments (BlockCoop #203, #208). The NAV with its parts; Liquid Funds against the required reserve and the
// investable surplus; every position the pool's money is recorded in, with its figures and liquidity; and the
// movements and value updates waiting for a second admin. Positions are recorded, never held: nothing here moves money.

const STATUS_FILTERS = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: '', label: 'All' }
] as const;

const sameAdmin = (a: string | undefined, b: string | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
/** A yyyy-MM-dd day, read at noon so it never falls on the day before. */
const day = (d: string | undefined) => (d ? formatDate(`${d}T12:00:00Z`) : '—');

export function InvestmentsPage() {
  const grants = useGrants();
  if (!can(grants, 'POOL.READ')) return <NoAccess />;
  return <Investments />;
}

function Investments() {
  const canManage = can(useGrants(), 'POOL.MANAGE');
  const [params, setParams] = useSearchParams();
  const asked = params.get('status');
  const status: (typeof STATUS_FILTERS)[number]['value'] = asked === 'all' ? '' : asked === 'closed' ? 'closed' : 'open';
  const nav = useQuery({ queryKey: navKey, queryFn: getNav });
  const positions = useQuery({ queryKey: [...positionsKey, 'list', status], queryFn: () => listPositions(status || undefined), placeholderData: keepPreviousData });
  // every open position, for the move dialog's ends, whatever the table shows
  const open = useQuery({ queryKey: [...positionsKey, 'list', 'open'], queryFn: () => listPositions('open') });
  const [creating, setCreating] = React.useState(false);
  const [moving, setMoving] = React.useState<MoveStart | null>(null);
  const [valuing, setValuing] = React.useState<Position | null>(null);
  const [liquidity, setLiquidity] = React.useState<Position | null>(null);
  const [decision, setDecision] = React.useState<Decision | null>(null);
  const saved = usePositionsSaved();

  const close = (p: Position) =>
    setDecision({
      title: `Close ${p.name}?`,
      description: 'It stays on record with its final gain, and takes no more entries.',
      confirm: 'Close the position',
      danger: true,
      rows: [
        { k: 'Position', v: p.name ?? '—' },
        { k: 'Current value', v: formatUsdt(p.currentValue, { full: true }) },
        { k: 'Gain', v: formatUsdt(p.gain, { full: true }) }
      ],
      note: { label: 'Note (optional)', hint: `${NOTE_HINT} Kept with the position and in the audit log.` },
      run: async (note) => {
        await closePosition(p.positionId!, note || undefined);
        saved();
      },
      done: () => toast.success(`${p.name} closed.`)
    });

  const menuFor = (p: Position): RowAction[] => {
    if (!canManage) return [];
    const closed = p.status === 'closed' ? 'The position is closed.' : '';
    const worth = toUnits(p.currentValue) ?? 0n;
    return [
      { label: 'Value update', why: closed, run: () => setValuing(p) },
      { label: 'Move money out', why: closed || (worth <= 0n ? 'It holds nothing to move.' : ''), run: () => setMoving({ from: p.positionId! }) },
      { label: 'Set liquidity', why: closed, run: () => setLiquidity(p) },
      { label: 'Close', why: closed || (worth !== 0n ? 'Only a position worth 0 closes by hand.' : p.waiting ? 'Something on it is waiting for approval.' : ''), run: () => close(p) }
    ];
  };

  return (
    <>
      <PageHeader
        actions={
          canManage ? (
            <>
              <Button variant="outline" onClick={() => setCreating(true)}>
                New position
              </Button>
              <Button onClick={() => setMoving({ from: SAFE })}>Move money</Button>
            </>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-3.5">
        <Muted>Money the pool invests is recorded here, never held: a movement or value update counts only once a second admin approves it. Amounts are in USDT.</Muted>
        {nav.isError ? <Banner tone="bad">{errorMessage(nav.error)}</Banner> : <Summary nav={nav.data} />}

        <Pending canManage={canManage} />

        <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface', positions.isFetching && !positions.isPending && 'opacity-70')} aria-busy={positions.isFetching}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="m-0 font-heading text-[15px] font-bold">Positions</h2>
            <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((f) => (
                <Chip
                  key={f.label}
                  on={status === f.value}
                  onClick={() => {
                    const next = new URLSearchParams(params);
                    if (f.value === 'open') next.delete('status');
                    else next.set('status', f.value || 'all');
                    setParams(next, { replace: true });
                  }}
                >
                  {f.label}
                </Chip>
              ))}
            </div>
          </div>
          {positions.isPending ? (
            <p className="m-0 px-4 py-5 text-muted">Loading…</p>
          ) : positions.isError ? (
            <div className="p-3.5">
              <Banner tone="bad">{errorMessage(positions.error)}</Banner>
            </div>
          ) : !positions.data.length ? (
            <p className="m-0 px-4 py-5 text-muted">{status === 'closed' ? 'No position has closed.' : status ? 'No position is open.' : 'No position has been created.'}</p>
          ) : (
            <MenuRows<Position>
              label="Positions"
              rows={positions.data}
              rowKey={(p) => p.positionId!}
              columns={COLUMNS}
              grid="grid-cols-[1.5fr_1fr_1fr_1.3fr_0.9fr_1.3fr_0.8fr]"
              minWidth={1100}
              menuFor={menuFor}
              nameOf={(p) => p.name ?? 'position'}
              sub={(p) => `${liquidityLabel(p)} · ${formatUsdt(p.currentValue)} · gain ${formatUsdt(p.gain)}${p.stale ? ' · stale' : ''}`}
            />
          )}
        </section>
      </div>

      <NewPositionDialog open={creating} onClose={() => setCreating(false)} />
      <MoveDialog start={moving} positions={open.data ?? []} surplus={nav.data?.investableSurplus} onClose={() => setMoving(null)} />
      <ValueUpdateDialog position={valuing} onClose={() => setValuing(null)} />
      <LiquidityDialog position={liquidity} onClose={() => setLiquidity(null)} />
      <DecisionDialog decision={decision} onClose={() => setDecision(null)} />
    </>
  );
}

const COLUMNS: Column<Position>[] = [
  {
    header: 'Position',
    cell: (p) => (
      <span className="flex flex-col">
        <span>{p.name ?? '—'}</span>
        <span className="text-[13px] font-normal text-muted">
          {positionKind(p.kind)}
          {p.institution ? ` · ${p.institution}` : ''}
        </span>
      </span>
    )
  },
  { header: 'Liquidity', cell: (p) => liquidityLabel(p) },
  { header: 'Current value', cell: (p) => formatUsdt(p.currentValue), figure: true },
  {
    header: 'Moved in / out',
    cell: (p) => (
      <span className="flex flex-col">
        <span>in {formatUsdt(p.invested)}</span>
        <span className="text-muted">out {formatUsdt(p.withdrawn)}</span>
      </span>
    ),
    figure: true
  },
  { header: 'Gain', cell: (p) => <span className={cn((toUnits(p.gain) ?? 0n) < 0n && 'text-bad-fg')}>{formatUsdt(p.gain)}</span>, figure: true },
  {
    header: 'Last valued',
    cell: (p) => {
      const v = lastValued(p);
      return (
        <span className="flex flex-wrap items-center gap-1.5">
          {v.text}
          {v.stale ? <Badge tone="warn">Stale</Badge> : null}
        </span>
      );
    }
  },
  {
    header: 'Status',
    cell: (p) => (
      <span className="flex flex-wrap items-center gap-1.5">
        <StatusPill label={p.status === 'closed' ? { text: 'Closed', tone: 'neutral' } : { text: 'Open', tone: 'ok' }} />
        {p.waiting ? <Badge tone="warn">{p.waiting} waiting</Badge> : null}
      </span>
    )
  }
];

// ------------------------------------------------------------------ NAV, Liquid Funds, the reserve and the surplus

function Summary({ nav }: { nav: Nav | undefined }) {
  if (!nav) return <Muted>Loading the NAV…</Muted>;
  const entry = navEntry(nav);
  const r = nav.requiredReserve;
  const short = reserveShortfall(nav.liquidFunds, r?.total);
  const owes = nav.owes;
  return (
    <>
      {short ? (
        <Banner tone="bad">
          Reserve shortfall: Liquid Funds are {formatUsdt(short, { full: true })} below the required reserve. A RESERVE_SHORTFALL alert stays open until they cover it; top up Liquid Funds or bring money back from a position.
        </Banner>
      ) : null}
      <div className="grid items-start gap-3.5 lg:grid-cols-[5fr_7fr]">
        <Card>
          <CardHeader title="Net asset value" />
          <StatTiles tiles={[{ label: 'NAV', value: entry.value, unit: entry.unread ? undefined : 'USDT', note: entry.unread ? undefined : entry.note }]} />
          {entry.unread ? <Banner tone="warn">{entry.note}</Banner> : null}
          <Lines
            rows={[
              { k: `Safe USDT${nav.safe?.address ? ` (${shortAddress(nav.safe.address)})` : ''}`, v: nav.safe?.read ? formatUsdt(nav.safe.usdt) : 'Not read' },
              { k: 'Open positions', v: `+ ${formatUsdt(nav.positionsValue)}` },
              { k: 'What the pool owes', v: `− ${formatUsdt(owes?.total)}` },
              { k: `Waiting claims (${formatNumber(owes?.waitingClaimCount ?? 0)})`, v: formatUsdt(owes?.waitingClaims) },
              { k: `Refunds owed (${formatNumber(owes?.refundCount ?? 0)})`, v: formatUsdt(owes?.refundsOwed) },
              { k: 'Read', v: formatDateTime(nav.readAt, { zone: true }) }
            ]}
          />
          {nav.staleCount ? <Muted>{`${formatNumber(nav.staleCount)} ${nav.staleCount === 1 ? 'position has' : 'positions have'} no value update in ${formatNumber(nav.staleDays)} days, so ${nav.staleCount === 1 ? 'its value is' : 'their values are'} likely out of date.`}</Muted> : null}
        </Card>
        <div className="grid items-start gap-3.5 md:grid-cols-3">
          <Card>
            <StatTiles tiles={[{ label: 'Liquid Funds', value: formatNumber(nav.liquidFunds, 2), unit: 'USDT', note: 'The ledger total, less the net money in positions. What claims are paid from.' }]} />
          </Card>
          <Card>
            <StatTiles tiles={[{ label: 'Required reserve', value: formatNumber(r?.total, 2), unit: 'USDT', note: `Due within the next ${formatNumber(r?.windowDays)} days, to ${formatDate(r?.windowEndsAt)}` }]} />
            <Lines
              rows={[
                { k: 'Claim instalments due', v: formatUsdt(r?.claimInstalmentsDue) },
                { k: 'Expected defaults', v: formatUsdt(r?.expectedDefaults) },
                { k: 'Loan instalments due', v: formatUsdt(r?.loanInstalmentsDue) },
                { k: 'Base default rate', v: percent(r?.baseDefaultRate) },
                { k: 'Window', v: `${formatNumber(r?.windowDays)} days` }
              ]}
            />
          </Card>
          <Card>
            <StatTiles tiles={[{ label: 'Investable surplus', value: formatNumber(nav.investableSurplus, 2), unit: 'USDT', note: 'Liquid Funds less the required reserve, never below 0. A move from the Safe above it is flagged as a reserve breach.' }]} />
          </Card>
        </div>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ waiting for a second admin

function Pending({ canManage }: { canManage: boolean }) {
  const { session } = useSession();
  const saved = usePositionsSaved();
  const query = useQuery({ queryKey: pendingPositionsKey, queryFn: getPendingPositions });
  const [decision, setDecision] = React.useState<Decision | null>(null);
  const movements = query.data?.movements ?? [];
  const values = query.data?.valueUpdates ?? [];

  const decideMove = (m: PositionMovement, approve: boolean) =>
    setDecision({
      title: approve ? 'Approve this movement?' : 'Reject this movement?',
      description: approve
        ? `It counts from now${m.from?.type === 'safe' ? ', and Liquid Funds go down by the amount' : m.to?.type === 'safe' ? ', and Liquid Funds go up by the amount' : ''}. The GP API checks it again and refuses it if it no longer fits.`
        : 'Nothing changes. It can be entered afresh.',
      confirm: approve ? 'Approve' : 'Reject',
      danger: !approve,
      rows: [
        { k: 'Movement', v: moveRoute(m.from, m.to) },
        { k: 'Amount', v: formatUsdt(m.amount, { full: true }) },
        { k: 'Moved on', v: day(m.date) },
        { k: 'Reason', v: m.reason ?? '—' },
        { k: 'Proof', v: <span className="font-mono text-[13px]">{m.proof ?? '—'}</span> },
        ...(m.reserveBreach ? [{ k: 'Reserve breach', v: `Above the investable surplus of ${formatUsdt(m.investableSurplus, { full: true })}` }] : []),
        { k: 'Entered by', v: `${m.enteredBy ?? '—'}, ${formatDateTime(m.enteredAt, { zone: true })}` }
      ],
      note: { label: 'Note (optional)', hint: `${NOTE_HINT} Kept with the movement and in the audit log.` },
      run: async (note) => {
        await decidePositionMovement(m.movementId!, approve ? 'approve' : 'reject', note || undefined);
        saved();
      },
      done: () => toast.success(`${approve ? 'Approved' : 'Rejected'}: ${moveRoute(m.from, m.to)}, ${formatUsdt(m.amount, { full: true })}.`)
    });

  const decideValue = (v: ValueUpdate, approve: boolean) =>
    setDecision({
      title: approve ? 'Approve this value update?' : 'Reject this value update?',
      description: approve ? "It becomes the position's value at the end of that day." : 'Nothing changes. It can be entered afresh.',
      confirm: approve ? 'Approve' : 'Reject',
      danger: !approve,
      rows: [
        { k: 'Position', v: v.positionName ?? '—' },
        { k: 'Value', v: formatUsdt(v.value, { full: true }) },
        { k: 'At the end of', v: day(v.date) },
        { k: 'Proof', v: <span className="font-mono text-[13px]">{v.proof ?? '—'}</span> },
        ...(v.note ? [{ k: 'Note', v: v.note }] : []),
        { k: 'Entered by', v: `${v.enteredBy ?? '—'}, ${formatDateTime(v.enteredAt, { zone: true })}` }
      ],
      note: { label: 'Note (optional)', hint: `${NOTE_HINT} Kept with the value update and in the audit log.` },
      run: async (note) => {
        await decideValueUpdate(v.valueUpdateId!, approve ? 'approve' : 'reject', note || undefined);
        saved();
      },
      done: () => toast.success(`${approve ? 'Approved' : 'Rejected'}: ${v.positionName} at ${formatUsdt(v.value, { full: true })}.`)
    });

  const buttons = (mine: boolean, decide: (approve: boolean) => void) =>
    canManage ? (
      <>
        <Button variant="danger" size="sm" disabled={mine} onClick={() => decide(false)}>
          Reject
        </Button>
        <Button size="sm" disabled={mine} onClick={() => decide(true)}>
          Approve
        </Button>
      </>
    ) : undefined;

  return (
    <Card>
      <CardHeader title={`Waiting approval${query.data ? ` (${movements.length + values.length})` : ''}`} />
      {query.isPending ? (
        <Muted>Loading…</Muted>
      ) : query.isError ? (
        <Banner tone="bad">{errorMessage(query.error)}</Banner>
      ) : !movements.length && !values.length ? (
        <Muted>Nothing is waiting for a second admin.</Muted>
      ) : (
        <Items label="Waiting approval">
          {movements.map((m) => {
            const mine = sameAdmin(m.enteredBy, session?.email);
            return (
              <Item
                key={m.movementId}
                title={
                  <span className="flex flex-wrap items-center gap-1.5">
                    {`${moveRoute(m.from, m.to)}: ${formatUsdt(m.amount, { full: true })}`}
                    {m.reserveBreach ? <Badge tone="bad">Reserve breach</Badge> : null}
                  </span>
                }
                sub={
                  <>
                    Movement on {day(m.date)}. {m.reason}
                    <br />
                    Entered by {mine ? 'you' : m.enteredBy}, {formatDateTime(m.enteredAt)}
                    {mine && canManage ? '. You entered it, so a different admin approves or rejects it.' : ''}
                  </>
                }
                status={<StatusPill label={{ text: 'Waiting for approval', tone: 'warn' }} />}
                actions={buttons(mine, (approve) => decideMove(m, approve))}
              />
            );
          })}
          {values.map((v) => {
            const mine = sameAdmin(v.enteredBy, session?.email);
            return (
              <Item
                key={v.valueUpdateId}
                title={`${v.positionName ?? 'A position'} valued at ${formatUsdt(v.value, { full: true })}`}
                sub={
                  <>
                    Value update at the end of {day(v.date)}.{v.note ? ` ${v.note}` : ''}
                    <br />
                    Entered by {mine ? 'you' : v.enteredBy}, {formatDateTime(v.enteredAt)}
                    {mine && canManage ? '. You entered it, so a different admin approves or rejects it.' : ''}
                  </>
                }
                status={<StatusPill label={{ text: 'Waiting for approval', tone: 'warn' }} />}
                actions={buttons(mine, (approve) => decideValue(v, approve))}
              />
            );
          })}
        </Items>
      )}
      <DecisionDialog decision={decision} onClose={() => setDecision(null)} />
    </Card>
  );
}
