import type { Nav } from '@/api/investments';
import { formatNumber, formatUsdt } from '@/lib/format';
import { leftOutAssets, navEntry } from '@/lib/reserve';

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

/** Liquid Funds as the nightly calculation stored them: the total, the Safe's USDT and each other asset counted. */
export interface NightlyLiquidFunds {
  total?: string;
  usdt?: string;
  assets?: { asset?: string; status?: string; amount?: string | null; haircut?: string | null; liquidValue?: string | null }[];
}

/**
 * What the Safe's other assets add to Liquid Funds, for the note under the tile: "incl. 100.00 BLOCKS ≈ 50.00 USDT at
 * haircut 1" from the night's figure, and any asset left out now with the reason, never a 0.
 */
export function liquidFundsAssetsNote(lf: NightlyLiquidFunds | null | undefined, nav: NavRead): { note: string | null; leftOut: boolean } {
  const counted = (lf?.assets ?? []).filter((a) => a.liquidValue && a.status !== 'left_out').map((a) => {
    const held = a.amount ? `${formatNumber(a.amount, 2)} ${a.asset ?? ''} ` : '';
    const haircut = a.haircut ? ` at haircut ${formatNumber(a.haircut)}` : '';
    return `incl. ${held}≈ ${formatUsdt(a.liquidValue)}${haircut}`;
  });
  const live = nav && !nav.isError ? nav.data?.liquidFundsAssets ?? [] : [];
  const out = live.filter((a) => a.status !== 'counted').map((a) => `Safe ${a.asset} left out now${a.error ? `: ${a.error}` : ''}`);
  const parts = [...counted, ...out];
  return { note: parts.length ? parts.join('. ') : null, leftOut: out.length > 0 };
}

/** Liquid Funds: every coin in the pool Safe at the nightly calculation, with the Safe's other assets in the note. */
export function liquidFundsTile(lf: NightlyLiquidFunds | null | undefined, nav: NavRead): Metric {
  const { note, leftOut } = liquidFundsAssetsNote(lf, nav);
  const base = 'Every coin in the pool Safe at the nightly calculation';
  return { label: 'Liquid Funds', value: formatNumber(lf?.total, 2), unit: 'USDT', note: note ? `${base}, ${note}` : base, to: '/pool/health', tone: leftOut ? 'warn' : undefined };
}

/** The Pool NAV (Liquid Funds + Investments NAV − owed), or why there's none; null when the role can't read it. */
export function poolNavTile(nav: NavRead): Metric | null {
  if (!nav) return null;
  if (nav.isError) return { label: 'Pool NAV', value: '—', note: "The Pool NAV couldn't be loaded", to: POOL_NAV_PATH, tone: 'warn' };
  if (!nav.data) return loading('Pool NAV', POOL_NAV_PATH);
  const e = navEntry(nav.data);
  if (e.unread) return { label: 'Pool NAV', value: e.value, note: e.note, to: POOL_NAV_PATH, tone: 'warn' };
  return { label: 'Pool NAV', value: e.value, unit: 'USDT', note: e.note, to: POOL_NAV_PATH, tone: leftOutAssets(nav.data.liquidFundsAssets).length ? 'warn' : undefined };
}
