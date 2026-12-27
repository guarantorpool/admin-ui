import type { Nav } from '@/api/investments';
import { liquidFundsAssetsNote, liquidFundsTile, POOL_NAV_PATH, poolNavTile } from './poolTiles';

const BLOCKS = { asset: 'BLOCKS', status: 'counted', amount: '100', usdtPerUnit: '0.5', haircut: '1', usdtValue: '50', liquidValue: '50' };
const LEFT_OUT = { asset: 'BLOCKS', status: 'left_out', amount: '100', error: "The BLOCKS price couldn't be read" };

const nav = (over: Partial<Nav> = {}): Nav => ({
  nav: '1550',
  liquidFunds: '1050',
  safe: { read: true, usdt: '1000' },
  liquidFundsAssets: [BLOCKS],
  ...over
}) as Nav;

// the night's Liquid Funds, BLOCKS included
const night = { total: '1050', usdt: '1000', assets: [{ asset: 'BLOCKS', amount: '100', haircut: '1', liquidValue: '50' }] };
const BASE = 'Every coin in the pool Safe at the nightly calculation';

describe('Liquid Funds and the Pool NAV on the dashboard', () => {
  describe('counted', () => {
    it('shows Liquid Funds with the BLOCKS inside them: amount, USDT value and haircut', () => {
      const t = liquidFundsTile(night, { data: nav() });
      expect(t.value).toBe('1,050.00');
      expect(t.unit).toBe('USDT');
      expect(t.note).toBe(`${BASE}, incl. 100.00 BLOCKS ≈ 50.00 USDT at haircut 1`);
      expect(t.tone).toBeUndefined();
      expect(t.note).not.toContain('not liquid');
    });

    it('shows the Pool NAV as Liquid Funds + Investments NAV − owed, opening the Pool NAV screen', () => {
      const t = poolNavTile({ data: nav() })!;
      expect(t).toMatchObject({ label: 'Pool NAV', value: '1,550.00', unit: 'USDT', to: POOL_NAV_PATH, tone: undefined });
      expect(t.note).toBe('Liquid Funds + Investments NAV − what the pool owes');
    });
  });

  describe('left out', () => {
    it('says the BLOCKS are left out now with the reason, never 0', () => {
      const data = nav({ nav: '1500', liquidFunds: '1000', liquidFundsAssets: [LEFT_OUT] as Nav['liquidFundsAssets'] });
      const lf = liquidFundsTile({ total: '1000', usdt: '1000', assets: [] }, { data });
      expect(lf.note).toBe(`${BASE}, Safe BLOCKS left out now: The BLOCKS price couldn't be read`);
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

    it('flags a failed Pool NAV read and keeps the night’s Liquid Funds', () => {
      expect(poolNavTile({ isError: true })).toMatchObject({ value: '—', tone: 'warn' });
      expect(liquidFundsTile(night, { isError: true }).note).toBe(`${BASE}, incl. 100.00 BLOCKS ≈ 50.00 USDT at haircut 1`);
    });
  });

  describe('before the change', () => {
    it('shows a night with no assets as Liquid Funds alone', () => {
      expect(liquidFundsTile({ total: '1000' }, { data: nav({ liquidFundsAssets: [] }) }).note).toBe(BASE);
    });
  });

  describe('loading and permissions', () => {
    it('shows the Pool NAV tile loading', () => {
      expect(poolNavTile({})).toEqual({ label: 'Pool NAV', value: '…', to: POOL_NAV_PATH });
      expect(liquidFundsTile(night, {}).value).toBe('1,050.00');
    });

    it('leaves the Pool NAV tile and the left-out notes out for a role that cannot open the Pool NAV', () => {
      expect(poolNavTile(null)).toBeNull();
      expect(liquidFundsAssetsNote({ total: '1000' }, null)).toEqual({ note: null, leftOut: false });
    });
  });
});

describe('a night with an asset left out', () => {
  it('lists only the assets counted in the night’s Liquid Funds', () => {
    const lf = { total: '1000', assets: [{ asset: 'BLOCKS', status: 'left_out', amount: '100', liquidValue: null }] };
    expect(liquidFundsTile(lf, null).note).toBe('Every coin in the pool Safe at the nightly calculation');
  });
});
