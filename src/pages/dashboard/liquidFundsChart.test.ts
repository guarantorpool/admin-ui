import { liquidFundsChart } from './liquidFundsChart';
import { segments } from './charts';

const before = { day: '2026-12-25', liquidFunds: '1000', usdt: '1000', assets: [], poolNav: undefined, calculatedAt: '2026-12-25T00:05:00Z' };
const after = { day: '2026-12-26', liquidFunds: '1050', usdt: '1000', assets: [{ asset: 'BLOCKS', liquidValue: '50' }], poolNav: '1550', calculatedAt: '2026-12-26T00:05:00Z' };

describe('the Liquid Funds and Pool NAV graph', () => {
  it('draws two lines, Liquid Funds and Pool NAV', () => {
    const c = liquidFundsChart([before, after]);
    expect(c.series.map((s) => s.label)).toEqual(['Liquid Funds', 'Pool NAV']);
    expect(c.values).toEqual([[1000, null], [1050, 1550]]);
  });

  it('starts the Pool NAV where it was first stored, leaving earlier nights as Liquid Funds only', () => {
    const c = liquidFundsChart([before, after]);
    expect(segments(c.values.map((v) => v[1]!))).toEqual([[1]]);
    expect(segments(c.values.map((v) => v[0]!))).toEqual([[0, 1]]);
    expect(c.rows[0]!.at(-1)).toBe('—');
  });

  it('lists Liquid Funds per asset in the table', () => {
    const c = liquidFundsChart([before, after], (d) => `day ${d}`);
    expect(c.head).toEqual(['Day', 'Liquid Funds', 'Safe USDT', 'Safe BLOCKS', 'Pool NAV']);
    expect(c.rows[1]).toEqual(['day 2026-12-26', '1,050.00 USDT', '1,000.00 USDT', '50.00 USDT', '1,550.00 USDT']);
    expect(c.rows[0]).toEqual(['day 2026-12-25', '1,000.00 USDT', '1,000.00 USDT', '—', '—']);
  });

  it('breaks a line into runs around missing values', () => {
    expect(segments([1, null, 2, 3, null])).toEqual([[0], [2, 3]]);
    expect(segments([null, null])).toEqual([]);
  });
});
