import type { Nav } from '@/api/investments';
import { formatAmount, formatNumber, formatUsdt } from '@/lib/format';
import { navEntry } from '@/lib/reserve';

/** A dashboard figure: what it is, its value, and the screen it opens. */
export interface Metric {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  to: string;
  tone?: 'bad' | 'warn';
}

export const loading = (label: string, to: string): Metric => ({ label, value: '…', to });

/** The Pool NAV screen, which the Pool NAV tile opens. */
export const POOL_NAV_PATH = '/pool/investments';

/** GET /pool/nav as the tiles read it: not allowed (null), loading, failed, or its data. */
export type NavRead = { data?: Nav; isError?: boolean } | null;

/**
 * The note under Liquid Funds about the pool Safe's BLOCKS (#67): held beside Liquid Funds but never counted in them,
 * "100.00 BLOCKS ≈ 50.00 USDT, not liquid". When the BLOCKS or their price can't be read it says so, never a 0.
 */
export function safeBlocksNote(nav: NavRead): string | null {
  if (!nav || nav.isError || !nav.data) return null;
  const b = nav.data.safeBlocks;
  if (!b || b.status === 'unavailable' || b.blocks === null || b.blocks === undefined || b.blocks === '') {
    return 'Safe BLOCKS unavailable now (excluded from NAV)';
  }
  const blocks = formatAmount(b.blocks, 'BLOCKS');
  if (b.status !== 'available' || !b.usdtValue || b.countedInNav === false) return `Plus ${blocks} in the Safe ≈ USDT value unavailable (excluded from NAV), not liquid`;
  return `Plus ${blocks} in the Safe ≈ ${formatUsdt(b.usdtValue)}, not liquid`;
}

/** Liquid Funds stay the Safe's USDT; the Safe's BLOCKS are a note beside them once the Pool NAV is read. */
export function liquidFundsTile(liquidFunds: string | number | null | undefined, nav: NavRead): Metric {
  const blocks = safeBlocksNote(nav);
  const usdt = "The pool Safe's USDT at the nightly calculation";
  return { label: 'Liquid Funds', value: formatNumber(liquidFunds, 2), unit: 'USDT', note: blocks ? `${usdt}. ${blocks}` : usdt, to: '/pool/health' };
}

/** The Pool NAV including the Safe's BLOCKS, or why there's none; null when the role can't read it. */
export function poolNavTile(nav: NavRead): Metric | null {
  if (!nav) return null;
  if (nav.isError) return { label: 'Pool NAV', value: '—', note: "The Pool NAV couldn't be loaded", to: POOL_NAV_PATH, tone: 'warn' };
  if (!nav.data) return loading('Pool NAV', POOL_NAV_PATH);
  const e = navEntry(nav.data);
  if (e.unread) return { label: 'Pool NAV', value: e.value, note: e.note, to: POOL_NAV_PATH, tone: 'warn' };
  return { label: 'Pool NAV', value: e.value, unit: 'USDT', note: e.note, to: POOL_NAV_PATH, tone: nav.data.safeBlocks?.countedInNav === false ? 'warn' : undefined };
}
