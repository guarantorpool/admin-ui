import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '@/api/errors';
import { decideAssetBalances, getAssetBalances, pendingBackingKey, setAssetBalances, type AssetBalances } from '@/api/members';
import type { ContractAmount } from '@/api/contracts';
import type { Prices } from '@/api/pool';
import { Address } from '@/components/ui/address';
import { Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lines } from '@/components/ui/card';
import { DecisionDialog, NOTE_HINT, type Decision } from '@/components/ui/decision-dialog';
import { Field } from '@/components/ui/field';
import { FormDialog, textareaClass } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Muted, SectionTitle, StatTiles } from '@/components/ui/parts';
import { formatAmount, formatDateTime, formatNumber, formatUsdt } from '@/lib/format';
import { percent } from '@/lib/labels';
import { can } from '@/lib/permissions';
import { readValue, sameValue } from '@/lib/settings';
import { useGrants, useSession } from '@/session/SessionProvider';

// A member's backing (screen 15, and the member's Backing tab): locked BLOCKS, LP and USDT vault savings,
// all read on-chain, and KES deposits, which an admin enters until the Lipa API sends them and a different admin approves.

// the backend's limit on a note
const NOTE_MAX = 500;

// D-002: a detail view, and amounts entered for approval, are at full precision.
const usdt = (v: string | null | undefined) => formatUsdt(v, { full: true });
const kes = (v: string | null | undefined) => formatAmount(v, 'KES', { full: true });
const usdtFigure = (v: string | null | undefined) => usdt(v).replace(/ USDT$/, '');

/** An amount as typed into a field: 1250.5, with no commas; 0 when none is set. */
const plainAmount = (v: string | null | undefined) => (v ? formatNumber(v).replace(/,/g, '') : '0');

export const backingKey = (id: string) => ['members', id, 'backing'];

/** The average price members' BLOCKS and LP are valued at, then the current one; an API that sends no average has one price. */
function blocksPriceRows(v: Prices | undefined) {
  const perBlocks = (p: string | null | undefined, none: string) => (p ? `${formatNumber(p)} USDT per BLOCKS` : none);
  const read = v?.blocksReadAt ? formatDateTime(v.blocksReadAt, { zone: true }) : null;
  if (v?.averageHours == null) {
    return [{ k: 'BLOCKS price', v: perBlocks(v?.usdtPerBlocks, 'Not read yet, so locked BLOCKS count for 0') }, ...(read ? [{ k: 'BLOCKS price read', v: read }] : [])];
  }
  return [
    {
      k: `BLOCKS price used (${formatNumber(v.averageHours)}-hour average)`,
      // the hours are the setting in force, which the stored average may not cover yet
      note: 'Uses the prices recorded so far until there are that many hours of them. Changed hours count from a later price check.',
      v: perBlocks(v.averageUsdtPerBlocks, 'Not read yet, so locked BLOCKS and LP count for 0')
    },
    { k: 'BLOCKS price now', v: perBlocks(v.usdtPerBlocks, 'Not read yet') },
    ...(read ? [{ k: 'Current BLOCKS price read', v: read }] : [])
  ];
}

/** The prices backing is valued at, and each asset's haircut, as the latest stored valuation has them. */
export function PriceLines({ prices: v }: { prices: Prices | undefined }) {
  return (
    <Lines
      rows={[
        ...blocksPriceRows(v),
        { k: 'KES rate', v: v?.kesPerUsd ? `${formatNumber(v.kesPerUsd)} KES per USD` : 'Not read yet, so KES deposits count for 0' },
        { k: 'Prices stored', v: v?.readAt ? formatDateTime(v.readAt, { zone: true }) : 'None stored yet' },
        { k: 'Locked BLOCKS count at', v: percent(v?.blocksHaircut) },
        ...(v?.lpHaircut != null ? [{ k: 'LP counts at', v: percent(v.lpHaircut) }] : []),
        { k: 'KES deposits count at', v: percent(v?.kesDepositHaircut) },
        { k: 'Vault savings count at', v: percent(v?.vaultSavingsHaircut) }
      ]}
    />
  );
}

