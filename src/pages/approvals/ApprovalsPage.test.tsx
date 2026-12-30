import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import { ApprovalsPage, itsScreen } from './ApprovalsPage';

const getContract = vi.hoisted(() => vi.fn());
const item = vi.hoisted(() => ({ kind: 'contract_change' as const, id: 'c1', action: 'usdt_token', summary: 'USDT token: new address', canDecide: true, approve: { method: 'PATCH', path: '/contracts/changes/c1/approve' }, reject: { method: 'PATCH', path: '/contracts/changes/c1/reject' } }));
vi.mock('@/api/contracts', () => ({ contractKey: (k: string) => ['contracts', 'one', k], getContract }));
vi.mock('@/api/approvals', () => ({ approvalCountKey: ['approvals', 'count'], getApprovalCount: async () => ({ waiting: 1, byKind: { contract_change: 1 } }), listApprovals: async () => ({ results: [item], totalResults: 1 }), decideApproval: vi.fn() }));
vi.mock('@/lib/useMedia', () => ({ useCompact: () => false }));
vi.mock('@/components/shell/AppShell', () => ({ PageHeader: () => null }));

const NEW = '0x1111111111111111111111111111111111111111';

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/approvals/contract_change/c1']}>
        <Routes>
          <Route path="/approvals/:kind/:itemId" element={<ApprovalsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('a contract address change in the inbox', () => {
  it('shows the new address and its warning before it can be approved', async () => {
    getContract.mockResolvedValue({ key: 'usdt_token', warning: 'This affects real payments.', pending: { id: 'c1', newAddress: NEW } });
    open();
    expect(await screen.findByText(NEW)).toBeInTheDocument();
    expect(screen.getByText('This affects real payments.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
    expect(itsScreen(item)).toBe('/pool/contracts/usdt_token');
  });

  it("can't be approved when the addresses couldn't be read", async () => {
    getContract.mockRejectedValue(new Error('No answer.'));
    open();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent("can't be approved here"));
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
  });
});
