import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { getNav } from '@/api/investments';
import type { Parameter } from '@/api/parameters';
import { GuaranteeFormula } from './GuaranteeFormula';

const permissions = vi.hoisted(() => ({ held: [] as string[] }));
vi.mock('@/api/investments', () => ({ navKey: ['pool', 'nav'], getNav: vi.fn() }));
vi.mock('@/session/SessionProvider', () => ({ useGrants: () => ({ role: 'Ops', permissions: permissions.held }) }));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <GuaranteeFormula settings={[{ key: 'pool_safety_factor', value: 5 } as unknown as Parameter]} search="group=money-we-can-guarantee" />
      </MemoryRouter>
    </QueryClientProvider>
  );

const live = (utilization: unknown) => vi.mocked(getNav).mockResolvedValue({ liquidFundsReadAt: '2026-12-30T09:00:00Z', utilization } as never);

describe('Money we can guarantee', () => {
  beforeEach(() => {
    vi.mocked(getNav).mockReset();
    permissions.held = ['PARAMETERS.READ', 'POOL.READ'];
  });

  it('shows the formula, its letters and the figures down to what is left', async () => {
    live({ ratio: '0.5', outstandingGuarantees: '18000', liquidFunds: '10000', claimsToPay: '1000', defaultRate: '0.25', safetyFactor: '5', multiplier: '4', canGuarantee: '36000', availableCapacity: '17999' });
    show();
    expect(screen.getByRole('math')).toBeInTheDocument();
    expect(screen.getByText(/It is 5 now/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Base Default Rate' })).toHaveAttribute('href', '/pool/settings/base_default_rate?group=money-we-can-guarantee');
    expect(await screen.findByText('9,000.00 × min(4, 5)')).toBeInTheDocument();
    expect(screen.getByText('18,000.00 USDT')).toBeInTheDocument();
    expect(screen.getByText('17,999.00 USDT')).toBeInTheDocument();
  });

  it('keeps the formula and the safety factor for a role that cannot read the figures, without asking for them', () => {
    permissions.held = ['PARAMETERS.READ'];
    show();
    expect(screen.getByRole('math')).toBeInTheDocument();
    expect(screen.getByText(/It is 5 now/)).toBeInTheDocument();
    expect(screen.getByText("The live figures aren't available to your role.")).toBeInTheDocument();
    expect(getNav).not.toHaveBeenCalled();
  });

  it('says so when the figures are missing or fail, never a 0', async () => {
    live({ ratio: '0.5', limit: '1' });
    const { unmount, container } = show();
    expect(await screen.findByText("The live figures aren't available now.")).toBeInTheDocument();
    expect(container).not.toHaveTextContent('0.00');
    unmount();
    vi.mocked(getNav).mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByText(/The live figures aren't available:/)).toBeInTheDocument();
  });
});
