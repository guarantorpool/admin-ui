import { contactNameNotChecked, stageOfMetric, verifiedByAdmin, type IdentityStage } from './kyc';
import { metricName, stageName, stageSource, stageStatus } from './labels';

const contact: IdentityStage = { stage: 'contact', status: 'verified', source: 'lipa' };

describe('Identity stages', () => {
  it('tells an admin’s verification from one by the stages from Lipa', () => {
    expect(verifiedByAdmin('verified', null)).toBe(true);
    expect(verifiedByAdmin('verified', undefined)).toBe(true);
    expect(verifiedByAdmin('verified', '2026-12-30T09:00:00Z')).toBe(false);
    expect(verifiedByAdmin('pending', null)).toBe(false);
  });

  it('says a verified contact’s name is not checked only when it was sent as not checked', () => {
    expect(contactNameNotChecked(contact, false)).toBe(true);
    expect(contactNameNotChecked(contact, true)).toBe(false);
    expect(contactNameNotChecked(contact, null)).toBe(false);
    expect(contactNameNotChecked({ ...contact, status: 'waiting' }, false)).toBe(false);
    expect(contactNameNotChecked({ ...contact, stage: 'identity' }, false)).toBe(false);
  });

  it('finds the stage a Trust Score metric scores', () => {
    expect(stageOfMetric('contact_verified', [contact])).toBe(contact);
    expect(stageOfMetric('identity_verified', [contact])).toBeUndefined();
    expect(stageOfMetric('account_age', [contact])).toBeUndefined();
    expect(stageOfMetric('contact_verified', undefined)).toBeUndefined();
  });

  it('reads each stage, status and source in plain words', () => {
    expect(['basic_information', 'identity', 'contact', 'residence', 'tax_and_income', 'next_of_kin'].map(stageName)).toEqual([
      'Basic information',
      'Identity verification',
      'Contact verification',
      'Residence verification',
      'Tax and income verification',
      'Next of kin verification'
    ]);
    expect(['not_given', 'given', 'waiting', 'verified', 'rejected'].map((s) => stageStatus(s))).toEqual([
      { text: 'Not given', tone: 'neutral' },
      { text: 'Given', tone: 'ok' },
      { text: 'Waiting', tone: 'warn' },
      { text: 'Verified', tone: 'ok' },
      { text: 'Rejected', tone: 'bad' }
    ]);
    expect(stageSource('lipa')).toBe('Lipa na BLOCKS');
    expect(stageSource('guarantor_pool')).toBe('Guarantor Pool');
  });

  it('keeps the earlier names of the metrics the stages replaced', () => {
    expect(['kyc_verified', 'phone_verified', 'proof_of_address'].map(metricName)).toEqual(['KYC verified', 'Phone verified', 'Proof of address']);
  });
});
