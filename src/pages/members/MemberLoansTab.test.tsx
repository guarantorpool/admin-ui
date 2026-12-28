import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import type { MemberLoan } from '@/api/loans';
import { memberTabs } from './MemberDetail';
import { LoansTab } from './MemberLoansTab';

const getMemberLoans = vi.fn();
vi.mock('@/api/loans', async (original) => ({ ...(await original<object>()), getMemberLoans: (id: string) => getMemberLoans(id) }));

function show(loans: MemberLoan[]) {
  getMemberLoans.mockResolvedValue(loans);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <LoansTab member={{ id: 'm1' }} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const onchain: MemberLoan = { loanId: 'a', source: 'lipa_onchain', borrowed: '500', debt: '501.25', collateralAmount: '0.0125', collateralAsset: 'BTCB', openedAt: '2026-10-20T10:00:00Z', dueAt: '2027-04-18T10:00:00Z', graceEndsAt: '2027-05-02T10:00:00Z', status: 'open', readAt: '2026-12-28T06:00:00Z' };

describe("a member's Loans tab", () => {
  it("names each on-chain loan's own collateral coin, with its debt, dates and status", async () => {
    show([onchain, { ...onchain, loanId: 'b', debt: '0', collateralAsset: 'BLOCKS', collateralAmount: '0', status: 'repaid_after_default', closedAt: '2026-11-24T10:00:00Z' }]);
    const cards = within(await screen.findByRole('list', { name: 'On-chain loans' })).getAllByRole('listitem');
    expect(cards[0]).toHaveTextContent('501.25 USDT');
    expect(cards[0]).toHaveTextContent('0.0125 BTCB');
    expect(cards[0]).toHaveTextContent('18 Apr 2027');
    expect(cards[0]).toHaveTextContent('Open');
    expect(cards[1]).toHaveTextContent('Repaid after default');
    expect(cards[1]).toHaveTextContent('24 Nov 2026');
    expect(screen.getByText('This member has no guaranteed loans.')).toBeInTheDocument();
  });

  it('keeps a loan that does not count in the list, with the reason', async () => {
    const reasons = {
      no_due_date: 'It has no due date.',
      below_min_amount: 'The amount borrowed is below the minimum loan amount.',
      below_min_length: 'It is shorter than the minimum loan length.',
      amount_not_read: 'The amount borrowed has not been read yet.'
    } as const;
    const codes = Object.keys(reasons) as (keyof typeof reasons)[];
    show([{ ...onchain, counted: true }, ...codes.map((c) => ({ ...onchain, loanId: c, counted: false, notCountedReason: c, borrowed: '0.999999' }))]);
    const cards = within(await screen.findByRole('list', { name: 'On-chain loans' })).getAllByRole('listitem');
    expect(cards).toHaveLength(5);
    expect(cards[0]).not.toHaveTextContent('Not counted');
    // not rounded up to the minimum it is below
    expect(cards[2]).toHaveTextContent('Loan of 0.999999 USDT');
    codes.forEach((c, i) => {
      expect(within(cards[i + 1]!).getByText('Not counted')).toBeInTheDocument();
      expect(cards[i + 1]).toHaveTextContent(reasons[c]);
    });
  });

  it('links a guaranteed loan to its page', async () => {
    show([{ loanId: 'g', source: 'guaranteed', guaranteeId: 'GPG-2026-000001', lender: 'Umoja', borrowed: '100', debt: '110', openedAt: '2026-12-01T10:00:00Z', dueAt: '2027-03-01T10:00:00Z', status: 'open' }]);
    expect(await screen.findByRole('link', { name: 'GPG-2026-000001' })).toHaveAttribute('href', '/loans/g');
    expect(screen.getByText('110.00 USDT')).toBeInTheDocument();
  });

  it('shows only to a role that can read guarantees', () => {
    expect(memberTabs({ role: 'reader', permissions: ['MEMBERS.READ', 'GUARANTEES.READ'] }).map((t) => t.value)).toContain('loans');
    expect(memberTabs({ role: 'reader', permissions: ['MEMBERS.READ'] }).map((t) => t.value)).not.toContain('loans');
  });
});
