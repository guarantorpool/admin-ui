import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import { toast } from 'sonner';
import { ApiError } from '@/api/errors';
import { RefreshButton } from './RefreshButton';
import { WalletAssets } from './WalletAssets';

const refreshPool = vi.fn();
const getWalletAssets = vi.fn();
let allowed = true;
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));
vi.mock('@/api/pool', () => ({ refreshPool: () => refreshPool(), getWalletAssets: () => getWalletAssets(), walletAssetsKey: (a: string) => ['pool', 'wallet', 'assets', a] }));
vi.mock('@/session/SessionProvider', () => ({ useGrants: () => [] }));
vi.mock('@/lib/permissions', () => ({ can: () => allowed }));

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const refresh = vi.spyOn(client, 'invalidateQueries');
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return refresh;
}

describe('Refresh', () => {
  beforeEach(() => {
    allowed = true;
    refreshPool.mockReset();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.warning).mockClear();
  });

  it('updates every pool figure on the page', async () => {
    refreshPool.mockResolvedValue({ liquidFunds: { stale: false } });
    const refresh = show(<RefreshButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(refresh).toHaveBeenCalledWith({ queryKey: ['pool'] }));
    expect(refresh).toHaveBeenCalledWith({ queryKey: ['claims', 'liquidity'] });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Pool figures refreshed.'));
  });

  it("says when the pool wallet couldn't be read and the last good figures stay", async () => {
    refreshPool.mockResolvedValue({ liquidFunds: { stale: true, readAt: '2026-12-28T15:03:00Z' } });
    show(<RefreshButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("The pool wallet couldn't be read now. The last good figures are shown."));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows why it was refused', async () => {
    refreshPool.mockRejectedValue(new ApiError(429, 'Too many requests', 'Try again in 1 minute.'));
    const refresh = show(<RefreshButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 1 minute.');
    expect(refresh).not.toHaveBeenCalled();
  });

  it("isn't shown to a role that can't manage the pool", () => {
    allowed = false;
    show(<RefreshButton />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe("the pool wallet's assets", () => {
  it('lists each asset with its amount and USDT value, and says what the total leaves out', async () => {
    getWalletAssets.mockResolvedValue({ address: '0xAb', known: true, stale: false, totalUsdtValue: '250', readAt: '2026-12-28T06:00:00Z', assets: [{ asset: 'USDT', amount: '250', usdtValue: '250' }, { asset: 'BLOCKS', amount: '100', usdtValue: null, error: "The BLOCKS price couldn't be read" }, { asset: 'BTCB', amount: null, usdtValue: null, error: "The chain couldn't be read now" }] });
    show(<WalletAssets address="0xab" />);
    expect(await screen.findByRole('row', { name: /BLOCKS 100 BLOCKS Not known/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Total 250.00 USDT/ })).toBeInTheDocument();
    expect(screen.getByText(/BLOCKS: The BLOCKS price couldn't be read\. BTCB: The chain couldn't be read now\./)).toBeInTheDocument();
  });

  it("doesn't show another wallet's assets as this one's", async () => {
    getWalletAssets.mockResolvedValue({ address: '0xother', known: true, totalUsdtValue: '250', assets: [{ asset: 'USDT', amount: '250', usdtValue: '250' }] });
    show(<WalletAssets address="0xab" />);
    expect(await screen.findByText(/pool wallet has changed/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
