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

const V1 = '0x918400D1c507dd6Ad570E119Fae41Ce84983be3A';
const readAt = '2026-12-30T17:15:00Z';
const withContracts: AssetBalances = {
  ...balances,
  lastReadAt: readAt,
  lockedBlocks: {
    amount: '72.83',
    valueUsdt: '583.16',
    contracts: [
      { key: 'lipa_savings_lock', name: 'Lipa savings', address: '0xa3e9000000000000000000000000000000000d55', amount: '66.75', readAt },
      { key: 'vesting_vault_v1', name: 'Vault V1', address: V1, amount: '6.08', readAt: '2026-12-30T17:13:00Z' }
    ]
  },
  usdtVaultSavings: { amount: '1.53', valueUsdt: '1.53', source: 'onchain', readAt, contracts: [{ key: 'usdt_vault', name: 'Savings vault', address: V1, amount: '1.53', readAt }] },
  lp: { tokens: '1.5', blocks: '10', usdt: '79.93', valueUsdt: '159.86', readAt, contracts: [{ key: 'lp_pair', name: 'PancakeSwap', address: V1, amount: '1.5', readAt }] }
};

async function open(b: AssetBalances = balances) {
  getAssetBalances.mockResolvedValue(b);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackingPanel memberId="m1" prices={false} />
    </QueryClientProvider>
  );
  await screen.findByText('Backing (Individual Worth)');
}

/** The API sends null where its schema only says a field may be missing. */
const none = null as unknown as undefined;

/** What a line shows beside its label. */
const line = (label: string) => screen.getByText(label, { selector: 'dt' }).parentElement!.querySelector('dd')?.textContent;

describe("a member's backing", () => {
  beforeEach(() => setAssetBalances.mockReset().mockResolvedValue(balances));

  it('totals the backing, with one last read time for the whole', async () => {
    await open();
    expect(screen.getByText('11.7093 USDT → 11.7093 USDT')).toBeInTheDocument();
    expect(line('Last read on-chain')).toBe('28 Dec 2026, 09:00 EAT');
    expect(screen.queryByText(/Vault savings last read|LP last read/)).not.toBeInTheDocument();
    expect(screen.getByText('Entered by an admin · Never set')).toBeInTheDocument();
  });

  it('lists each contract under its asset, with its amount and its full address on BscScan', async () => {
    await open(withContracts);
    const locked = within(screen.getByRole('list', { name: 'Contracts holding locked BLOCKS' }));
    expect(locked.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Lipa savings0xa3e9…0d5566.75 BLOCKS', 'Vault V10x9184…be3A6.08 BLOCKS']);
    const link = locked.getByRole('link', { name: `Vault V1: ${V1}, on BscScan, opens in a new tab` });
    expect(link).toHaveAttribute('href', `https://bscscan.com/address/${V1}`);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(within(screen.getByRole('list', { name: 'Contracts holding LP' })).getByText('1.5 LP tokens')).toBeInTheDocument();
    expect(line('Last read on-chain')).toBe('30 Dec 2026, 20:15 EAT');
    expect(screen.queryByText(/^Last read \d/)).not.toBeInTheDocument();
  });

  it("shows a contract's own time only when it is behind the last read", async () => {
    const contracts = withContracts.lockedBlocks!.contracts!;
    await open({ ...withContracts, lockedBlocks: { ...withContracts.lockedBlocks, contracts: [contracts[0]!, { ...contracts[1]!, readAt: '2026-12-30T11:00:00Z' }, { key: 'vesting_vault_v2', name: 'Vault V2', address: none, amount: '0', readAt: none }] } });
    const rows = within(screen.getByRole('list', { name: 'Contracts holding locked BLOCKS' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(rows[0]).not.toContain('Last read');
    expect(rows[1]).toContain('Last read 30 Dec 2026, 14:00 EAT');
    expect(rows[2]).toBe('Vault V20 BLOCKSNot read yet');
  });

  it('says when a changed address has not been read yet', async () => {
    const contracts = withContracts.lockedBlocks!.contracts!;
    await open({ ...withContracts, lockedBlocks: { ...withContracts.lockedBlocks, contracts: [{ ...contracts[0]!, awaitingFirstRead: true }] } });
    expect(screen.getByText(/The address was changed/)).toBeInTheDocument();
  });

  it('says when nothing has been read yet', async () => {
    await open({ ...balances, usdtVaultSavings: { amount: '40', valueUsdt: '40', source: 'manual' } });
    expect(screen.getByText('Entered by an admin; not read on-chain yet')).toBeInTheDocument();
    expect(line('Last read on-chain')).toBe('Not read yet');
  });

  it('says an amount an admin entered is not what the contract holds', async () => {
    await open({ ...withContracts, usdtVaultSavings: { amount: '40', valueUsdt: '40', source: 'manual', contracts: [{ key: 'usdt_vault', name: 'Savings vault', address: V1, amount: '0' }] } });
    expect(screen.getByText('Entered by an admin; not read on-chain yet')).toBeInTheDocument();
  });

  it('shows what LP is made up of, and no LP from an API that sends none', async () => {
    await open({ ...balances, lp: { tokens: '1.5', blocks: '10', usdt: '79.93', valueUsdt: '159.86', readAt: '2026-12-28T06:00:00Z' } });
    expect(screen.getByText('1.5 LP tokens → 159.86 USDT')).toBeInTheDocument();
    expect(screen.getByText('Made up of 10 BLOCKS and 79.93 USDT')).toBeInTheDocument();
    cleanup();
    await open({ ...balances, lp: { tokens: '1.5', blocks: none, usdt: none, valueUsdt: '0', readAt: none } });
    expect(screen.getByText(/not known until a BLOCKS price is read/)).toBeInTheDocument();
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
