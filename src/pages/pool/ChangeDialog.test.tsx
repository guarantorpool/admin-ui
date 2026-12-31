import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import type { Parameter } from '@/api/parameters';
import { ChangeDialog, ChangeSetDialog } from './SettingForms';

const changeParameter = vi.fn();
vi.mock('@/api/parameters', () => ({ changeParameter: (...args: unknown[]) => changeParameter(...args) }));

const contact: Parameter = { key: 'kyc_verified_needs_contact', value: 1, type: 'static' };
const claimDays: Parameter = { key: 'claim_grace_days', value: 7, type: 'static' };
const show = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe('changing whether a KYC item is needed', () => {
  beforeEach(() => changeParameter.mockReset().mockResolvedValue({}));

  it('is a choice of Yes or No, sent as 1 or 0', async () => {
    const onClose = vi.fn();
    show(<ChangeDialog setting={contact} onClose={onClose} />);
    const value = screen.getByLabelText('New value');
    expect(value.tagName).toBe('SELECT');
    expect(screen.getByText('Now', { selector: 'dt' }).nextElementSibling).toHaveTextContent(/^Yes$/);
    fireEvent.click(screen.getByRole('button', { name: 'Propose the change' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose Yes or No.');
    fireEvent.change(value, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Propose the change' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(changeParameter).toHaveBeenCalledWith('kyc_verified_needs_contact', 0, undefined);
  });

  it('drops a typed value when a change set line moves to a Yes or No setting', () => {
    show(<ChangeSetDialog open start={['claim_grace_days']} settings={[contact, claimDays]} onClose={() => undefined} />);
    fireEvent.change(screen.getByLabelText(/^New value/), { target: { value: '9' } });
    fireEvent.change(screen.getByLabelText('Setting 1'), { target: { value: 'kyc_verified_needs_contact' } });
    expect(screen.getByLabelText(/^New value/)).toHaveValue('');
  });
});
