import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import type { Parameter } from '@/api/parameters';
import type { MetricWeightRow } from '@/lib/settings';
import { MetricWeightsDialog } from './SettingForms';

const proposeChangeSet = vi.fn();
vi.mock('@/api/parameters', () => ({ proposeChangeSet: (...args: unknown[]) => proposeChangeSet(...args) }));

const row = (name: string, metric: string, weight: number): MetricWeightRow<Parameter> => ({
  name,
  key: `metric_weight_${metric}`,
  weight,
  setting: { key: `metric_weight_${metric}`, value: weight, type: 'static' }
});

const FINANCIAL = [row('Loans taken', 'loans_taken', 10), row('Repaid on time', 'loans_repaid_on_time', 40), row('Defaults', 'defaults', 30), row('External credit', 'external_credit', 20)];

const client = new QueryClient();
const dialog = (rows: MetricWeightRow<Parameter>[], onClose = vi.fn()) => (
  <QueryClientProvider client={client}>
    <MetricWeightsDialog pillar="Financial" rows={rows} onClose={onClose} />
  </QueryClientProvider>
);

function open(rows = FINANCIAL) {
  const onClose = vi.fn();
  render(dialog(rows, onClose));
  return onClose;
}

describe('the metric weights form', () => {
  beforeEach(() => proposeChangeSet.mockReset());

  it('opens with the weights in force and their total', () => {
    open();
    expect(screen.getByLabelText(/^Loans taken/)).toHaveValue('10');
    expect(screen.getByLabelText(/^Defaults/)).toHaveValue('30');
    expect(screen.getByText('Total 100 of 100.')).toBeInTheDocument();
  });

  it('keeps a running total and sends nothing unless it is 100', () => {
    open();
    fireEvent.change(screen.getByLabelText(/^Loans taken/), { target: { value: '20' } });
    expect(screen.getByText('Total 110 of 100.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Propose the weights' }));
    expect(screen.getByText('The weights must total 100, but total 110.')).toBeInTheDocument();
    expect(proposeChangeSet).not.toHaveBeenCalled();
  });

  it('proposes the changed weights as one change set for approval', async () => {
    proposeChangeSet.mockResolvedValue({ changeSetId: 'set-1', changes: [] });
    const onClose = open();
    fireEvent.change(screen.getByLabelText(/^Loans taken/), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/^Defaults/), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Propose the weights' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(proposeChangeSet).toHaveBeenCalledWith(
      [
        { key: 'metric_weight_loans_taken', value: 20 },
        { key: 'metric_weight_defaults', value: 20 }
      ],
      undefined
    );
  });

  it('fills in once the weights load, and keeps the weights it opened with through a refresh', () => {
    const { rerender } = render(dialog([]));
    expect(screen.getByText('Loading the weights…')).toBeInTheDocument();
    rerender(dialog(FINANCIAL));
    expect(screen.getByLabelText(/^Defaults/)).toHaveValue('30');
    // another admin's approval arrives while the form is open: what counts as changed is still against 30
    rerender(dialog(FINANCIAL.map((r) => (r.key === 'metric_weight_defaults' ? { ...r, weight: 25 } : r))));
    fireEvent.click(screen.getByRole('button', { name: 'Propose the weights' }));
    expect(screen.getByText('Change at least one weight.')).toBeInTheDocument();
  });

  it('refuses while a change to one of the weights is waiting', () => {
    open(FINANCIAL.map((r) => (r.key === 'metric_weight_defaults' ? { ...r, setting: { ...r.setting, changePending: true } } : r)));
    fireEvent.change(screen.getByLabelText(/^Loans taken/), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText(/^External credit/), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Propose the weights' }));
    expect(screen.getByText('A change to these weights is already waiting for approval.')).toBeInTheDocument();
    expect(proposeChangeSet).not.toHaveBeenCalled();
  });
});
