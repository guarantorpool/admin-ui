import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import type { AssetBalances } from '@/api/members';
import { BackingPanel } from './BackingPanel';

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
