import type { Nav } from '@/api/investments';
import { liquidFundsTile, POOL_NAV_PATH, poolNavTile, safeBlocksNote } from './poolTiles';

const nav = (over: Partial<Nav> = {}): Nav => ({
  nav: '1550',
  liquidFunds: '1000',
  safe: { read: true, usdt: '1000' },
  safeBlocks: { status: 'available', blocks: '100', usdtValue: '50', usdtPerBlocks: '0.5', countedInNav: true },
  ...over
}) as Nav;

describe('the Safe BLOCKS on the dashboard', () => {
  describe('available', () => {
    it('notes the BLOCKS ≈ USDT under Liquid Funds, as not liquid, keeping Liquid Funds in USDT', () => {
      const t = liquidFundsTile('1000', { data: nav() });
      expect(t.value).toBe('1,000.00');
      expect(t.unit).toBe('USDT');
      expect(t.note).toContain('100.00 BLOCKS in the Safe ≈ 50.00 USDT, not liquid');
    });

    it('shows the Pool NAV including the BLOCKS, opening the Pool NAV screen', () => {
      const t = poolNavTile({ data: nav() })!;
      expect(t).toMatchObject({ label: 'Pool NAV', value: '1,550.00', unit: 'USDT', to: POOL_NAV_PATH, tone: undefined });
      expect(t.note).toContain('Safe BLOCKS');
    });
  });

  describe('unavailable', () => {
    it('says the BLOCKS value is unavailable and excluded from NAV, never 0', () => {
      const data = nav({ nav: '1500', safeBlocks: { status: 'value_unavailable', blocks: '100', usdtValue: null, countedInNav: false } as unknown as Nav['safeBlocks'] });
      expect(liquidFundsTile('1000', { data }).note).toContain('100.00 BLOCKS in the Safe ≈ USDT value unavailable (excluded from NAV), not liquid');
      const t = poolNavTile({ data })!;
      expect(t.value).toBe('1,500.00');
      expect(t.note).toContain('excludes');
      expect(t.tone).toBe('warn');
      expect(`${t.value} ${t.note}`).not.toMatch(/\b0(\.00)? USDT/);
    });

    it('says so when the BLOCKS balance itself could not be read', () => {
      const data = nav({ safeBlocks: { status: 'unavailable', blocks: null, countedInNav: false } as unknown as Nav['safeBlocks'] });
      expect(safeBlocksNote({ data })).toBe('Safe BLOCKS unavailable now (excluded from NAV)');
    });

    it('shows Not available when the Pool NAV could not be built', () => {
      const t = poolNavTile({ data: nav({ nav: null as unknown as string, safe: { read: false, error: 'rpc down' } }) })!;
      expect(t.value).toBe('Not available');
      expect(t.unit).toBeUndefined();
      expect(t.tone).toBe('warn');
    });

    it('flags a failed Pool NAV read', () => {
      expect(poolNavTile({ isError: true })).toMatchObject({ value: '—', tone: 'warn' });
      expect(liquidFundsTile('1000', { isError: true }).note).toBe("The pool Safe's USDT at the nightly calculation");
    });
  });

  describe('loading', () => {
    it('shows the Pool NAV tile loading and Liquid Funds without the BLOCKS note yet', () => {
      expect(poolNavTile({})).toEqual({ label: 'Pool NAV', value: '…', to: POOL_NAV_PATH });
      expect(liquidFundsTile('1000', {}).note).toBe("The pool Safe's USDT at the nightly calculation");
    });
  });

  describe('permissions', () => {
    it('leaves the Pool NAV tile and the BLOCKS note out for a role that cannot open the Pool NAV', () => {
      expect(poolNavTile(null)).toBeNull();
      expect(safeBlocksNote(null)).toBeNull();
    });
  });
});
