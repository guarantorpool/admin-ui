import { formatDateTime, formatNumber, formatUsdt } from './format';
import { percent } from './labels';

// Liquid Funds, the liquid reserve, the investable surplus and the pool NAV as they read on screen (BlockCoop #208,
// #238). Liquid Funds are every coin in the pool Safe, read on-chain; the Investments NAV is the total value of the pool's
// investments, recorded by one admin and approved by another. Amounts are worked out on their digits, as the backend
// keeps 18 decimals.

const SCALE = 18;

/** A decimal as an integer of 1e-18 units, or null when it isn't a number. */
export function toUnits(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined || value === '') return null;
  const s = typeof value === 'number' ? (Number.isFinite(value) ? value.toFixed(SCALE) : '') : value.trim();
  const m = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (!m[2] && !m[3])) return null;
  const units = BigInt((m[2] || '0') + (m[3] ?? '').padEnd(SCALE, '0').slice(0, SCALE));
  return m[1] === '-' ? -units : units;
}

/** 1e-18 units back as a plain decimal: 1500000000000000000000n → "1500". */
export function fromUnits(units: bigint): string {
  const neg = units < 0n;
  const digits = (neg ? -units : units).toString().padStart(SCALE + 1, '0');
  const frac = digits.slice(-SCALE).replace(/0+$/, '');
  return `${neg ? '-' : ''}${digits.slice(0, -SCALE)}${frac ? `.${frac}` : ''}`;
}

const PLAIN = /^(\d+(\.\d*)?|\.\d+)$/;

/**
 * An amount as typed, when it's a plain decimal ("2000", "0.5"): no exponent, sign, comma or space, so the number
 * sent is the number shown. Null otherwise.
 */
