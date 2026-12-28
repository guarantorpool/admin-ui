import type { Nav } from '@/api/investments';
import { formatDateTime } from '@/lib/format';
import { liquidFundsAssetsNote, liquidFundsTile, POOL_NAV_PATH, poolNavTile, utilizationTile } from './poolTiles';

const BLOCKS = { asset: 'BLOCKS', status: 'counted', amount: '100', usdtPerUnit: '0.5', haircut: '1', usdtValue: '50', liquidValue: '50' };
const LEFT_OUT = { asset: 'BLOCKS', status: 'left_out', amount: '100', error: "The BLOCKS price couldn't be read" };

const READ_AT = '2026-12-28T15:03:00Z';
const nav = (over: Partial<Nav> = {}): Nav => ({
  nav: '1550',
  liquidFunds: '1050',
  safe: { read: true, usdt: '1000' },
  liquidFundsAssets: [BLOCKS],
  liquidFundsStale: false,
  liquidFundsReadAt: READ_AT,
  ...over
}) as Nav;

// what GET /pool/underwriting-inputs gives, from the same reading
const live = { total: '1050', usdt: '1000', stale: false, readAt: READ_AT, assets: [{ asset: 'BLOCKS', amount: '100', haircut: '1', liquidValue: '50' }] };
const READ = `read ${formatDateTime(READ_AT, { zone: true })}`;
const BASE = `Every coin in the pool Safe, ${READ}`;

describe('Liquid Funds and the Pool NAV on the dashboard', () => {
  describe('counted', () => {
    it('shows Liquid Funds with the BLOCKS inside them: amount, USDT value and haircut', () => {
      const t = liquidFundsTile(live, { data: nav() });
      expect(t.value).toBe('1,050.00');
      expect(t.unit).toBe('USDT');
      expect(t.note).toBe(`${BASE}, incl. 100.00 BLOCKS ≈ 50.00 USDT at haircut 1`);
      expect(t.tone).toBeUndefined();
      expect(t.note).not.toContain('not liquid');
    });

    it('shows the Pool NAV as Liquid Funds + Investments NAV − owed, opening the Pool NAV screen', () => {
      const t = poolNavTile({ data: nav() })!;
      expect(t).toMatchObject({ label: 'Pool NAV', value: '1,550.00', unit: 'USDT', to: POOL_NAV_PATH, tone: undefined });
      expect(t.note).toBe(`Liquid Funds + Investments NAV − what the pool owes, ${READ}`);
    });
  });

  describe('left out', () => {
    it('says the BLOCKS are left out with the reason, never 0', () => {
      const data = nav({ nav: '1500', liquidFunds: '1000', liquidFundsAssets: [LEFT_OUT] as Nav['liquidFundsAssets'] });
      const lf = liquidFundsTile({ total: '1000', usdt: '1000', assets: [] }, { data });
      expect(lf.note).toBe(`${BASE}, Safe BLOCKS left out: The BLOCKS price couldn't be read`);
      expect(lf.tone).toBe('warn');
      const t = poolNavTile({ data })!;
      expect(t.value).toBe('1,500.00');
      expect(t.note).toContain("leaves out the Safe's BLOCKS");
      expect(t.tone).toBe('warn');
      expect(`${t.value} ${t.note} ${lf.note}`).not.toMatch(/\b0(\.00)? USDT/);
    });

    it('shows Not available when the Pool NAV could not be built', () => {
      const t = poolNavTile({ data: nav({ nav: null as unknown as string, safe: { read: false, error: 'rpc down' } }) })!;
      expect(t.value).toBe('Not available');
      expect(t.unit).toBeUndefined();
      expect(t.tone).toBe('warn');
    });

    it('flags a failed Pool NAV read and keeps Liquid Funds', () => {
      expect(poolNavTile({ isError: true })).toMatchObject({ value: '—', tone: 'warn' });
      expect(liquidFundsTile(live, { isError: true }).note).toBe(`${BASE}, incl. 100.00 BLOCKS ≈ 50.00 USDT at haircut 1`);
    });
  });

  describe('not current', () => {
    const stale = { liquidFundsStale: true, safe: { read: false, usdt: '1000', error: "The chain couldn't be read now" } } as Partial<Nav>;
    it('keeps the last good figures with their time and says they are not current', () => {
      const lf = liquidFundsTile(live, { data: nav(stale) });
      const t = poolNavTile({ data: nav(stale) })!;
      const at = formatDateTime(READ_AT, { zone: true });
      expect(lf).toMatchObject({ value: '1,050.00', tone: 'warn' });
      expect(lf.note).toContain(`not current, last read ${at}`);
      expect(t).toMatchObject({ value: '1,550.00', tone: 'warn' });
      expect(t.note).toContain(`not current, last read ${at}`);
    });
  });

  it('never shows a Safe that was never read as an empty one', () => {
    const data = nav({ nav: undefined, liquidFunds: '0', liquidFundsStale: true, liquidFundsReadAt: undefined, liquidFundsAssets: [] });
    expect(liquidFundsTile(undefined, { data })).toMatchObject({ value: '—', tone: 'warn' });
  });

  it('takes Liquid Funds from the same answer as the Pool NAV, so the two always agree', () => {
    expect(liquidFundsTile({ total: '804.03', assets: [] }, { data: nav({ liquidFunds: '799.68' }) }).value).toBe('799.68');
  });

  describe('loading and permissions', () => {
    it('shows the Pool NAV tile loading', () => {
      expect(poolNavTile({})).toEqual({ label: 'Pool NAV', value: '…', to: POOL_NAV_PATH });
      expect(liquidFundsTile(live, {}).value).toBe('1,050.00');
    });

    it('leaves the Pool NAV tile and the left-out notes out for a role that cannot open the Pool NAV', () => {
      expect(poolNavTile(null)).toBeNull();
      expect(liquidFundsAssetsNote({ total: '1000' }, null)).toEqual({ note: null, leftOut: false });
    });
  });
});

