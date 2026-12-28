import type { Nav } from '@/api/investments';
import { formatNumber, formatUsdt } from '@/lib/format';
import { leftOutAssets, navEntry, readingNote, utilizationEntry } from '@/lib/reserve';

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

/** Liquid Funds as GET /pool/underwriting-inputs gives them, from the reading GET /pool/nav shares: the total and each asset counted. */
export interface LiveLiquidFunds {
  total?: string;
  usdt?: string;
  stale?: boolean;
  readAt?: string | null;
  assets?: { asset?: string; status?: string; amount?: string | null; haircut?: string | null; liquidValue?: string | null }[];
}

/**
 * What the Safe's other assets add to Liquid Funds, for the note under the tile: "incl. 100.00 BLOCKS ≈ 50.00 USDT at
 * haircut 1", and any asset left out with the reason, never a 0.
 */
export function liquidFundsAssetsNote(lf: LiveLiquidFunds | null | undefined, nav: NavRead): { note: string | null; leftOut: boolean } {
  const counted = (lf?.assets ?? []).filter((a) => a.liquidValue && a.status !== 'left_out').map((a) => {
    const held = a.amount ? `${formatNumber(a.amount, 2)} ${a.asset ?? ''} ` : '';
    const haircut = a.haircut ? ` at haircut ${formatNumber(a.haircut)}` : '';
    return `incl. ${held}≈ ${formatUsdt(a.liquidValue)}${haircut}`;
  });
  const live = nav && !nav.isError ? nav.data?.liquidFundsAssets ?? [] : [];
  const out = live.filter((a) => a.status !== 'counted').map((a) => `Safe ${a.asset} left out${a.error ? `: ${a.error}` : ''}`);
  const parts = [...counted, ...out];
  return { note: parts.length ? parts.join('. ') : null, leftOut: out.length > 0 };
}

/**
 * Liquid Funds, live: every coin in the pool Safe, with when it was read and the Safe's other assets in the note. The
 * same answer as the Pool NAV beside it when the role may read that, so the two always agree.
 */
export function liquidFundsTile(inputs: LiveLiquidFunds | null | undefined, nav: NavRead): Metric {
  const n = nav && !nav.isError ? nav.data : undefined;
  const lf: LiveLiquidFunds | null | undefined = n ? { total: n.liquidFunds, assets: n.liquidFundsAssets, stale: n.liquidFundsStale, readAt: n.liquidFundsReadAt } : inputs;
  if (lf && !lf.readAt) return { label: 'Liquid Funds', value: '—', note: "The pool Safe hasn't been read yet", to: '/pool/health', tone: 'warn' };
  const { note, leftOut } = liquidFundsAssetsNote(lf, nav);
  const base = `Every coin in the pool Safe, ${readingNote(lf?.readAt, lf?.stale)}`;
  return { label: 'Liquid Funds', value: formatNumber(lf?.total, 2), unit: 'USDT', note: note ? `${base}, ${note}` : base, to: '/pool/health', tone: leftOut || lf?.stale ? 'warn' : undefined };
}

/** The Pool NAV (Liquid Funds + Investments NAV − owed), or why there's none; null when the role can't read it. */
export function poolNavTile(nav: NavRead): Metric | null {
  if (!nav) return null;
  if (nav.isError) return { label: 'Pool NAV', value: '—', note: "The Pool NAV couldn't be loaded", to: POOL_NAV_PATH, tone: 'warn' };
  if (!nav.data) return loading('Pool NAV', POOL_NAV_PATH);
  const e = navEntry(nav.data);
  if (e.unread) return { label: 'Pool NAV', value: e.value, note: e.note, to: POOL_NAV_PATH, tone: 'warn' };
  const note = `${e.note}, ${readingNote(nav.data.liquidFundsReadAt, nav.data.liquidFundsStale)}`;
  return { label: 'Pool NAV', value: e.value, unit: 'USDT', note, to: POOL_NAV_PATH, tone: nav.data.liquidFundsStale || leftOutAssets(nav.data.liquidFundsAssets).length ? 'warn' : undefined };
}

/** Pool utilization (outstanding guarantees ÷ Pool NAV) beside its limit, marked at or over it; null when the role can't read the Pool NAV. */
export function utilizationTile(nav: NavRead): Metric | null {
  const label = 'Pool utilization';
  const to = '/pool/health';
  if (!nav) return null;
  if (nav.isError) return { label, value: '—', note: "The Pool NAV couldn't be loaded, so utilization isn't shown", to, tone: 'warn' };
  if (!nav.data) return loading(label, to);
  const e = utilizationEntry(nav.data);
  const unit = `limit ${e.limit}`;
  if (e.state === 'unknown') return { label, value: e.value, unit, note: e.note, to, tone: 'warn' };
  const base = `${e.note}, ${readingNote(nav.data.liquidFundsReadAt, nav.data.liquidFundsStale)}`;
  return { label, value: e.value, unit, note: e.warning ? `${e.warning}. ${base}` : base, to, tone: e.warning ? 'bad' : nav.data.liquidFundsStale || leftOutAssets(nav.data.liquidFundsAssets).length ? 'warn' : undefined };
}