export function plainAmount(text: string, { zero = false } = {}): number | null {
  const t = text.trim();
  if (!PLAIN.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && (zero ? n >= 0 : n > 0) ? n : null;
}

interface ReserveLike {
  total?: string;
  claimInstalmentsDue?: string;
  expectedDefaults?: string;
  loanInstalmentsDue?: string;
  loansInArrearsDue?: string;
  baseDefaultRate?: string;
  windowDays?: number;
}

/**
 * The Liquid Reserve as the sum it is: claim instalments due + expected defaults + loans in arrears = reserve, the
 * expected defaults being the base default rate of the loan instalments due in the window.
 */
export function reserveSum(r: ReserveLike | null | undefined): { k: string; v: string }[] {
  return [
    { k: `Claim instalments due within ${formatNumber(r?.windowDays)} days`, v: formatUsdt(r?.claimInstalmentsDue) },
    { k: `+ Expected defaults: ${percent(r?.baseDefaultRate)} of ${formatUsdt(r?.loanInstalmentsDue)} loan instalments due`, v: formatUsdt(r?.expectedDefaults) },
    { k: '+ Loans in arrears: overdue and due in the window', v: formatUsdt(r?.loansInArrearsDue ?? '0') },
    { k: '= Liquid Reserve', v: formatUsdt(r?.total) }
  ];
}

/** What Liquid Funds are short of the Liquid Reserve, or null when they cover it. */
export function reserveShortfall(liquidFunds: string | null | undefined, required: string | null | undefined): string | null {
  const lf = toUnits(liquidFunds);
  const r = toUnits(required);
  if (lf === null || r === null || lf >= r) return null;
  return fromUnits(r - lf);
}

/** One of the pool Safe's assets besides USDT, as GET /pool/nav lists it in liquidFundsAssets. */
export interface LiquidFundsAssetLike {
  asset?: string;
  status?: string;
  amount?: string | null;
  usdtPerUnit?: string | null;
  haircut?: string | null;
  usdtValue?: string | null;
  liquidValue?: string | null;
  error?: string | null;
}

interface NavLike {
  nav?: string | null;
  safe?: { read?: boolean; error?: string | null } | null;
  liquidFundsAssets?: LiquidFundsAssetLike[] | null;
}

/**
 * When the pool Safe was read, for a live figure: "read 28 Dec 2026, 18:03 EAT", or, when it couldn't be read now, that
 * the figure isn't current and when it is from.
 */
export function readingNote(readAt: string | null | undefined, stale: boolean | undefined): string {
  const at = readAt ? formatDateTime(readAt, { zone: true }) : null;
  if (stale) return at ? `not current, last read ${at}` : 'not read now';
  return at ? `read ${at}` : 'read now';
}

/** Liquid Funds to show, or null when the pool Safe has never been read: the backend then gives 0, which isn't a balance. */
export function readFunds(n: { liquidFunds?: string; liquidFundsReadAt?: string | null }): string | null {
  return n.liquidFundsReadAt ? (n.liquidFunds ?? null) : null;
}

/** Why the figures aren't current, for a banner over them; null while they are. */
export function staleNotice(n: { liquidFundsStale?: boolean; liquidFundsReadAt?: string | null; safe?: { error?: string | null } | null } | null | undefined): string | null {
  if (!n?.liquidFundsStale) return null;
  const why = n.safe?.error ? ` (${n.safe.error})` : '';
  if (!n.liquidFundsReadAt) return `The pool Safe couldn't be read now${why}, and there's no earlier reading to show.`;
  return `Not current: the pool Safe couldn't be read now${why}. The figures are the last good reading, from ${formatDateTime(n.liquidFundsReadAt, { zone: true })}.`;
}

/** The assets left out of Liquid Funds because their balance or price couldn't be read: "BLOCKS". */
export function leftOutAssets(assets: LiquidFundsAssetLike[] | null | undefined): string[] {
  return (assets ?? []).filter((a) => a.status !== 'counted').map((a) => a.asset ?? 'An asset');
}

/**
 * The Pool NAV's headline: its value, or why there's none. The backend leaves it null only when the pool Safe has never
 * been read, or no pool wallet is current; while it can't be read now, the value is the last good one.
 */
export function navEntry(n: NavLike | null | undefined): { value: string; note: string; unread: boolean } {
  if (n?.nav !== null && n?.nav !== undefined && n.nav !== '') {
    const out = leftOutAssets(n.liquidFundsAssets);
    const note = out.length
      ? `Liquid Funds + Investments NAV − what the pool owes (leaves out the Safe's ${out.join(', ')}: value unavailable)`
      : 'Liquid Funds + Investments NAV − what the pool owes';
    return { value: formatNumber(n.nav, 2), note, unread: false };
  }
  const why = n?.safe?.error ? ` (${n.safe.error})` : '';
  return { value: 'Not available', note: `The pool Safe's USDT couldn't be read on-chain${why}, so the Pool NAV isn't shown.`, unread: true };
}

interface UtilizationLike extends NavLike {
  utilization?: { ratio?: string | null; outstandingGuarantees?: string; limit?: string; availableCapacity?: string | null } | null;
}

/**
 * Pool utilization: outstanding guarantees ÷ Pool NAV, against the limit on new quotes, or why it can't be shown, never a
 * 0% that looks like an unused pool. `state` is where it stands: under the limit, at it, over it, or unknown.
 */
export function utilizationEntry(n: UtilizationLike | null | undefined): { value: string; limit: string; note: string; warning: string | null; state: 'under' | 'at' | 'over' | 'unknown' } {
  const u = n?.utilization;
  const limit = percent(u?.limit);
  if (navEntry(n).unread) return { value: 'Not available', limit, note: "The Pool NAV isn't known, so utilization can't be worked out", warning: null, state: 'unknown' };
  if (!u) return { value: 'Not available', limit, note: "Utilization couldn't be loaded", warning: null, state: 'unknown' };
  if (!u.ratio) return { value: 'Not available', limit, note: `The Pool NAV is ${formatUsdt(n?.nav)}, so utilization can't be worked out`, warning: 'No room: new quotes are refused', state: 'over' };
  // a NAV short of an asset overstates utilization, so it says which
  const out = leftOutAssets(n?.liquidFundsAssets);
  const note = `${formatUsdt(u.outstandingGuarantees)} outstanding against ${formatUsdt(n?.nav)} Pool NAV${out.length ? ` (leaves out the Safe's ${out.join(', ')}: value unavailable)` : ''}`;
  // the backend's own capacity decides, so this never disagrees with whether quotes are refused
  if (toUnits(u.availableCapacity) !== 0n) return { value: percent(u.ratio), limit, note, warning: null, state: 'under' };
  const over = (toUnits(u.ratio) ?? 0n) > (toUnits(u.limit) ?? 0n);
  return { value: percent(u.ratio), limit, note, warning: `${over ? 'Over' : 'At'} the limit: new quotes are refused`, state: over ? 'over' : 'at' };
}

/** The label of one of the Safe's other assets as a line adding up to Liquid Funds: "+ Safe BLOCKS". */
export const assetLabel = (a: LiquidFundsAssetLike): string => `+ Safe ${a.asset ?? 'asset'}`;

/**
 * One of the pool Safe's other assets as a line of Liquid Funds: "≈ 50.00 USDT" with "100.00 BLOCKS × 0.5 USDT ×
 * haircut 1" when counted, or "Left out" with the reason when its balance or price couldn't be read, never a 0 that
 * looks like an empty Safe.
 */
export function assetEntry(a: LiquidFundsAssetLike | null | undefined): { value: string; note: string | null; unavailable: boolean } {
  const code = a?.asset ?? 'asset';
  const held = a?.amount !== null && a?.amount !== undefined && a.amount !== '' ? `${formatNumber(a.amount, 2)} ${code}` : null;
  if (a?.status === 'counted' && a.liquidValue) {
    const parts = [held, a.usdtPerUnit ? `${formatNumber(a.usdtPerUnit)} USDT` : null, a.haircut ? `haircut ${formatNumber(a.haircut)}` : null].filter(Boolean);
    return { value: `≈ ${formatUsdt(a.liquidValue)}`, note: parts.length ? parts.join(' × ') : null, unavailable: false };
  }
  const why = a?.error ? `: ${a.error}` : '';
  const holds = held ? `The Safe holds ${held}, but it is` : `The Safe's ${code} is`;
  return { value: 'Left out', note: `${holds} left out of Liquid Funds${why}.`, unavailable: true };
}
