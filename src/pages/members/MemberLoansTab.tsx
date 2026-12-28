import * as React from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { getMemberLoans, type MemberLoan } from '@/api/loans';
import type { Account } from '@/api/types';
import { Badge, Banner } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lines } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Muted, SectionTitle } from '@/components/ui/parts';
import { formatDate, formatDateTime, formatIn, formatNumber } from '@/lib/format';
import { loanNotCountedReason, MEMBER_LOAN_STATUSES, memberLoanStatus } from '@/lib/labels';
import { filterLoans, loansFiltered, NO_LOAN_FILTERS, type LoanFilters } from '@/lib/memberLoans';
import { cn } from '@/lib/utils';

// the row's columns from tablet width; a phone shows each loan on two short lines
const GRID = 'md:grid-cols-[12px_1fr_1fr_1fr_minmax(0,1.3fr)] md:gap-3';

/**
 * Two decimals, or up to six for an amount below 1, which two would change too much. In full when even those would hide
 * it, and for a coin whose smallest shown part is worth a lot, such as BTCB.
 */
function amount(value: string, currency: string) {
  const small = Math.abs(Number(value)) < 1 && (value.split('.')[1] ?? '').replace(/0+$/, '').length > 2;
  if (currency !== 'USDT' && currency !== 'BLOCKS') return formatIn(value, currency, { full: true });
  if (!small) return formatIn(value, currency);
  return `${formatNumber(Math.abs(Number(value)) < 0.000001 ? value : formatNumber(value, 6))} ${currency}`;
}

/** In full when it is below the minimum that counts, so it isn't rounded up to it. */
function loanAmount(l: MemberLoan) {
  if (!l.borrowed) return 'Not read yet';
  return l.notCountedReason === 'below_min_amount' ? formatIn(l.borrowed, 'USDT', { full: true }) : amount(l.borrowed, 'USDT');
}

function paid(l: MemberLoan) {
  if (l.paid) return { v: amount(l.paid, 'USDT') };
  if (!l.paidUnavailable) return { v: 'Not read yet' };
  return l.source === 'guaranteed' ? { v: 'Not fully reported' } : { v: 'Not known', note: "An older loan, whose own payments can't be told apart." };
}

function collateral(l: MemberLoan) {
  const closed = l.status === 'liquidated' || l.status?.startsWith('repaid');
  if (l.collateralAmount && Number(l.collateralAmount) > 0) return amount(l.collateralAmount, l.collateralAsset ?? '');
  return closed || l.collateralAmount ? 'None held' : 'Not known';
}

function LoanDetails({ l }: { l: MemberLoan }) {
  const guaranteed = l.source === 'guaranteed';
  return (
    <>
      <Lines
        rows={[
          { k: 'Loan amount', v: loanAmount(l) },
          { k: 'Paid amount', ...paid(l) },
          { k: 'Request date', v: formatDateTime(l.openedAt) },
          { k: 'Due date', v: l.dueAt ? formatDateTime(l.dueAt) : 'No due date' },
          guaranteed ? { k: 'Lender', v: l.lender ?? '—' } : { k: 'Collateral', v: collateral(l) },
          l.counted === false ? { k: 'Trust Score', v: 'Not counted', note: loanNotCountedReason(l.notCountedReason) } : { k: 'Trust Score', v: 'Counted' }
        ]}
      />
      {guaranteed ? (
        <Link to={`/loans/${l.loanId}`} className="self-start font-semibold text-ink-strong underline underline-offset-4">
          {l.guaranteeId ?? 'Open the loan'}
        </Link>
      ) : null}
      {l.readAt ? <span className="text-xs text-muted">Read on-chain {formatDateTime(l.readAt, { zone: true })}</span> : null}
    </>
  );
}

/** One loan on a line that opens to its details. */
function LoanRow({ l }: { l: MemberLoan }) {
  const [open, setOpen] = React.useState(false);
  const details = React.useId();
  const status = memberLoanStatus(l.status);
  const due = l.dueAt ? formatDate(l.dueAt) : 'No due date';
  return (
    <li className="border-t border-line first:border-t-0">
      <button
        type="button"
        aria-label={`Requested ${formatDate(l.openedAt)}, loan amount ${loanAmount(l)}, ${l.dueAt ? `due ${due}` : 'no due date'}, ${status.text}`}
        aria-expanded={open}
        aria-controls={open ? details : undefined}
        onClick={() => setOpen(!open)}
        className={cn('grid min-h-11 w-full grid-cols-[12px_1fr_fit-content(55%)] items-center gap-x-2.5 gap-y-0.5 px-3.5 py-2 text-left text-ink hover:bg-page focus-visible:-outline-offset-2', GRID)}
      >
        <svg aria-hidden="true" viewBox="0 0 12 12" className={cn('size-3 shrink-0 transition-transform motion-reduce:transition-none', open && 'rotate-90')}>
          <path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="font-semibold">{formatDate(l.openedAt)}</span>
        <span className="text-right tabular-nums md:text-left">{loanAmount(l)}</span>
        <span className="col-start-2 text-muted md:col-start-auto md:text-ink">
          {l.dueAt ? <span className="md:hidden">Due </span> : null}
          {due}
        </span>
        <span className="justify-self-end md:justify-self-start">
          {/* the longest statuses wrap in a narrow panel */}
          <Badge tone={status.tone} className="whitespace-normal">
            {status.text}
          </Badge>
        </span>
      </button>
      {open ? (
        <div id={details} className="flex flex-col gap-1.5 bg-page px-3.5 pb-3 pt-1 md:pl-[38px]">
          <LoanDetails l={l} />
        </div>
      ) : null}
    </li>
  );
}

