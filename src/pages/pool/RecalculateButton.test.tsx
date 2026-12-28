import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import { ApiError } from '@/api/errors';
import { RecalculateButton } from './RecalculateButton';
import { WalletAssets } from './WalletAssets';

const recalculateInputs = vi.fn();
const getWalletAssets = vi.fn();
let allowed = true;
vi.mock('@/api/pool', () => ({ recalculateInputs: () => recalculateInputs(), getWalletAssets: () => getWalletAssets(), walletAssetsKey: (a: string) => ['pool', 'wallet', 'assets', a] }));
vi.mock('@/session/SessionProvider', () => ({ useGrants: () => [] }));
vi.mock('@/lib/permissions', () => ({ can: () => allowed }));

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const refresh = vi.spyOn(client, 'invalidateQueries');
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return refresh;
}

describe('Recalculate now', () => {
  beforeEach(() => {
    allowed = true;
    recalculateInputs.mockReset();
  });

  it('refreshes every pool figure once recalculated', async () => {
    recalculateInputs.mockResolvedValue({});
    const refresh = show(<RecalculateButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Recalculate now' }));
    await waitFor(() => expect(refresh).toHaveBeenCalledWith({ queryKey: ['pool'] }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows why it was refused', async () => {
    recalculateInputs.mockRejectedValue(new ApiError(429, 'Too many requests', 'The figures were calculated less than 5 minutes ago. Try again in 3 minutes.'));
    const refresh = show(<RecalculateButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Recalculate now' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 3 minutes.');
    expect(refresh).not.toHaveBeenCalled();
  });

  it("isn't shown to a role that can't manage the pool", () => {
    allowed = false;
    show(<RecalculateButton />);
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
