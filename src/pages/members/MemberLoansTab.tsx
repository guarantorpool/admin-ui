import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { getMemberLoans, type MemberLoan } from '@/api/loans';
import type { Account } from '@/api/types';
import { Banner } from '@/components/ui/badge';
import { Lines } from '@/components/ui/card';
import { Muted, SectionTitle, StatusPill } from '@/components/ui/parts';
import { formatDate, formatDateTime, formatIn, formatUsdt } from '@/lib/format';
import { loanNotCountedReason, memberLoanStatus } from '@/lib/labels';

/** When it opened and is due, then when its grace period ends or, once closed, when it closed. */
function dates(l: MemberLoan) {
  const liquidated = l.status === 'liquidated';
  const closed = liquidated || l.status?.startsWith('repaid');
  return [
    { k: 'Opened', v: formatDate(l.openedAt) },
    { k: 'Due', v: l.dueAt ? formatDate(l.dueAt) : 'No due date' },
    ...(l.graceEndsAt && !closed ? [{ k: 'Grace period ends', v: formatDate(l.graceEndsAt) }] : []),
    ...(closed ? [{ k: liquidated ? 'Closed' : 'Repaid', v: l.closedAt ? formatDate(l.closedAt) : 'Date not known' }] : [])
  ];
}

function LoanCard({ l }: { l: MemberLoan }) {
  const guaranteed = l.source === 'guaranteed';
  return (
    <li className="flex flex-col gap-1.5 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          {guaranteed ? (
            <Link to={`/loans/${l.loanId}`} className="text-ink-strong underline underline-offset-4">
              {l.guaranteeId ?? 'Guaranteed loan'}
            </Link>
          ) : (
            `Loan of ${l.borrowed ? formatIn(l.borrowed, 'USDT', { full: l.notCountedReason === 'below_min_amount' }) : 'an amount not read yet'}`
          )}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <StatusPill label={memberLoanStatus(l.status)} />
          {l.counted === false ? <StatusPill label={{ text: 'Not counted', tone: 'neutral' }} /> : null}
        </span>
      </div>
      <Lines
        rows={[
          { k: 'Debt', v: l.debt ? formatUsdt(l.debt) : 'Not known' },
          ...(guaranteed
            ? [
                { k: 'Amount', v: formatUsdt(l.borrowed) },
                { k: 'Lender', v: l.lender ?? '—' }
              ]
            : [{ k: 'Collateral', v: l.collateralAsset ? formatIn(l.collateralAmount, l.collateralAsset, { full: true }) : 'Not known' }]),
          ...dates(l)
        ]}
      />
      {l.counted === false ? <Muted>Not counted in the Trust Score. {loanNotCountedReason(l.notCountedReason)}</Muted> : null}
      {l.readAt ? <span className="text-xs text-muted">Read on-chain {formatDateTime(l.readAt, { zone: true })}</span> : null}
    </li>
  );
}

function LoanGroup({ title, help, empty, loans }: { title: string; help: string; empty: string; loans: MemberLoan[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <SectionTitle>{title}</SectionTitle>
      <Muted>{help}</Muted>
      {loans.length ? (
        <ul aria-label={title} className="m-0 flex list-none flex-col gap-2.5 p-0">
          {loans.map((l) => (
            <LoanCard key={l.loanId} l={l} />
          ))}
        </ul>
      ) : (
        <Muted>{empty}</Muted>
      )}
    </section>
  );
}

/** A member's loans: those the pool guarantees, and those they took on-chain, which count only in their Trust Score. */
export function LoansTab({ member }: { member: Account }) {
  const id = member.id!;
  const query = useQuery({ queryKey: ['members', id, 'loans'], queryFn: () => getMemberLoans(id) });
  if (query.isPending) return <Muted>Loading loans…</Muted>;
  if (query.isError) return <Banner tone="bad">{errorMessage(query.error)}</Banner>;
  const loans = query.data;
  return (
    <div className="flex flex-col gap-5">
      <LoanGroup title="On-chain loans" help="Taken from Lipa against their own collateral. The pool doesn't guarantee them; the ones that qualify count in this member's Trust Score only." empty="This member has no on-chain loans." loans={loans.filter((l) => l.source !== 'guaranteed')} />
      <LoanGroup title="Guaranteed loans" help="Loans from lenders that a guarantee backs." empty="This member has no guaranteed loans." loans={loans.filter((l) => l.source === 'guaranteed')} />
    </div>
  );
}
