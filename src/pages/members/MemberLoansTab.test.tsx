import { fireEvent, render, screen, within } from '@testing-library/react';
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

const contract = '0x26ba5f3563127a8d1fdf0fd1ce8b3def13cacf8e';
const onchain: MemberLoan = { loanId: 'a', source: 'lipa_onchain', contract, borrowed: '500', paid: '20.5', debt: '481.25', collateralAmount: '0.0125', collateralAsset: 'BTCB', openedAt: '2026-10-27T10:00:00Z', dueAt: '2027-04-18T10:00:00Z', status: 'open', readAt: '2026-12-28T06:00:00Z', counted: true };
const old: MemberLoan = { ...onchain, loanId: 'b', borrowed: '1909.928212', paid: '0', debt: '1940.27', collateralAmount: '0.4', collateralAsset: 'BLOCKS', openedAt: '2026-10-16T09:26:18Z', dueAt: '2026-10-16T09:56:18Z', status: 'defaulted' };
const guaranteed: MemberLoan = { loanId: 'g', source: 'guaranteed', guaranteeId: 'GPG-2026-000001', lender: 'Umoja', borrowed: '100', paid: '30', debt: '80', openedAt: '2026-12-01T10:00:00Z', dueAt: '2027-03-01T10:00:00Z', status: 'open', counted: true };

const rows = async (name = 'On-chain loans') => within(await screen.findByRole('list', { name })).getAllByRole('listitem');
const requested = async (name?: string) => (await rows(name)).map((r) => /Requested (\d+ \w+ \d+)/.exec(within(r).getByRole('button').getAttribute('aria-label')!)![1]);