describe('an asset left out', () => {
  it('lists only the assets counted in Liquid Funds', () => {
    const lf = { total: '1000', readAt: READ_AT, assets: [{ asset: 'BLOCKS', status: 'left_out', amount: '100', liquidValue: null }] };
    expect(liquidFundsTile(lf, null).note).toBe(BASE);
  });
});

describe('pool utilization on the dashboard', () => {
  const use = (ratio: string | null, availableCapacity: string | null, over: Partial<Nav> = {}, limit = '1') =>
    utilizationTile({ data: nav({ utilization: { ratio, outstandingGuarantees: '775', limit, availableCapacity }, ...over } as unknown as Partial<Nav>) });

  it('shows outstanding ÷ Pool NAV beside the limit while under it', () => {
    const t = use('0.5', '775');
    expect(t).toMatchObject({ value: '50%', unit: 'limit 100%', to: '/pool/health', tone: undefined });
    expect(t?.note).toBe(`775.00 USDT outstanding against 1,550.00 USDT Pool NAV, ${READ}`);
  });

  it('is marked at the limit and over it, with large percentages grouped', () => {
    expect(use('1', '0')).toMatchObject({ value: '100%', tone: 'bad' });
    expect(use('1', '0')?.note).toMatch(/^At the limit: new quotes are refused\. /);
    expect(use('98.093214', '0')).toMatchObject({ value: '9,809.32%', tone: 'bad' });
    expect(use('98.093214', '0')?.note).toMatch(/^Over the limit: new quotes are refused\. /);
    // over 100% but under a raised limit
    expect(use('2.4', '930', {}, '3')).toMatchObject({ value: '240%', unit: 'limit 300%', tone: undefined });
  });

  it('says so when the Pool NAV is unknown, or 0 or less, never 0%', () => {
    const none = use(null, null, { nav: undefined, safe: { read: false } });
    expect(none).toMatchObject({ value: 'Not available', tone: 'warn' });
    expect(none?.note).toContain("Pool NAV isn't known");
    const negative = use(null, '0', { nav: '-20' });
    expect(negative).toMatchObject({ value: 'Not available', tone: 'bad' });
    expect(negative?.note).toMatch(/new quotes are refused/);
    expect(negative?.note).toContain('The Pool NAV is -20.00 USDT');
  });

  it('names an asset the Pool NAV leaves out, and does not blame the Pool NAV when there is no utilization', () => {
    const out = use('0.96875', '25', { liquidFundsAssets: [LEFT_OUT] } as Partial<Nav>);
    expect(out?.tone).toBe('warn');
    expect(out?.note).toContain("leaves out the Safe's BLOCKS");
    expect(utilizationTile({ data: nav() })).toMatchObject({ value: 'Not available', tone: 'warn' });
    expect(utilizationTile({ data: nav() })?.note).toContain("Utilization couldn't be loaded");
  });

  it('marks figures that are not current, and follows the role and the request', () => {
    expect(use('0.5', '775', { liquidFundsStale: true })?.note).toContain('not current, last read');
    expect(use('0.5', '775', { liquidFundsStale: true })?.tone).toBe('warn');
    expect(utilizationTile(null)).toBeNull();
    expect(utilizationTile({})?.value).toBe('…');
    expect(utilizationTile({ isError: true })?.value).toBe('—');
  });
});