/** A member's backing, with entering new KES deposits and deciding a waiting change. */
export function BackingPanel({ memberId, prices = true }: { memberId: string; prices?: boolean }) {
  const query = useQuery({ queryKey: backingKey(memberId), queryFn: () => getAssetBalances(memberId) });
  if (query.isPending) return <Muted>Loading backing…</Muted>;
  if (query.isError) return <Banner tone="bad">{errorMessage(query.error)}</Banner>;
  return <Backing memberId={memberId} b={query.data} prices={prices} />;
}

/** Readings closer together than this belong to one round of reads, so only a contract further behind shows its own time. */
const SAME_READ_MS = 5 * 60_000;

/** The newest on-chain reading behind the figures; worked out from the assets when the API doesn't send it. */
function lastRead(b: AssetBalances): string | null {
  if (b.lastReadAt) return b.lastReadAt;
  const times = [b.usdtVaultSavings?.readAt, b.lp?.readAt].filter((t): t is string => !!t);
  return times.sort((x, y) => Date.parse(y) - Date.parse(x))[0] ?? null;
}

/** When something was read, only if that is older than the tab's last read, or not at all. */
function ownRead(readAt: string | null | undefined, last: string | null): string | null {
  if (!last) return null;
  if (!readAt) return 'Not read yet';
  return Date.parse(last) - Date.parse(readAt) > SAME_READ_MS ? `Last read ${formatDateTime(readAt, { zone: true })}` : null;
}

/** An asset: what is held and what it is worth, with where it comes from under it. */
function AssetRow({ name, held, worth, children }: { name: string; held: string; worth: string; children?: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-1.5 border-t border-line py-2.5 first:border-t-0">
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
        <span className="font-semibold">{name}</span>
        <span className="font-medium tabular-nums [overflow-wrap:anywhere]">{`${held} → ${worth}`}</span>
      </div>
      {children}
    </li>
  );
}

