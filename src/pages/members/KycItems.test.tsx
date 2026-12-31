import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import type { Kyc } from '@/api/kyc';
import type { Account } from '@/api/types';
import { MemberReview } from '@/pages/kyc/MemberReview';
import { OverviewTab, TrustTab } from './MemberTabs';

const getKyc = vi.fn();
const getMember = vi.fn();
const getTrustScore = vi.fn();
vi.mock('@/api/kyc', async (original) => ({ ...(await original<object>()), getKyc: () => getKyc() }));
vi.mock('@/api/members', async (original) => ({
  ...(await original<object>()),
  getMember: () => getMember(),
  getTrustScore: () => getTrustScore(),
  getTrustScoreHistory: () => Promise.resolve({ results: [] }),
  getNetworkValue: () => Promise.resolve({}),
  getUploads: () => Promise.resolve({ results: [] })
}));
vi.mock('@/session/SessionProvider', () => ({ useGrants: () => ({ role: 'Ops', permissions: ['MEMBERS.READ'] }) }));

const at = '2026-12-30T09:00:00Z';
const member = (details: Account['member']): Account => ({ id: 'm1', firstName: 'Amina', lastName: 'Sample', member: details });
const show = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
const field = (name: string) => screen.getByText(name, { selector: 'dt' }).nextElementSibling;
const itemRow = (name: string) => within(screen.getByRole('list', { name: 'KYC' })).getByText(name).closest('li');

const ITEMS: NonNullable<Account['member']>['kycItems'] = [
  { item: 'basic_information', complete: true, source: 'lipa', updatedAt: at, requiredForVerified: true },
  { item: 'identity', complete: true, source: 'guarantor_pool', updatedAt: at, requiredForVerified: true },
  { item: 'contact', complete: true, source: 'lipa', updatedAt: at, requiredForVerified: true },
  { item: 'residence', complete: false, source: 'lipa', updatedAt: at, requiredForVerified: false },
  { item: 'tax_and_income', complete: false, requiredForVerified: false },
  { item: 'next_of_kin', complete: false, requiredForVerified: false }
];

const metric = (name: string, weight: number, score: number, value = '1') => ({ metric: name, pillar: 'identity', weight, value, score, scoreContribution: (weight * score * 0.15) / 100 });

describe("a member's KYC items", () => {
  let compact = false;
  beforeEach(() => {
    compact = false;
    vi.stubGlobal('matchMedia', () => ({ matches: compact, addEventListener: () => undefined, removeEventListener: () => undefined }));
    getTrustScore.mockResolvedValue({
      trustScore: 42,
      metrics: [
        metric('basic_information', 10, 100),
        metric('identity_verified', 25, 100),
        metric('contact_verified', 15, 100),
        metric('residence_verified', 15, 0, '0'),
        metric('tax_and_income_verified', 15, 0, '0'),
        metric('next_of_kin_verified', 10, 0, '0'),
        { ...metric('account_age', 10, 20, '365'), benchmark: '1825' }
      ]
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists each KYC item as complete or not, with its source and last update', () => {
    show(<OverviewTab member={member({ kycStatus: 'verified', kycVerifiedByLipaAt: at, kycItems: ITEMS })} />);
    expect(screen.getByRole('heading', { name: 'KYC' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'KYC' }).children).toHaveLength(6);
    expect(itemRow('Basic information')).toHaveTextContent('Lipa na BLOCKS · updated 30 Dec 2026, 12:00 EAT');
    expect(within(itemRow('Basic information')!).getByText('Complete')).toBeInTheDocument();
    expect(itemRow('Identity verification')).toHaveTextContent('Guarantor Pool · updated');
    expect(within(itemRow('Residence verification')!).getByText('Not complete')).toBeInTheDocument();
    expect(itemRow('Residence verification')).toHaveTextContent('Lipa na BLOCKS · updated');
    expect(itemRow('Residence verification')).not.toHaveTextContent('Needed for verified status');
    expect(itemRow('Next of kin verification')).toHaveTextContent('Nothing received yetNot complete');
    expect(screen.getAllByText('Needed for verified status')).toHaveLength(3);
    expect(screen.queryByText(/points|stage|not checked/i)).toBeNull();
  });

  it('shows an admin’s verification as theirs', () => {
    show(<OverviewTab member={member({ kycStatus: 'verified', kycItems: ITEMS })} />);
    expect(field('KYC')).toHaveTextContent('Verified by an admin');
  });

  for (const small of [false, true])
    it(`lists the seven Identity parts with share and score${small ? ' on a small screen' : ''}`, async () => {
      compact = small;
      show(<TrustTab member={member({ kycItems: ITEMS })} />);
      fireEvent.click(await screen.findByRole('button', { name: /^Identity/ }));
      const rows = screen.getAllByRole('row').filter((r) => /% of Identity/.test(r.textContent ?? ''));
      expect(rows).toHaveLength(7);
      expect(rows[0]).toHaveTextContent('Basic information10% of Identity');
      expect(rows[0]).toHaveTextContent('Complete');
      expect(rows[1]).toHaveTextContent('Identity verification25% of Identity');
      expect(rows[1]).toHaveTextContent('100');
      expect(rows[3]).toHaveTextContent('Not complete');
      expect(rows[6]).toHaveTextContent('Account age10% of Identity');
      expect(rows[6]).toHaveTextContent('1,825');
    });

  it('keeps the earlier labels for a score from before the KYC items', async () => {
    getTrustScore.mockResolvedValue({ trustScore: 42, metrics: [metric('kyc_verified', 30, 100), metric('phone_verified', 15, 100), metric('proof_of_address', 25, 0, '0')] });
    show(<TrustTab member={member({ kycItems: ITEMS })} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Identity/ }));
    for (const name of ['KYC verified', 'Phone verified', 'Proof of address']) expect(screen.getByRole('row', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
  });

  const review = async (kyc: Kyc) => {
    getMember.mockResolvedValue(member({}));
    getKyc.mockResolvedValue(kyc);
    show(<MemberReview memberId="m1" tab="kyc" onTab={() => undefined} />);
    await screen.findByRole('list', { name: 'KYC' });
  };

  it('shows the KYC items in the review of a member who submitted nothing here', async () => {
    await review({ status: 'verified', kycItems: ITEMS, verifiedByLipaAt: at });
    expect(screen.getByText(/^Verified since 30 Dec 2026, 12:00 EAT/)).toBeInTheDocument();
    expect(itemRow('Contact verification')).toHaveTextContent('Complete');
    expect(screen.getByText("This member hasn't submitted KYC details.")).toBeInTheDocument();
  });

  it('shows an admin’s verification in the review', async () => {
    await review({ status: 'verified', submittedAt: at, reviewedAt: at, kycItems: ITEMS });
    expect(screen.getByText('Verified by an admin 30 Dec 2026, 12:00 EAT.')).toBeInTheDocument();
    expect(itemRow('Identity verification')).toHaveTextContent('Guarantor Pool');
  });
});
