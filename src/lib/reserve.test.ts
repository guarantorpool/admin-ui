import { fromUnits, navEntry, plainAmount, reserveShortfall, reserveSum, toUnits } from './reserve';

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
    expect(navEntry({ nav: '12345.678', safe: { read: true } })).toEqual({ value: '12,345.68', note: 'Safe USDT + Investments NAV − what the pool owes', unread: false });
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
