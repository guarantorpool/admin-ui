import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { LimitTab } from './MemberTabs';

const listParameters = vi.fn();
let permissions: string[] = [];
vi.mock('@/api/parameters', () => ({ listParameters: () => listParameters() }));
vi.mock('@/session/SessionProvider', () => ({ useGrants: () => ({ role: 'reader', permissions }) }));
vi.mock('@/api/members', async (original) => ({
  ...(await original<object>()),
  getNetworkValue: async () => ({ rawNetworkValue: '1000', individualWorth: '50', adjustedNetworkValue: '280' }),
  getNetworkValueHistory: async () => ({ results: [], totalResults: 0 })
}));

function show(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LimitTab member={{ id: 'm1' }} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const NAMED = 'MIN(Raw Network Value, network share × Raw Network Value + worth multiplier × Individual Worth)';
const label = async () => (await screen.findByText('Adjusted Network Value', { selector: 'dt' })) as HTMLElement;

describe('Individual Worth', () => {
  it('lists every asset it counts, LP included', async () => {
    listParameters.mockResolvedValue([]);
    show();
    expect(await screen.findByText('Individual Worth (own BLOCKS, LP, KES deposits and vault savings)')).toBeInTheDocument();
  });
});

describe('the Adjusted Network Value formula', () => {
  beforeEach(() => {
    permissions = ['PARAMETERS.READ'];
    listParameters.mockReset();
  });

  it('shows under the label with the settings in force', async () => {
    listParameters.mockResolvedValue([{ key: 'anv_network_share', value: 0.1 }, { key: 'anv_worth_multiplier', value: 3.6 }]);
    show();
    await waitFor(async () => expect(await label()).toHaveTextContent('MIN(Raw Network Value, 0.1 × Raw Network Value + 3.6 × Individual Worth)'));
  });

  it('names the settings when they fail to load', async () => {
    listParameters.mockRejectedValue(new Error('down'));
    show();
    expect(await label()).toHaveTextContent(NAMED);
    await waitFor(() => expect(listParameters).toHaveBeenCalled());
    expect(await label()).toHaveTextContent(NAMED);
  });

  it("doesn't keep an earlier list's numbers when a reload fails", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['parameters', 'list'], [{ key: 'anv_network_share', value: 0.1 }, { key: 'anv_worth_multiplier', value: 3.6 }]);
    listParameters.mockRejectedValue(new Error('down'));
    show(client);
    await waitFor(async () => expect(await label()).toHaveTextContent(NAMED));
  });

  it("names the settings, and asks for none, for a role that can't read them", async () => {
    permissions = [];
    show();
    expect(await label()).toHaveTextContent(NAMED);
    expect(listParameters).not.toHaveBeenCalled();
  });
});
