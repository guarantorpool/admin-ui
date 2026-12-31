import { kycPoints, verifiedByAdmin } from './kyc';

describe('KYC points', () => {
  it('reads points out of 100, and no points as none yet, never 0', () => {
    expect(kycPoints(60)).toBe('60 of 100');
    expect(kycPoints(0)).toBe('0 of 100');
    expect(kycPoints(null)).toBe('No points yet');
    expect(kycPoints(undefined)).toBe('No points yet');
  });

  it('tells an admin’s verification from one by Lipa’s points', () => {
    expect(verifiedByAdmin('verified', null)).toBe(true);
    expect(verifiedByAdmin('verified', undefined)).toBe(true);
    expect(verifiedByAdmin('verified', '2026-12-30T09:00:00Z')).toBe(false);
    expect(verifiedByAdmin('pending', null)).toBe(false);
  });
});
