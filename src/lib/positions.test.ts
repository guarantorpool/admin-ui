import { breachWarning, endName, fromUnits, lastValued, liquidityLabel, moveRoute, navEntry, positionKind, reserveShortfall, toUnits } from './positions';

describe('decimal units', () => {
  it('reads a backend amount to 18 decimals and back, signs included', () => {
    expect(toUnits('1500')).toBe(1500n * 10n ** 18n);
    expect(fromUnits(toUnits('0.000000000000000001')!)).toBe('0.000000000000000001');
    expect(fromUnits(toUnits('-45.50')!)).toBe('-45.5');
    expect(toUnits('')).toBeNull();
    expect(toUnits('abc')).toBeNull();
  });
});

describe('liquidity labels', () => {
  it('says how quickly the money can come back', () => {
    expect(liquidityLabel({ liquidity: 'instant' })).toBe('Instant');
    expect(liquidityLabel({ liquidity: 'notice', noticeDays: 30 })).toBe('Notice 30d');
    expect(liquidityLabel({ liquidity: 'maturity', maturesOn: '2027-03-01' })).toBe('Matures 1 Mar 2027');
    expect(liquidityLabel({})).toBe('Not set');
    expect(positionKind('defi')).toBe('DeFi');
  });
});

describe('the reserve breach warning', () => {
  it('warns of a move from the Safe above the surplus, by how much', () => {
    // the guide's worked example: a surplus of 1,500, a move of 2,000
    expect(breachWarning('safe', 'p1', '2000', '1500')).toBe('500.00 USDT above the investable surplus (1,500.00 USDT). It will be flagged as a reserve breach.');
  });

  it('is quiet for a move that fits, one not from the Safe, or no amount yet', () => {
    expect(breachWarning('safe', 'p1', '1000', '1500')).toBeNull();
    expect(breachWarning('safe', 'p1', '1500', '1500')).toBeNull();
    expect(breachWarning('p1', 'safe', '9000', '1500')).toBeNull();
    expect(breachWarning('p1', 'p2', '9000', '0')).toBeNull();
    expect(breachWarning('safe', 'p1', '', '1500')).toBeNull();
    expect(breachWarning('safe', 'p1', '10', undefined)).toBeNull();
  });

  it('counts every decimal, so a cent over is flagged', () => {
    expect(breachWarning('safe', 'p1', '1500.01', '1500')).toMatch(/^0\.01 USDT above/);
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

describe('the NAV entry', () => {
  it('shows the NAV, or says plainly why there is none', () => {
    expect(navEntry({ nav: '12345.678', safe: { read: true } })).toEqual({ value: '12,345.68', note: 'Safe + open positions − what the pool owes', unread: false });
    const unread = navEntry({ nav: null, safe: { read: false, error: 'RPC timeout' } });
    expect(unread.value).toBe('Not available');
    expect(unread.unread).toBe(true);
    expect(unread.note).toContain('(RPC timeout)');
    expect(navEntry({ safe: { read: false } }).note).toBe("The pool Safe's USDT couldn't be read on-chain, so the NAV isn't shown rather than understated.");
  });
});

describe('movements and values', () => {
  it('names the ends of a movement', () => {
    expect(endName({ type: 'safe' })).toBe('Safe');
    expect(moveRoute({ type: 'safe' }, { type: 'position', name: 'KCB fixed deposit' })).toBe('Safe → KCB fixed deposit');
  });

  it('says when a position was last valued, and marks it stale', () => {
    expect(lastValued({ lastValueDate: '2027-01-01', daysSinceValue: 40, stale: true })).toEqual({ text: '1 Jan 2027, 40 days ago', stale: true });
    expect(lastValued({ daysSinceValue: 1 }).text).toBe('Never (1 day since the first move in)');
  });
});
