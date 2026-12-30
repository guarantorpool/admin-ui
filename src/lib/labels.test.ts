import { AVAILABLE_CAPACITY, LIQUIDITY_RATIO_HELP, NO_POOL_NAV, POOL_SIZE, noPoolNav, PRICED_POOL_NOTE, alertDetail, alertLevel, alertStatus, alertType, approvalKind, claimStillOwed, connectionType, instalmentStatus, loanStatus, repaymentFrequency, factType, factVia, IMPORTABLE_FACT_TYPES, guaranteeStatus, isLiveGuarantee, kycStatus, lipaStatus, memberStatus, metricName, paymentMethod, paymentStatus, percent, proofOfAddress, quoteStatus, refundStatus, refundWhy, sentence } from './labels';
import { fullName } from './names';

describe('status labels', () => {
  it('reads each code with the wireframe colour', () => {
    expect(memberStatus('disabled')).toEqual({ text: 'Disabled', tone: 'bad' });
    expect(memberStatus('active')).toEqual({ text: 'Active', tone: 'ok' });
    expect(kycStatus('not_submitted')).toEqual({ text: 'Not submitted', tone: 'neutral' });
    expect(kycStatus('pending').tone).toBe('warn');
    expect(proofOfAddress('partial').text).toBe('Map pin only');
    expect(guaranteeStatus('pending_payment').text).toBe('Quote');
    expect(guaranteeStatus('used')).toEqual({ text: 'Used', tone: 'plan' });
    expect(['active', 'used'].every(isLiveGuarantee)).toBe(true);
    expect(['pending_payment', 'in_claim', 'closed', 'expired', undefined].some(isLiveGuarantee)).toBe(false);
    expect(quoteStatus('quoted')).toEqual({ text: 'Open', tone: 'warn' });
    expect(paymentStatus('confirmed')).toEqual({ text: 'Paid', tone: 'ok' });
    expect(lipaStatus('FAILED').tone).toBe('bad');
    expect(paymentMethod('lipa')).toBe('Lipa API');
    expect(refundStatus('entered')).toEqual({ text: 'Entered', tone: 'warn' });
    expect(refundStatus('paid').tone).toBe('ok');
    expect(alertLevel('CRITICAL')).toEqual({ text: 'Critical', tone: 'bad' });
    expect(alertStatus('ACKNOWLEDGED')).toEqual({ text: 'Acknowledged', tone: 'warn' });
  });

  it('reads activity records, and imports only what is not read on-chain', () => {
    expect(factType('LOAN_DISBURSED')).toBe('Loan paid out');
    expect(factType('SOMETHING_NEW')).toBe('Something new');
    expect(factVia('CSV')).toBe('CSV import');
    expect(IMPORTABLE_FACT_TYPES).toEqual(['DEPOSIT', 'WITHDRAWAL', 'LOAN_DISBURSED', 'LOAN_REPAYMENT', 'BLOCKS_STAKED', 'BLOCKS_UNSTAKED']);
  });

  it("names an alert's trigger and figures, ones it doesn't know too", () => {
    expect(alertType('LIPA_PAYMENT_REFUSED')).toBe('Lipa payment refused');
    expect(alertType('NEW_KIND')).toBe('New kind');
    expect(alertDetail('quoteId')).toBe('Quote');
    expect(alertDetail('poolShortfallUsdt')).toBe('Pool shortfall usdt');
  });

  it('names the liquid reserve and instalment claims (#203, #208)', () => {
    expect(alertType('RESERVE_SHORTFALL')).toBe('Liquid Funds below the reserve');
    expect(alertDetail('investableSurplus')).toBe('Investable surplus, USDT');
    expect(approvalKind('investments_nav')).toBe('Investments NAV');
    expect(repaymentFrequency(undefined)).toBe('Monthly');
    expect(repaymentFrequency('bullet')).toBe('In one payment at the end (bullet)');
    expect(instalmentStatus('unpaid')).toEqual({ text: 'Unpaid', tone: 'warn' });
    expect(loanStatus({ status: 'defaulted', claimPaid: '250', claimOutstanding: '250', defaultVerifiedAt: 'x' }).text).toBe('Claim being paid in instalments');
    expect(loanStatus({ status: 'defaulted', claimPaid: '500', claimOutstanding: '0', defaultVerifiedAt: 'x' }).text).toBe('Claim paid, recovering');
    // "0" is a string the API sends for a claim paid in full: nothing is still owed
    expect(claimStillOwed({ claimOutstanding: '0' })).toBe(false);
    expect(claimStillOwed({ claimOutstanding: '0.000000000000000000' })).toBe(false);
    expect(claimStillOwed({ claimOutstanding: '250' })).toBe(true);
    expect(claimStillOwed({})).toBe(false);
  });

  it('shows a code it does not know yet readably, and a missing one as a dash', () => {
    expect(memberStatus('on_hold')).toEqual({ text: 'On hold', tone: 'neutral' });
    expect(kycStatus(undefined).text).toBe('—');
    expect(connectionType('mutual_trust')).toBe('Mutual trust');
    expect(metricName('lp_held')).toBe('LP tokens held');
    expect(sentence('in-review')).toBe('In review');
    expect(refundWhy('window_lapsed')).toBe('The USDT arrived after the quote ended.');
    expect(refundWhy('new_kind')).toBe('New kind');
  });
});

describe('percent', () => {
  it('shows a fraction as a percentage, without float noise', () => {
    expect(percent(0.15)).toBe('15%');
    expect(percent('0.7')).toBe('70%');
    expect(percent(0.285)).toBe('28.5%');
    expect(percent(1)).toBe('100%');
    expect(percent('98.093214')).toBe('9,809.32%');
    expect(percent(null)).toBe('—');
    expect(percent('x')).toBe('—');
  });
});

describe('fullName', () => {
  it('joins the parts there are', () => {
    expect(fullName({ firstName: 'Amina', middleName: null, lastName: 'Wanjiru' })).toBe('Amina Wanjiru');
    expect(fullName({ firstName: 'Amina', middleName: 'N', lastName: 'Wanjiru' })).toBe('Amina N Wanjiru');
    expect(fullName(undefined)).toBe('');
  });
});

describe('pool size labels', () => {
  it('names Pool Size and available capacity after the Pool NAV, and the liquidity ratio against it', () => {
    expect(POOL_SIZE).toBe('Pool size (Pool NAV)');
    expect(AVAILABLE_CAPACITY).toBe('Available capacity (money we can guarantee − outstanding)');
    expect(LIQUIDITY_RATIO_HELP).toBe('Liquidity ratio = Liquid Funds ÷ Pool NAV');
  });

  it('says when there is no Pool NAV, rather than not enough data', () => {
    expect(noPoolNav({ poolSize: '0', liquidityRatio: { fallback: true } })).toBe(true);
    expect(noPoolNav({ poolSize: '0.000000000000000000', liquidityRatio: { fallback: true } })).toBe(true);
    expect(noPoolNav({ poolSize: '1200.5', liquidityRatio: { fallback: true } })).toBe(false);
    expect(noPoolNav({ poolSize: '0', liquidityRatio: { fallback: false } })).toBe(false);
    expect(NO_POOL_NAV).toContain('Pool NAV');
  });

  it('keeps older quotes as priced, without calling them wrong', () => {
    expect(PRICED_POOL_NOTE).toContain('as this was priced');
    expect(PRICED_POOL_NOTE).toContain('Total Backing they used');
    expect(PRICED_POOL_NOTE).not.toMatch(/wrong|incorrect|outdated/i);
  });
});
