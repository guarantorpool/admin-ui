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
const stageRow = (name: string) => within(screen.getByRole('list', { name: 'Identity stages' })).getByText(name).closest('li');

const STAGES: NonNullable<Account['member']>['identityStages'] = [
  { stage: 'basic_information', status: 'given', source: 'lipa', updatedAt: at, requiredForVerified: true },
  { stage: 'identity', status: 'verified', source: 'guarantor_pool', updatedAt: at, requiredForVerified: true },
  { stage: 'contact', status: 'verified', source: 'lipa', updatedAt: at, requiredForVerified: true },
  { stage: 'residence', status: 'waiting', source: 'lipa', updatedAt: at, requiredForVerified: false },
  { stage: 'tax_and_income', status: 'rejected', source: 'lipa', updatedAt: at, requiredForVerified: false },
  { stage: 'next_of_kin', status: 'not_given', requiredForVerified: false }
];

const metric = (name: string, weight: number, score: number, value = '1') => ({ metric: name, pillar: 'identity', weight, value, score, scoreContribution: (weight * score * 0.15) / 100 });

describe("a member's Identity stages", () => {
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

  it('lists each stage with its status, source and last update', () => {
    show(<OverviewTab member={member({ kycStatus: 'verified', kycVerifiedByLipaAt: at, identityStages: STAGES, contactNameChecked: false })} />);
    expect(screen.getByRole('list', { name: 'Identity stages' }).children).toHaveLength(6);
    expect(stageRow('Basic information')).toHaveTextContent('Lipa na BLOCKS · updated 30 Dec 2026, 12:00 EAT');
    expect(stageRow('Basic information')).toHaveTextContent('Given');
    expect(stageRow('Identity verification')).toHaveTextContent('Guarantor Pool · updated');
    expect(stageRow('Contact verification')).toHaveTextContent('Name not checked');
    expect(stageRow('Residence verification')).toHaveTextContent('Waiting');
    expect(stageRow('Residence verification')).not.toHaveTextContent('Needed for verified status');
    expect(stageRow('Tax and income verification')).toHaveTextContent('Rejected');
    expect(stageRow('Next of kin verification')).toHaveTextContent('Nothing received yetNot given');
    expect(screen.getAllByText('Needed for verified status')).toHaveLength(3);
    expect(screen.queryByText(/points/)).toBeNull();
  });

  it('says nothing about the name when it was checked, and shows an admin’s verification as theirs', () => {
    show(<OverviewTab member={member({ kycStatus: 'verified', identityStages: STAGES, contactNameChecked: true })} />);
    expect(screen.queryByText('Name not checked')).toBeNull();
    expect(field('KYC')).toHaveTextContent('Verified by an admin');
  });

  for (const small of [false, true])
    it(`lists the seven Identity parts with share and score${small ? ' on a small screen' : ''}`, async () => {
      compact = small;
      show(<TrustTab member={member({ identityStages: STAGES })} />);
      fireEvent.click(await screen.findByRole('button', { name: /^Identity/ }));
      const rows = screen.getAllByRole('row').filter((r) => /% of Identity/.test(r.textContent ?? ''));
      expect(rows).toHaveLength(7);
      expect(rows[0]).toHaveTextContent('Basic information10% of Identity');
      expect(rows[0]).toHaveTextContent('Given');
      expect(rows[1]).toHaveTextContent('Identity verification25% of Identity');
      expect(rows[1]).toHaveTextContent('100');
      expect(rows[3]).toHaveTextContent('Waiting');
      expect(rows[6]).toHaveTextContent('Account age10% of Identity');
      expect(rows[6]).toHaveTextContent('1,825');
    });

  it('keeps the earlier labels for a score from before the stages', async () => {
    getTrustScore.mockResolvedValue({ trustScore: 42, metrics: [metric('kyc_verified', 30, 100), metric('phone_verified', 15, 100), metric('proof_of_address', 25, 0, '0')] });
    show(<TrustTab member={member({ identityStages: STAGES })} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Identity/ }));
    for (const name of ['KYC verified', 'Phone verified', 'Proof of address']) expect(screen.getByRole('row', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
  });

  const review = async (kyc: Kyc) => {
    getMember.mockResolvedValue(member({}));
    getKyc.mockResolvedValue(kyc);
    show(<MemberReview memberId="m1" tab="kyc" onTab={() => undefined} />);
    await screen.findByRole('list', { name: 'Identity stages' });
  };

  it('shows the stages in the review of a member who submitted nothing here', async () => {
    await review({ status: 'verified', identityStages: STAGES, contactNameChecked: false, verifiedByLipaAt: at });
    expect(screen.getByText(/^Verified since 30 Dec 2026, 12:00 EAT/)).toBeInTheDocument();
    expect(stageRow('Contact verification')).toHaveTextContent('Name not checked');
    expect(screen.getByText("This member hasn't submitted KYC details.")).toBeInTheDocument();
  });

  it('shows an admin’s verification in the review', async () => {
    await review({ status: 'verified', submittedAt: at, reviewedAt: at, identityStages: STAGES });
    expect(screen.getByText('Verified by an admin 30 Dec 2026, 12:00 EAT.')).toBeInTheDocument();
    expect(stageRow('Identity verification')).toHaveTextContent('Guarantor Pool');
  });
});
