import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import type { AssetBalances } from '@/api/members';
import { BackingPanel, PriceLines } from './BackingPanel';

const getAssetBalances = vi.fn();
const setAssetBalances = vi.fn();
vi.mock('@/api/members', () => ({
  pendingBackingKey: ['members', 'pending-backing'],
  getAssetBalances: (...args: unknown[]) => getAssetBalances(...args),
  setAssetBalances: (...args: unknown[]) => setAssetBalances(...args),
  decideAssetBalances: vi.fn()
}));
vi.mock('@/session/SessionProvider', () => ({ useSession: () => ({ session: { email: 'a@example.com' } }), useGrants: () => ['MEMBERS.READ', 'MEMBERS.UPDATE'] }));
vi.mock('@/lib/permissions', () => ({ can: () => true }));

const balances: AssetBalances = {
  memberId: 'm1',
  lockedBlocks: { amount: '5', valueUsdt: '10' },
  kesDeposits: { amount: '1300', valueUsdt: '10' },
  usdtVaultSavings: { amount: '11.7093', valueUsdt: '11.7093', source: 'onchain', readAt: '2026-12-28T06:00:00Z' },
  backingUsdt: '31.7093'
};

async function open(b: AssetBalances = balances) {
  getAssetBalances.mockResolvedValue(b);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackingPanel memberId="m1" prices={false} />
    </QueryClientProvider>
  );
  await screen.findByText('USDT vault savings (read on-chain)');
}

/** The API sends null where its schema only says a field may be missing. */
const none = null as unknown as undefined;

/** What a line shows beside its label. */
const line = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement!.querySelector('dd')?.textContent;

describe("a member's backing", () => {
  beforeEach(() => setAssetBalances.mockReset().mockResolvedValue(balances));

  it('shows the vault savings as read on-chain, with when', async () => {
    await open();
    expect(screen.getByText('11.7093 USDT → 11.7093 USDT')).toBeInTheDocument();
    expect(screen.getByText(/^Read on-chain .*2026/)).toBeInTheDocument();
  });

  it('says when the savings have not been read yet', async () => {
    await open({ ...balances, usdtVaultSavings: { amount: '40', valueUsdt: '40', source: 'manual' } });
    expect(screen.getByText('Entered by an admin; not read on-chain yet')).toBeInTheDocument();
  });

  it('shows LP with its two halves and what it counts for', async () => {
    await open({ ...balances, lp: { tokens: '1.5', blocks: '10', usdt: '79.93', valueUsdt: '159.86', readAt: '2026-12-28T06:00:00Z' } });
    expect(line('LP in the USDT/BLOCKS pair (read on-chain)')).toBe('1.5 LP tokens → 159.86 USDT');
    expect(line('LP: BLOCKS half')).toBe('10 BLOCKS');
    expect(line('LP: USDT half')).toBe('79.93 USDT');
    expect(line('LP last read')).toContain('28 Dec 2026');
    expect(screen.getByText(/What locked BLOCKS, LP, KES deposits and vault savings count for/)).toBeInTheDocument();
  });

  it('says so when LP has no price or reading yet, and shows no LP rows when the API sends none', async () => {
    await open({ ...balances, lp: { tokens: '0', blocks: none, usdt: none, valueUsdt: '0', readAt: none } });
    expect(line('LP: BLOCKS half')).toBe('Not known until a BLOCKS price is read');
    expect(line('LP last read')).toBe('Not read on-chain yet');
    cleanup();
    await open();
    expect(screen.queryByText(/^LP/)).not.toBeInTheDocument();
  });

  it('labels the average BLOCKS price used apart from the price now', () => {
    render(<PriceLines prices={{ usdtPerBlocks: '9.1', averageUsdtPerBlocks: '7.993', averageHours: 48, lpHaircut: '0.8', blocksReadAt: '2026-12-28T06:00:00Z' }} />);
    expect(line('BLOCKS price used (48-hour average)')).toBe('7.993 USDT per BLOCKS');
    expect(screen.getByText(/Uses the prices recorded so far/)).toBeInTheDocument();
    expect(line('BLOCKS price now')).toBe('9.1 USDT per BLOCKS');
    expect(line('LP counts at')).toContain('80');
    cleanup();
    render(<PriceLines prices={{ averageUsdtPerBlocks: none, averageHours: 24 }} />);
    expect(line('BLOCKS price used (24-hour average)')).toBe('Not read yet, so locked BLOCKS and LP count for 0');
    cleanup();
    render(<PriceLines prices={{ usdtPerBlocks: '9.1' }} />);
    expect(line('BLOCKS price')).toBe('9.1 USDT per BLOCKS');
    expect(screen.queryByText(/average|price now|LP/)).not.toBeInTheDocument();
  });

  it('enters KES deposits only', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Enter new KES deposits' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Enter new KES deposits' }));
    expect(dialog.queryByLabelText(/vault/i)).toBeNull();
    fireEvent.change(dialog.getByLabelText(/^KES non-withdrawable deposits/), { target: { value: '2600' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Enter the amount' }));
    await waitFor(() => expect(setAssetBalances).toHaveBeenCalledWith('m1', 2600, undefined));
  });
});