/** The contracts an asset was read from, each with its address, its part of the asset, and its own time when it's behind. */
function ContractRows({ asset, contracts, amount, last }: { asset: string; contracts: ContractAmount[] | undefined; amount: (v: string | undefined) => string; last: string | null }) {
  if (!contracts?.length) return null;
  return (
    <ul aria-label={`Contracts holding ${asset}`} className="m-0 flex list-none flex-col gap-1 p-0 pl-3 text-[13px]">
      {contracts.map((c, i) => {
        const own = ownRead(c.readAt, last);
        return (
          <li key={c.key ?? i} className="flex flex-col">
            <div className="flex flex-wrap items-center gap-x-2">
              {/* on a phone the address goes under the name, so the amounts stay in one column */}
              <span>{c.name}</span>
              {c.address ? <Address short address={c.address} name={c.name ?? 'contract'} className="order-last basis-full sm:order-none sm:basis-auto" /> : null}
              <span className="ml-auto tabular-nums [overflow-wrap:anywhere]">{amount(c.amount)}</span>
            </div>
            {own ? <span className="text-muted">{own}</span> : null}
            {c.awaitingFirstRead ? <span className="text-muted">The address was changed. This is the last amount from the earlier one, until the new one is read.</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

const Under = ({ children }: { children: React.ReactNode }) => <span className="pl-3 text-[13px] text-muted">{children}</span>;

/** Each asset with the contracts behind it, then when they were last read. */
function Sources({ b }: { b: AssetBalances }) {
  const last = lastRead(b);
  const vault = b.usdtVaultSavings;
  const lp = b.lp;
  const lpTokens = (v: string | null | undefined) => `${formatNumber(v ?? '0')} LP tokens`;
  // an API that names no contracts still has a time for the savings and the LP
  const vaultRead = vault?.contracts ? null : vault?.source === 'manual' && !vault.readAt ? 'Entered by an admin; not read on-chain yet' : ownRead(vault?.readAt, last);
  const lpRead = lp?.contracts ? null : ownRead(lp?.readAt, last);
  const holdsLp = Number(lp?.tokens ?? 0) > 0;
  return (
    <>
      <ul aria-label="Assets" className="m-0 flex list-none flex-col p-0">
        <AssetRow name="Locked BLOCKS" held={formatAmount(b.lockedBlocks?.amount, 'BLOCKS', { full: true })} worth={usdt(b.lockedBlocks?.valueUsdt)}>
          <ContractRows asset="locked BLOCKS" contracts={b.lockedBlocks?.contracts} amount={(v) => formatAmount(v, 'BLOCKS', { full: true })} last={last} />
        </AssetRow>
        <AssetRow name="USDT vault savings" held={usdt(vault?.amount)} worth={usdt(vault?.valueUsdt)}>
          <ContractRows asset="USDT vault savings" contracts={vault?.contracts} amount={usdt} last={last} />
          {vaultRead ? <Under>{vaultRead}</Under> : null}
        </AssetRow>
        {lp ? (
          <AssetRow name="LP in the USDT/BLOCKS pair" held={lpTokens(lp.tokens)} worth={usdt(lp.valueUsdt)}>
            <ContractRows asset="LP" contracts={lp.contracts} amount={lpTokens} last={last} />
            {holdsLp ? <Under>{lp.blocks != null && lp.usdt != null ? `Made up of ${formatAmount(lp.blocks, 'BLOCKS', { full: true })} and ${usdt(lp.usdt)}` : 'Its two halves are not known until a BLOCKS price is read'}</Under> : null}
            {lpRead ? <Under>{lpRead}</Under> : null}
          </AssetRow>
        ) : null}
        <AssetRow name="KES non-withdrawable deposits" held={kes(b.kesDeposits?.amount)} worth={usdt(b.kesDeposits?.valueUsdt)}>
          <Under>Entered by an admin · {b.updatedAt ? `${formatDateTime(b.updatedAt, { zone: true })}${b.updatedBy ? `, by ${b.updatedBy}` : ''}` : 'Never set'}</Under>
        </AssetRow>
      </ul>
      <Lines rows={[{ k: 'Last read on-chain', v: last ? formatDateTime(last, { zone: true }) : 'Not read yet' }]} />
    </>
  );
}

function Backing({ memberId, b, prices }: { memberId: string; b: AssetBalances; prices: boolean }) {
  const qc = useQueryClient();
  const { session } = useSession();
  const canUpdate = can(useGrants(), 'MEMBERS.UPDATE');
  const [entering, setEntering] = React.useState(false);
  const [decision, setDecision] = React.useState<Decision | null>(null);
  const p = b.pending;
  const mine = !!p && p.enteredBy?.toLowerCase() === session?.email.toLowerCase();

  // an approved change revalues the member and everyone whose Relationship Value counts them, and the pool totals
  // (and an entered or decided change joins or leaves the list waiting for approval)
  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ['members', memberId] }), qc.invalidateQueries({ queryKey: pendingBackingKey }), qc.invalidateQueries({ queryKey: ['pool'] })]);

  const decide = (approve: boolean) =>
    setDecision({
      title: approve ? 'Approve this backing change?' : 'Reject this backing change?',
      description: approve
        ? "The new KES deposits count from now on, and everyone whose Relationship Value includes this member's backing is revalued."
        : 'The KES deposits stay as they are.',
      confirm: approve ? 'Approve' : 'Reject',
      danger: !approve,
      rows: [
        { k: 'KES deposits', v: `${kes(b.kesDeposits?.amount)} → ${kes(p?.kesDeposits)}` },
        { k: 'Entered by', v: `${p?.enteredBy ?? '—'}, ${formatDateTime(p?.enteredAt, { zone: true })}` },
        ...(p?.note ? [{ k: 'Note', v: p.note }] : [])
      ],
      note: { label: 'Note (optional)', hint: `${NOTE_HINT} Kept in the audit log.` },
      run: async (note) => {
        const saved = await decideAssetBalances(memberId, approve ? 'approve' : 'reject', note || undefined);
        qc.setQueryData(backingKey(memberId), saved);
        await refresh();
      },
      done: () => toast.success(approve ? 'The new KES deposits count from now on.' : 'Backing change rejected.')
    });

  return (
    <div className="flex flex-col gap-3.5">
      {p ? (
        <section aria-label="Waiting for approval" className="flex flex-col gap-3">
          <Banner tone="warn">
            Waiting for a second admin: KES deposits {kes(p.kesDeposits)}, entered by {mine ? 'you' : p.enteredBy ?? 'an admin'} on {formatDateTime(p.enteredAt, { zone: true })}.
            {p.note ? ` Note: ${p.note}` : ''}
          </Banner>
          {canUpdate ? (
            <>
              {mine ? <Muted>You entered it, so a different admin approves or rejects it.</Muted> : null}
              <div className="flex flex-wrap justify-end gap-2.5">
                <Button variant="danger" disabled={mine} onClick={() => decide(false)}>
                  Reject
                </Button>
                <Button disabled={mine} onClick={() => decide(true)}>
                  Approve
                </Button>
              </div>
            </>
          ) : null}
        </section>
      ) : null}
      <StatTiles tiles={[{ label: 'Backing (Individual Worth)', value: usdtFigure(b.backingUsdt), unit: 'USDT', note: 'What locked BLOCKS, LP, KES deposits and vault savings count for, after their haircuts' }]} />
      <Sources b={b} />
      {canUpdate ? (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {p ? <Muted>New KES deposits can be entered once the waiting change is approved or rejected.</Muted> : null}
          <Button variant="outline" disabled={!!p} onClick={() => setEntering(true)}>
            Enter new KES deposits
          </Button>
        </div>
      ) : null}
      {prices ? (
        <>
          <SectionTitle>Prices and haircuts used</SectionTitle>
          <PriceLines prices={b.valuation} />
        </>
      ) : null}
      <EnterDialog
        open={entering}
        balances={b}
        onClose={() => setEntering(false)}
        onSaved={(saved) => {
          qc.setQueryData(backingKey(memberId), saved);
          void refresh();
        }}
      />
      <DecisionDialog decision={decision} onClose={() => setDecision(null)} />
    </div>
  );
}

/** The amount entered replaces the one in force. */
function EnterDialog({ open, balances: b, onClose, onSaved }: { open: boolean; balances: AssetBalances; onClose: () => void; onSaved: (b: AssetBalances) => void }) {
  // opens with the amount in force
  const [f, setF] = React.useState({ kes: '', note: '' });
  React.useEffect(() => {
    if (open) setF({ kes: plainAmount(b.kesDeposits?.amount), note: '' });
  }, [open]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const kesRead = readValue(f.kes);

  const check = () => {
    if ('error' in kesRead) return `KES deposits: ${kesRead.error}`;
    if (sameValue(kesRead.value, b.kesDeposits?.amount ?? '0')) return 'These are the KES deposits in force now. Enter a different amount.';
    return '';
  };

  return (
    <FormDialog
      open={open}
      title="Enter new KES deposits"
      description="The amount replaces the one in force. It counts once a different admin approves them."
      rows={[{ k: 'KES deposits now', v: kes(b.kesDeposits?.amount) }]}
      confirm="Enter the amount"
      onClose={onClose}
      check={check}
      send={() => setAssetBalances(b.memberId!, (kesRead as { value: number }).value, f.note.trim() || undefined)}
      saved={onSaved}
      done="KES deposits entered. A second admin approves them."
    >
      <Field id="backing-kes" label="KES non-withdrawable deposits" hint="In KES, 0 or more, with no commas.">
        <Input id="backing-kes" inputMode="decimal" autoComplete="off" value={f.kes} onChange={set('kes')} aria-describedby="backing-kes-hint" className="font-mono" />
      </Field>
      <Field id="backing-note" label="Note (optional)" hint={`${NOTE_HINT} Shown to the admin who approves it, and kept in the audit log.`}>
        <textarea id="backing-note" value={f.note} maxLength={NOTE_MAX} rows={2} onChange={set('note')} aria-describedby="backing-note-hint" className={textareaClass} />
      </Field>
    </FormDialog>
  );
}