function LoanGroup({ title, help, empty, noMatch, loans, shown }: { title: string; help: string; empty: string; noMatch: string; loans: MemberLoan[]; shown: MemberLoan[] }) {
  const all = `${loans.length} ${loans.length === 1 ? 'loan' : 'loans'}`;
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionTitle>{title}</SectionTitle>
        {loans.length ? (
          <span role="status" aria-label={`${title} shown`} className="text-muted">
            {shown.length === loans.length ? all : `${shown.length} of ${all}`}
          </span>
        ) : null}
      </div>
      <Muted>{help}</Muted>
      {shown.length ? (
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <div aria-hidden="true" className={cn('hidden border-b border-line px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted md:grid', GRID)}>
            <span />
            <span>Requested</span>
            <span>Loan amount</span>
            <span>Due</span>
            <span>Status</span>
          </div>
          <ul aria-label={title} className="m-0 list-none p-0">
            {shown.map((l) => (
              <LoanRow key={l.loanId} l={l} />
            ))}
          </ul>
        </div>
      ) : (
        <Muted>{loans.length ? noMatch : empty}</Muted>
      )}
    </section>
  );
}

function Loans({ loans }: { loans: MemberLoan[] }) {
  const [filters, setFilters] = React.useState(NO_LOAN_FILTERS);
  const set = (change: Partial<LoanFilters>) => setFilters((f) => ({ ...f, ...change }));
  const filtered = loansFiltered(filters);
  const shown = filterLoans(loans, filters);
  const clear = (
    <Button variant="outline" onClick={() => setFilters(NO_LOAN_FILTERS)}>
      Clear the filters
    </Button>
  );
  const group = (guaranteed: boolean) => {
    const of = (list: MemberLoan[]) => list.filter((l) => (l.source === 'guaranteed') === guaranteed);
    return { loans: of(loans), shown: of(shown) };
  };
  return (
    <div className="flex flex-col gap-5">
      {loans.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input type="search" aria-label="Search loans" placeholder="Amount, date or guarantee ID" value={filters.search} onChange={(e) => set({ search: e.target.value })} className="min-w-0 flex-[1_1_220px] md:max-w-[280px]" />
          <label className="flex items-center gap-1.5">
            <span className="text-muted">From</span>
            <Input type="date" aria-label="Requested from" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} className="w-auto" />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-muted">To</span>
            <Input type="date" aria-label="Requested to" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} className="w-auto" />
          </label>
          <select aria-label="Status" value={filters.status} onChange={(e) => set({ status: e.target.value })} className="min-h-9 min-w-0 max-w-full rounded-ctl border border-ctl bg-surface px-2 text-ink">
            <option value="">All statuses</option>
            {MEMBER_LOAN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {memberLoanStatus(s).text}
              </option>
            ))}
          </select>
          {filtered && shown.length ? clear : null}
        </div>
      ) : null}
      {filtered && !shown.length ? (
        <div role="status" className="flex flex-col items-start gap-2.5 rounded-card border border-line bg-surface p-4">
          <span className="font-semibold">0 of {loans.length} loans match</span>
          <Muted>No loan fits this search and these filters.</Muted>
          {clear}
        </div>
      ) : (
        <>
          <LoanGroup title="On-chain loans" help="Taken from Lipa against their own collateral. The pool doesn't guarantee them; the ones that qualify count in this member's Trust Score only." empty="This member has no on-chain loans." noMatch="No on-chain loan matches." {...group(false)} />
          <LoanGroup title="Guaranteed loans" help="Loans from lenders that a guarantee backs." empty="This member has no guaranteed loans." noMatch="No guaranteed loan matches." {...group(true)} />
        </>
      )}
    </div>
  );
}

/** A member's loans: those the pool guarantees, and those they took on-chain, which count only in their Trust Score. */
export function LoansTab({ member }: { member: Account }) {
  const id = member.id!;
  const query = useQuery({ queryKey: ['members', id, 'loans'], queryFn: () => getMemberLoans(id) });
  if (query.isPending) return <Muted>Loading loans…</Muted>;
  if (query.isError) return <Banner tone="bad">{errorMessage(query.error)}</Banner>;
  // another member's loans start with no filters
  return <Loans key={id} loans={query.data} />;
}
