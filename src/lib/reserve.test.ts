import { formatDateTime } from './format';
import { workedCapacity, assetEntry, assetLabel, fromUnits, leftOutAssets, navEntry, plainAmount, readFunds, readingNote, reserveShortfall, reserveSum, staleNotice, toUnits } from './reserve';

describe('decimal units', () => {
  it('reads a backend amount to 18 decimals and back, signs included', () => {
    expect(toUnits('1500')).toBe(1500n * 10n ** 18n);
    expect(fromUnits(toUnits('0.000000000000000001')!)).toBe('0.000000000000000001');
    expect(fromUnits(toUnits('-45.50')!)).toBe('-45.5');
    expect(toUnits('')).toBeNull();
    expect(toUnits('abc')).toBeNull();
  });
});

describe('the reserve shortfall', () => {
  it('is what Liquid Funds are short of the reserve, or null when they cover it', () => {
    expect(reserveShortfall('2000', '2500')).toBe('500');
    expect(reserveShortfall('4000', '2500')).toBeNull();
    expect(reserveShortfall('2500', '2500')).toBeNull();
    expect(reserveShortfall(undefined, '2500')).toBeNull();
  });
});

describe('the Pool NAV entry', () => {
  it('shows the Pool NAV, or says plainly why there is none', () => {
    expect(navEntry({ nav: '12345.678', safe: { read: true }, liquidFundsAssets: [{ asset: 'BLOCKS', status: 'counted' }] })).toEqual({ value: '12,345.68', note: 'Liquid Funds + Investments NAV − what the pool owes', unread: false });
    expect(navEntry({ nav: '12345.678', safe: { read: true }, liquidFundsAssets: [{ asset: 'BLOCKS', status: 'left_out' }] }).note).toContain("leaves out the Safe's BLOCKS");
    expect(navEntry({ nav: '12345.678', safe: { read: true } }).note).toBe('Liquid Funds + Investments NAV − what the pool owes');
    const unread = navEntry({ nav: null, safe: { read: false, error: 'RPC timeout' } });
    expect(unread.value).toBe('Not available');
    expect(unread.unread).toBe(true);
    expect(unread.note).toContain('(RPC timeout)');
    expect(navEntry({ safe: { read: false } }).note).toBe("The pool Safe's USDT couldn't be read on-chain, so the Pool NAV isn't shown.");
  });
});

describe('typed amounts', () => {
  it('takes only plain decimals', () => {
    expect(plainAmount('2000')).toBe(2000);
    expect(plainAmount(' 1500.25 ')).toBe(1500.25);
    expect(plainAmount('.5')).toBe(0.5);
    expect(plainAmount('2e3')).toBeNull();
    expect(plainAmount('1,000')).toBeNull();
    expect(plainAmount('-5')).toBeNull();
    expect(plainAmount('Infinity')).toBeNull();
    expect(plainAmount('0')).toBeNull();
    expect(plainAmount('0', { zero: true })).toBe(0);
  });
});

describe('the reserve as a sum', () => {
  it('reads claim instalments due + expected defaults + loans in arrears = reserve', () => {
    // the guide's worked example
    const rows = reserveSum({ total: '2500', claimInstalmentsDue: '1500', expectedDefaults: '1000', loanInstalmentsDue: '20000', loansInArrearsDue: '0', baseDefaultRate: '0.05', windowDays: 30 });
    expect(rows).toEqual([
      { k: 'Claim instalments due within 30 days', v: '1,500.00 USDT' },
      { k: '+ Expected defaults: 5% of 20,000.00 USDT loan instalments due', v: '1,000.00 USDT' },
      { k: '+ Loans in arrears: overdue and due in the window', v: '0.00 USDT' },
      { k: '= Liquid Reserve', v: '2,500.00 USDT' }
    ]);
  });
});

const BLOCKS = { asset: 'BLOCKS', status: 'counted', amount: '100', usdtPerUnit: '0.5', haircut: '1', usdtValue: '50', liquidValue: '50' };

