import { fireEvent, render, screen } from '@testing-library/react';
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

describe("a member's KYC points", () => {
  beforeEach(() => getTrustScore.mockResolvedValue({ trustScore: 42, metrics: [{ metric: 'kyc_verified', pillar: 'identity', value: 60, score: 60, scoreContribution: 2.7 }] }));

  it('shows the points and when Lipa last sent them', () => {
    show(<OverviewTab member={member({ kycStatus: 'not_submitted', kycPoints: 60, kycPointsAt: at })} />);
    expect(field('KYC points from Lipa')).toHaveTextContent('60 of 100Last sent 30 Dec 2026, 12:00 EAT');
    expect(screen.queryByText('Verified by an admin')).toBeNull();
  });

  it('shows no points yet, and an admin’s verification as theirs', () => {
    show(<OverviewTab member={member({ kycStatus: 'verified' })} />);
    expect(field('KYC points from Lipa')).toHaveTextContent(/^No points yet$/);
    expect(field('KYC')).toHaveTextContent('Verified by an admin');
  });

  it('shows the Trust Score metric with its points', async () => {
    show(<TrustTab member={member({ kycStatus: 'not_submitted', kycPoints: 60, kycPointsAt: at })} />);
    fireEvent.click(await screen.findByRole('button', { name: /^Identity/ }));
    expect(screen.getByRole('row', { name: /^KYC points/ })).toHaveTextContent('60 of 100 points');
  });

  const review = async (kyc: Kyc) => {
    getMember.mockResolvedValue(member({}));
    getKyc.mockResolvedValue(kyc);
    show(<MemberReview memberId="m1" tab="kyc" onTab={() => undefined} />);
    await screen.findByText('KYC points from Lipa');
  };

  it('shows Lipa’s points in the review of a member who submitted nothing here', async () => {
    await review({ status: 'verified', kycPoints: 100, kycPointsAt: at, verifiedByLipaAt: at });
    expect(screen.getByText('Verified by the points from Lipa since 30 Dec 2026, 12:00 EAT.')).toBeInTheDocument();
    expect(field('KYC points from Lipa')).toHaveTextContent('100 of 100');
    expect(screen.getByText("This member hasn't submitted KYC details.")).toBeInTheDocument();
  });

  it('shows an admin’s verification in the review, beside lower points from Lipa', async () => {
    await review({ status: 'verified', submittedAt: at, reviewedAt: at, kycPoints: 40, kycPointsAt: at });
    expect(screen.getByText('Verified by an admin 30 Dec 2026, 12:00 EAT.')).toBeInTheDocument();
    expect(field('KYC points from Lipa')).toHaveTextContent('40 of 100');
  });
});
