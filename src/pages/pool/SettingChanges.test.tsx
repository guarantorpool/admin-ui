import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import { ChangeHistory } from './SettingChanges';

const listChanges = vi.fn();
vi.mock('@/api/parameters', () => ({ listChanges: (...args: unknown[]) => listChanges(...args) }));
vi.mock('@/session/SessionProvider', () => ({ useSession: () => ({ session: null }), useGrants: () => [] }));

describe('the settings history', () => {
  it('lists the changes to retired settings, marked Retired, and offers them in the filter', async () => {
    const change = { oldValue: 0.01, newValue: 0.02, status: 'approved', proposedBy: 'a@example.com', proposedAt: '2026-12-01T09:00:00Z' };
    listChanges.mockResolvedValue({
      results: [
        { ...change, id: '1', key: 'min_lock_blocks', retired: true },
        { ...change, id: '2', key: 'operating_fee_rate', retired: false }
      ],
      totalResults: 2
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ChangeHistory settings={[{ key: 'operating_fee_rate' }]} params={new URLSearchParams()} update={vi.fn()} />
      </QueryClientProvider>
    );
    const rows = within(await screen.findByRole('list', { name: 'Setting changes' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Smallest savings lock (BLOCKS): 0.01 to 0.02');
    expect(within(rows[0]!).getByText('Retired')).toBeInTheDocument();
    expect(within(rows[1]!).queryByText('Retired')).toBeNull();
    const retired = screen.getByRole('group', { name: 'Retired settings' });
    expect(within(retired).getByRole('option', { name: 'Smallest savings lock (BLOCKS) · min_lock_blocks' })).toBeInTheDocument();
  });
});