describe("a member's Loans tab", () => {
  it('shows each loan on one line that opens to its details, without the debt', async () => {
    show([onchain, old]);
    const [first, second] = await rows();
    expect(first).toHaveTextContent('27 Oct 2026');
    expect(first).toHaveTextContent('500.00 USDT');
    expect(first).toHaveTextContent('18 Apr 2027');
    expect(first).toHaveTextContent('Open');
    expect(first).not.toHaveTextContent('Paid amount');

    const line = within(second!).getByRole('button', { expanded: false });
    fireEvent.click(line);
    expect(line).toHaveAttribute('aria-expanded', 'true');
    expect(second).toHaveTextContent('Loan amount1,909.93 USDT');
    expect(second).toHaveTextContent('Paid amount0.00 USDT');
    expect(second).toHaveTextContent('Request date16 Oct 2026, 12:26');
    expect(second).toHaveTextContent('Due date16 Oct 2026, 12:56');
    expect(second).toHaveTextContent('Collateral0.40 BLOCKS');
    expect(second).toHaveTextContent('Trust ScoreCounted');
    expect(second).toHaveTextContent('Read on-chain 28 Dec 2026, 09:00 EAT');
    expect(document.body).not.toHaveTextContent(/debt|1,940\.27|481\.25/i);
    fireEvent.click(line);
    expect(second).not.toHaveTextContent('Paid amount');
  });

  it('makes each line a button, so the keyboard reaches and opens it', async () => {
    show([onchain]);
    const [row] = await rows();
    const line = within(row!).getByRole('button', { name: 'Requested 27 Oct 2026, loan amount 500.00 USDT, due 18 Apr 2027, Open' });
    expect(line.tagName).toBe('BUTTON');
    line.focus();
    expect(line).toHaveFocus();
    // what the browser sends for Enter and Space on a focused button
    fireEvent.click(line);
    expect(row).toHaveTextContent('Paid amount20.50 USDT');
    expect(row).toHaveTextContent('Collateral0.0125 BTCB');
  });

  it('never shows an unread paid amount as 0, nor collateral on a repaid loan', async () => {
    show([
      { ...onchain, paid: undefined },
      { ...onchain, loanId: 'c', status: 'repaid', collateralAmount: '0' },
      { ...onchain, loanId: 'd', status: 'repaid', contract: undefined, paid: undefined, paidUnavailable: true, collateralAmount: undefined, collateralAsset: undefined },
      { ...onchain, loanId: 'e', contract: undefined, paid: undefined, paidUnavailable: false }
    ]);
    const list = await rows();
    for (const r of list) fireEvent.click(within(r).getByRole('button'));
    expect(list[0]).toHaveTextContent('Paid amountNot read yet');
    expect(list[1]).toHaveTextContent('CollateralNone held');
    expect(list[2]).toHaveTextContent("Paid amountAn older loan, whose own payments can't be told apart.Not known");
    expect(list[2]).toHaveTextContent('CollateralNone held');
    expect(list[3]).toHaveTextContent('Paid amountNot read yet');
  });

  it('gives the reason when a loan does not count', async () => {
    const reasons = {
      no_due_date: 'It has no due date.',
      below_min_amount: 'The amount borrowed is below the minimum loan amount.',
      below_min_length: 'It is shorter than the minimum loan length.',
      amount_not_read: 'The amount borrowed has not been read yet.'
    } as const;
    const codes = Object.keys(reasons) as (keyof typeof reasons)[];
    show(codes.map((c) => ({ ...onchain, loanId: c, counted: false, notCountedReason: c, borrowed: '0.999999' })));
    const list = await rows();
    // not rounded up to the minimum it is below
    expect(list[1]).toHaveTextContent('0.999999 USDT');
    for (const [i, c] of codes.entries()) {
      fireEvent.click(within(list[i]!).getByRole('button'));
      expect(list[i]).toHaveTextContent(`${reasons[c]}Not counted`);
    }
  });

  it.each([
    ['1,909.93', '16 Oct 2026'],
    ['1909.928', '16 Oct 2026'],
    ['16 oct', '16 Oct 2026'],
    ['16 October 2026', '16 Oct 2026'],
    ['2026-10-27', '27 Oct 2026'],
    ['27/10/2026', '27 Oct 2026'],
    ['500', '27 Oct 2026']
  ])('finds a loan by %s', async (text, day) => {
    show([onchain, old]);
    await rows();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search loans' }), { target: { value: text } });
    expect(await requested()).toEqual([day]);
    expect(screen.getByRole('status', { name: 'On-chain loans shown' })).toHaveTextContent('1 of 2 loans');
  });

  it.each(['5 Sep 2026', '05 sept 2026', '05 September 2026', '5/9/2026', '05/09/2026'])('finds a September loan by %s', async (text) => {
    show([{ ...old, openedAt: '2026-09-05T06:26:23Z' }, onchain]);
    await rows();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });
    expect(await rows()).toHaveLength(1);
  });

  it('does not round a loan up to the minimum it is below, nor most of a coin away', async () => {
    show([{ ...onchain, borrowed: '99.999', counted: false, notCountedReason: 'below_min_amount', collateralAmount: '1.234567' }]);
    const [row] = await rows();
    fireEvent.click(within(row!).getByRole('button'));
    expect(row).toHaveTextContent('Loan amount99.999 USDT');
    expect(row).toHaveTextContent('Collateral1.234567 BTCB');
  });

  it('finds a guaranteed loan by its guarantee ID', async () => {
    show([onchain, guaranteed]);
    await rows();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'gpg-2026-000001' } });
    expect(await requested('Guaranteed loans')).toEqual(['1 Dec 2026']);
    expect(screen.getByText('No on-chain loan matches.')).toBeInTheDocument();
  });

  it('filters by the days a loan was requested on, both included, and by status', async () => {
    // 22:30 UTC on the 26th is already the 27th in Nairobi
    show([{ ...onchain, openedAt: '2026-10-26T22:30:00Z' }, old]);
    await rows();
    fireEvent.change(screen.getByLabelText('Requested from'), { target: { value: '2026-10-27' } });
    expect(await requested()).toEqual(['27 Oct 2026']);
    fireEvent.change(screen.getByLabelText('Requested from'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Requested to'), { target: { value: '2026-10-16' } });
    expect(await requested()).toEqual(['16 Oct 2026']);
    fireEvent.change(screen.getByLabelText('Requested to'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'open' } });
    expect(await requested()).toEqual(['27 Oct 2026']);
  });

  it('says when nothing matches and clears the filters', async () => {
    show([onchain, old]);
    await rows();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing' } });
    expect(screen.getByRole('status')).toHaveTextContent('0 of 2 loans match');
    fireEvent.click(screen.getByRole('button', { name: 'Clear the filters' }));
    expect(await rows()).toHaveLength(2);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('shows a guaranteed loan in its own section with its lender and a link to it', async () => {
    show([guaranteed]);
    const [row] = await rows('Guaranteed loans');
    fireEvent.click(within(row!).getByRole('button'));
    expect(row).toHaveTextContent('LenderUmoja');
    expect(row).toHaveTextContent('Paid amount30.00 USDT');
    expect(row).not.toHaveTextContent('Collateral');
    expect(screen.getByRole('link', { name: 'GPG-2026-000001' })).toHaveAttribute('href', '/loans/g');
    expect(screen.getByText('This member has no on-chain loans.')).toBeInTheDocument();
  });

  it('shows only to a role that can read guarantees', () => {
    expect(memberTabs({ role: 'reader', permissions: ['MEMBERS.READ', 'GUARANTEES.READ'] }).map((t) => t.value)).toContain('loans');
    expect(memberTabs({ role: 'reader', permissions: ['MEMBERS.READ'] }).map((t) => t.value)).not.toContain('loans');
  });
});
