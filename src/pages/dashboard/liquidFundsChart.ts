import type { PoolCharts } from '@/api/pool';
import { formatUsdt } from '@/lib/format';
import { SERIES_COLORS, type Series } from './charts';

type Night = NonNullable<PoolCharts['liquidFunds']>[number];

const num = (v: string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * The dashboard's Liquid Funds graph from the nightly series: two lines, Liquid Funds and Pool NAV, and a table with
 * Liquid Funds per asset (the Safe's USDT and each other asset counted, after its haircut). Nights from before the
 * Pool NAV was kept have no Pool NAV point, so its line starts where it was first stored; their Liquid Funds were the
 * Safe's USDT alone.
 */
export function liquidFundsChart(points: Night[], dayLabel: (day: string) => string = (d) => d): { series: Series[]; values: (number | null)[][]; head: string[]; rows: string[][] } {
  const series: Series[] = [
    { label: 'Liquid Funds', color: SERIES_COLORS[0]! },
    { label: 'Pool NAV', color: SERIES_COLORS[1]! }
  ];
  const values = points.map((p) => [num(p.liquidFunds), num(p.poolNav)]);
  // every asset counted on any night, in the order first seen
  const assets: string[] = [];
  for (const p of points) for (const a of p.assets ?? []) if (a.asset && !assets.includes(a.asset)) assets.push(a.asset);
  const head = ['Day', 'Liquid Funds', 'Safe USDT', ...assets.map((a) => `Safe ${a}`), 'Pool NAV'];
  const rows = points.map((p) => [
    p.day ? dayLabel(p.day) : '',
    formatUsdt(p.liquidFunds),
    formatUsdt(p.usdt ?? p.liquidFunds),
    ...assets.map((code) => {
      const a = (p.assets ?? []).find((x) => x.asset === code);
      return a ? formatUsdt(a.liquidValue) : '—';
    }),
    p.poolNav ? formatUsdt(p.poolNav) : '—'
  ]);
  return { series, values, head, rows };
}
