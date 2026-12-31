import { scoredKycItem, verifiedByAdmin, type KycItem } from './kyc';
import { kycItemName, kycItemStatus, kycSource, metricName } from './labels';

const contact: KycItem = { item: 'contact', complete: true, source: 'lipa' };

describe('KYC items', () => {
  it('tells an admin’s verification from one by the KYC items from Lipa', () => {
    expect(verifiedByAdmin('verified', null)).toBe(true);
    expect(verifiedByAdmin('verified', undefined)).toBe(true);
    expect(verifiedByAdmin('verified', '2026-12-30T09:00:00Z')).toBe(false);
    expect(verifiedByAdmin('pending', null)).toBe(false);
  });

  it('reads an item as its score counted it, when the item has changed since', () => {
    expect(scoredKycItem('contact_verified', 100, [contact])).toBe('Complete');
    expect(scoredKycItem('contact_verified', 0, [contact])).toBe('Complete, not counted yet');
    expect(scoredKycItem('contact_verified', 100, [{ ...contact, complete: false }])).toBe('Complete');
    expect(scoredKycItem('contact_verified', 0, [{ ...contact, complete: false }])).toBe('Not complete');
    expect(scoredKycItem('basic_information', 100, undefined)).toBe('Complete');
    expect(scoredKycItem('basic_information', 0, undefined)).toBe('Not complete');
    expect(scoredKycItem('account_age', 20, [contact])).toBeUndefined();
  });

  it('reads each item, whether it is complete and its source in plain words', () => {
    expect(['basic_information', 'identity', 'contact', 'residence', 'tax_and_income', 'next_of_kin'].map(kycItemName)).toEqual([
      'Basic information',
      'Identity verification',
      'Contact verification',
      'Residence verification',
      'Tax and income verification',
      'Next of kin verification'
    ]);
    expect(kycItemStatus(true)).toEqual({ text: 'Complete', tone: 'ok' });
    for (const no of [false, null, undefined]) expect(kycItemStatus(no)).toEqual({ text: 'Not complete', tone: 'neutral' });
    expect(kycSource('lipa')).toBe('Lipa na BLOCKS');
    expect(kycSource('guarantor_pool')).toBe('Guarantor Pool');
  });

  it('keeps the earlier names of the metrics the KYC items replaced', () => {
    expect(['kyc_verified', 'phone_verified', 'proof_of_address'].map(metricName)).toEqual(['KYC verified', 'Phone verified', 'Proof of address']);
  });
});