describe('the Safe BLOCKS inside Liquid Funds', () => {
  it('shows the BLOCKS value after its haircut, with amount, price and haircut', () => {
    expect(assetLabel(BLOCKS)).toBe('+ Safe BLOCKS');
    expect(assetEntry(BLOCKS)).toEqual({ value: '≈ 50.00 USDT', note: '100.00 BLOCKS × 0.5 USDT × haircut 1', unavailable: false });
    expect(assetEntry({ ...BLOCKS, haircut: '0.5', liquidValue: '25' }).value).toBe('≈ 25.00 USDT');
  });

  it('shows a zero balance as 0, since it was read', () => {
    const zero = assetEntry({ ...BLOCKS, amount: '0', usdtValue: '0', liquidValue: '0' });
    expect(zero.value).toBe('≈ 0.00 USDT');
    expect(zero.unavailable).toBe(false);
  });

  it('says plainly when the asset is left out, with the reason, never 0', () => {
    const noPrice = assetEntry({ asset: 'BLOCKS', status: 'left_out', amount: '100', usdtValue: null, liquidValue: null, error: "The BLOCKS price couldn't be read" });
    expect(noPrice).toEqual({ value: 'Left out', note: "The Safe holds 100.00 BLOCKS, but it is left out of Liquid Funds: The BLOCKS price couldn't be read.", unavailable: true });
    const down = assetEntry({ asset: 'BLOCKS', status: 'left_out', amount: null, error: "The chain couldn't be read now" });
    expect(down.value).toBe('Left out');
    expect(down.note).toBe("The Safe's BLOCKS is left out of Liquid Funds: The chain couldn't be read now.");
    expect(assetEntry(undefined).value).toBe('Left out');
  });

  it('lists the assets left out', () => {
    expect(leftOutAssets([BLOCKS])).toEqual([]);
    expect(leftOutAssets([{ ...BLOCKS, status: 'left_out' }])).toEqual(['BLOCKS']);
    expect(leftOutAssets(undefined)).toEqual([]);
  });
});

describe('when the pool Safe was read', () => {
  const at = '2026-12-28T15:03:00Z';
  it('gives the time of a live reading', () => {
    expect(readingNote(at, false)).toBe(`read ${formatDateTime(at, { zone: true })}`);
    expect(staleNotice({ liquidFundsStale: false, liquidFundsReadAt: at })).toBeNull();
  });
  it('says when the figures are not current, with their time and why', () => {
    expect(readingNote(at, true)).toBe(`not current, last read ${formatDateTime(at, { zone: true })}`);
    const notice = staleNotice({ liquidFundsStale: true, liquidFundsReadAt: at, safe: { error: "The BLOCKS price couldn't be read" } });
    expect(notice).toContain("couldn't be read now (The BLOCKS price couldn't be read)");
    expect(notice).toContain(formatDateTime(at, { zone: true }));
    expect(readingNote(null, true)).toBe('not read now');
    expect(staleNotice({ liquidFundsStale: true })).toBe("The pool Safe couldn't be read now, and there's no earlier reading to show.");
    expect(readFunds({ liquidFunds: '0' })).toBeNull();
  });
});

describe('the money we can guarantee, worked out', () => {
  const read = (parts: object = {}, over: object = {}) =>
    workedCapacity({
      liquidFundsReadAt: '2026-12-30T09:00:00Z',
      utilization: { ratio: '0.5', outstandingGuarantees: '18000', liquidFunds: '10000', claimsToPay: '1000', defaultRate: '0.25', safetyFactor: '5', multiplier: '4', canGuarantee: '36000', availableCapacity: '18000', ...parts },
      ...over
    });

  it('goes down to G one step per line', () => {
    expect(read()).toEqual({ steps: ['(10,000.00 − 1,000.00) × min(1 ÷ 25%, 5)', '9,000.00 × min(4, 5)', '9,000.00 × 4', '36,000.00 USDT'], note: null });
  });

  it('marks a rounded figure, and needs no 1 ÷ DR at a rate of 0', () => {
    expect(read({ defaultRate: '0.3', multiplier: '3.333333333333333333', canGuarantee: '29999.99' })).toMatchObject({ steps: [expect.anything(), '9,000.00 × min(≈ 3.3333, 5)', '9,000.00 × ≈ 3.3333', '29,999.99 USDT'] });
    expect(read({ defaultRate: '0', multiplier: '5', canGuarantee: '45000' })).toMatchObject({ steps: ['(10,000.00 − 1,000.00) × min(1 ÷ 0%, 5)', '9,000.00 × 5', '45,000.00 USDT'] });
  });

  it('says why nothing can be guaranteed, and when the figures are missing', () => {
    expect(read({ claimsToPay: '12000', canGuarantee: '0' })).toMatchObject({ note: expect.stringContaining('Claims waiting to be paid (12,000.00 USDT) take all') });
    expect(read({ safetyFactor: '0', multiplier: '0', canGuarantee: '0' })).toMatchObject({ note: expect.stringContaining('The safety factor is 0') });
    expect(read({}, { liquidFundsReadAt: null })).toEqual({ missing: expect.stringContaining("hasn't been read") });
    expect(read({ multiplier: undefined })).toEqual({ missing: "The live figures aren't available now." });
    expect(workedCapacity({ liquidFundsReadAt: '2026-12-30T09:00:00Z' })).toHaveProperty('missing');
  });
});
