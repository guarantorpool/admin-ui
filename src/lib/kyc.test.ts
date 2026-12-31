import { kycPoints, scoredKycPoints, verifiedByAdmin } from './kyc';

describe('KYC points', () => {
  it('reads points out of 100, and no points as none yet, never 0', () => {
    expect(kycPoints(60)).toBe('60 of 100');
    expect(kycPoints(0)).toBe('0 of 100');
    expect(kycPoints(null)).toBe('No points yet');
    expect(kycPoints(undefined)).toBe('No points yet');
  });

  it('reads the points the Trust Score counted', () => {
    expect(scoredKycPoints(60, false, 60)).toBe('60 of 100 points');
    expect(scoredKycPoints(0, false, 0)).toBe('0 of 100 points');
    expect(scoredKycPoints(0, false, null)).toBe('No points yet');
    expect(scoredKycPoints(undefined, false, null)).toBe('No points yet');
    expect(scoredKycPoints(100, true, null)).toBe('100 of 100 points');
  });

  it('tells an admin’s verification from one by Lipa’s points', () => {
    expect(verifiedByAdmin('verified', null)).toBe(true);
    expect(verifiedByAdmin('verified', undefined)).toBe(true);
    expect(verifiedByAdmin('verified', '2026-12-30T09:00:00Z')).toBe(false);
    expect(verifiedByAdmin('pending', null)).toBe(false);
  });
});
