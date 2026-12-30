import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { BackingChart } from './DashboardPage';

const getPoolCharts = vi.fn();
vi.mock('@/api/pool', async (original) => ({ ...(await original<object>()), getPoolCharts: () => getPoolCharts() }));

const day = { day: '2026-12-28', lockedBlocks: '100', kesDeposits: '30', vaultSavings: '20', total: '150' };

async function show(backing: object[]) {
  getPoolCharts.mockResolvedValue({ backing });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <BackingChart className="" />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await screen.findByText(/USDT on /);
  fireEvent.click(screen.getByRole('button', { name: 'Show as a table' }));
  const table = await screen.findByRole('table', { name: 'Backing by asset each day' });
  return within(table).getAllByRole('row').map((r) => r.textContent);
}

describe('the backing breakdown', () => {
  it('includes LP between locked BLOCKS and KES deposits', async () => {
    const rows = await show([{ ...day, lp: '0' }, { ...day, day: '2026-12-29', lp: '50', total: '200' }]);
    expect(rows[0]).toBe('DayLocked BLOCKSLPKES depositsUSDT vaultTotal');
    expect(rows[1]).toMatch(/100\.00 USDT50\.00 USDT30\.00 USDT20\.00 USDT200\.00 USDT$/);
  });

  it('leaves LP out while the API sends none', async () => {
    const rows = await show([day]);
    expect(rows[0]).toBe('DayLocked BLOCKSKES depositsUSDT vaultTotal');
  });
});
