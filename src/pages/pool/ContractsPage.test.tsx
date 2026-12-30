import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import type { Contract } from '@/api/contracts';
import { ApiError } from '@/api/errors';
import { ContractsPage } from './ContractsPage';

const calls = vi.hoisted(() => ({ listContracts: vi.fn(), getContract: vi.fn(), checkContract: vi.fn(), proposeContractChange: vi.fn(), listContractChanges: vi.fn(), decideContractChange: vi.fn() }));
const held = vi.hoisted(() => ({ permissions: [] as string[] }));
vi.mock('@/api/contracts', () => ({ contractsKey: ['contracts'], contractKey: (k: string) => ['contracts', 'one', k], ...calls }));
vi.mock('@/components/shell/AppShell', () => ({ PageHeader: () => null }));
vi.mock('@/session/SessionProvider', () => ({ useSession: () => ({ session: { email: 'a@example.com' } }), useGrants: () => ({ role: 'Ops', permissions: held.permissions }) }));

const OLD = '0x918400D1c507dd6Ad570E119Fae41Ce84983be3A';
const NEW = '0x1111111111111111111111111111111111111111';
const vault: Contract = { key: 'vesting_vault_v1', name: 'Vault V1', description: 'Holds BLOCKS.', type: 'contract', address: OLD, editable: true };
const token: Contract = { key: 'usdt_token', name: 'USDT token', description: 'The USDT members pay with.', type: 'contract', address: NEW, editable: true, warning: 'This affects real payments.' };
const wallet: Contract = { key: 'pool_wallet', name: 'Pool wallet', type: 'wallet', editable: false };
const pending = { id: 'c1', key: 'vesting_vault_v1', name: 'Vault V1', oldAddress: OLD, newAddress: NEW, reason: 'Moved', status: 'pending' as const, proposedBy: 'b@example.com', proposedAt: '2026-12-30T10:00:00Z' };

function open(path = '/pool/contracts', one: Contract = vault) {
  calls.listContracts.mockResolvedValue({ groups: [{ key: 'member_assets', name: "Members' assets", contracts: [one.key === vault.key ? one : vault] }, { key: 'tokens', name: 'Tokens', contracts: [token, wallet] }] });
  calls.getContract.mockResolvedValue(one);
  calls.listContractChanges.mockResolvedValue({ results: [], totalResults: 0 });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/pool/contracts/:key?" element={<ContractsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Send for second/ }));

describe('the contracts page', () => {
  beforeEach(() => {
    Object.values(calls).forEach((c) => c.mockReset());
    held.permissions = ['CONTRACTS.READ', 'CONTRACTS.PROPOSE', 'CONTRACTS.APPROVE'];
    calls.checkContract.mockResolvedValue({ address: NEW, ok: true, message: 'Contract found and answers correctly' });
  });

  it('lists each contract by purpose, with its full address', async () => {
    open();
    const assets = within(await screen.findByRole('list', { name: "Members' assets" }));
    expect(assets.getByRole('link', { name: `Vault V1: ${OLD}, on BscScan, opens in a new tab` })).toHaveTextContent(OLD);
    expect(assets.getByRole('button', { name: 'Copy the Vault V1 address' })).toBeInTheDocument();
    const tokens = within(screen.getByRole('list', { name: 'Tokens' }));
    expect(tokens.getByText('None set')).toBeInTheDocument();
    expect(tokens.queryByRole('link', { name: 'Edit Pool wallet' })).toBeNull();
  });

  it('edits in the side panel: checks the address, needs a reason, then sends it', async () => {
    calls.proposeContractChange.mockResolvedValue(pending);
    open();
    fireEvent.click(await screen.findByRole('link', { name: 'Edit Vault V1' }));
    await screen.findByLabelText('New address');
    type('New address', '0x12');
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the full address');
    type('New address', OLD.toLowerCase());
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('This is the current address');
    expect(calls.checkContract).not.toHaveBeenCalled();
    type('New address', NEW);
    expect(await screen.findByText(/Contract found and answers correctly/)).toBeInTheDocument();
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the reason');
    expect(calls.proposeContractChange).not.toHaveBeenCalled();
    type('Reason', ' Moved ');
    submit();
    await waitFor(() => expect(calls.proposeContractChange).toHaveBeenCalledWith('vesting_vault_v1', NEW, 'Moved'));
  });

  it('says why an address is refused, and warns before a token address', async () => {
    calls.checkContract.mockRejectedValue(new ApiError(400, 'Invalid request', 'There is no contract at this address.'));
    open('/pool/contracts/usdt_token', { ...token, address: OLD });
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(screen.getByText('This affects real payments.')).toBeInTheDocument();
    type('New address', NEW);
    expect(await screen.findByText('There is no contract at this address.')).toBeInTheDocument();
  });

  it('lets a different admin approve, showing both addresses in full', async () => {
    calls.decideContractChange.mockResolvedValue({ ...pending, status: 'approved' });
    open('/pool/contracts/vesting_vault_v1', { ...vault, pending });
    const waiting = within(await screen.findByRole('region', { name: 'Waiting for approval' }));
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    fireEvent.click(waiting.getByRole('button', { name: 'Approve' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Approve the new Vault V1 address?' }));
    expect(dialog.getByText(OLD)).toBeInTheDocument();
    expect(dialog.getByText(NEW)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(calls.decideContractChange).toHaveBeenCalledWith('c1', 'approve', undefined));
  });

  it("doesn't let the admin who entered it decide", async () => {
    open('/pool/contracts/vesting_vault_v1', { ...vault, pending: { ...pending, proposedBy: 'A@example.com' } });
    const waiting = within(await screen.findByRole('region', { name: 'Waiting for approval' }));
    expect(waiting.getByRole('button', { name: 'Approve' })).toBeDisabled();
    expect(waiting.getByRole('button', { name: 'Reject' })).toBeDisabled();
  });

  it('points to Pool wallets for the pool wallet, whose history is not here', async () => {
    open('/pool/contracts/pool_wallet', wallet);
    expect(await screen.findByRole('link', { name: 'Open Pool wallets' })).toHaveAttribute('href', '/pool/wallets');
    expect(screen.queryByText(/never been changed|Never;/)).toBeNull();
    expect(calls.listContractChanges).not.toHaveBeenCalled();
  });

  it('offers no edit or decision to a role that can only read', async () => {
    held.permissions = ['CONTRACTS.READ'];
    open('/pool/contracts/vesting_vault_v1', { ...vault, pending });
    await screen.findByRole('region', { name: 'Waiting for approval' });
    expect(screen.queryByRole('button', { name: /Edit|Approve|Reject/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Edit/ })).toBeNull();
  });
});
