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

/**
 * The money the pool can guarantee, G = (LF − C) × min(1 ÷ DR, SF), with every part of it, as GET /pool/nav gives it in
 * `utilization`: LF Liquid Funds, C the claims waiting to be paid, DR the default rate, SF the safety factor.
 */
export interface CapacityLike {
  ratio?: string | null;
  outstandingGuarantees?: string | null;
  liquidFunds?: string | null;
  claimsToPay?: string | null;
  defaultRate?: string | null;
  safetyFactor?: string | null;
  multiplier?: string | null;
  canGuarantee?: string | null;
  availableCapacity?: string | null;
}

export interface CapacityNav {
  utilization?: CapacityLike | null;
  liquidFundsReadAt?: string | null;
  liquidFundsAssets?: LiquidFundsAssetLike[] | null;
  safe?: { error?: string | null } | null;
}

const SAFE_UNREAD = "The pool Safe hasn't been read, so the money we can guarantee isn't known";

/** What the money ready to use leaves out, when an asset's balance or price couldn't be read: " (leaves out …)". */
const leavesOut = (n: CapacityNav | null | undefined) => {
  const out = leftOutAssets(n?.liquidFundsAssets);
  return out.length ? ` (leaves out the Safe's ${out.join(', ')}: value unavailable)` : '';
};

/** Why the pool can't guarantee anything: claims take all its money, or the safety factor is 0. */
function nothingToGuarantee(n: CapacityNav | null | undefined, u: CapacityLike): string {
  const lf = toUnits(u.liquidFunds);
  const claims = toUnits(u.claimsToPay);
  if (lf !== null && claims !== null && claims >= lf) {
    return lf <= 0n ? `There is no money ready to use${leavesOut(n)}` : `Claims waiting to be paid (${formatUsdt(u.claimsToPay)}) take all the money ready to use, ${formatUsdt(u.liquidFunds)}${leavesOut(n)}`;
  }
  return toUnits(u.safetyFactor) === 0n ? 'The safety factor is 0' : 'The pool has no money it can guarantee now';
}

/**
 * Pool utilization: outstanding guarantees ÷ the money the pool can guarantee, or why it can't be shown, never a 0%
 * that looks like an unused pool. `state` is where it stands: under 100%, at it, over it, or unknown.
 */
export function utilizationEntry(n: CapacityNav | null | undefined): { value: string; note: string; warning: string | null; state: 'under' | 'at' | 'over' | 'unknown' } {
  const u = n?.utilization;
  const unknown = (note: string) => ({ value: 'Not available', note, warning: null, state: 'unknown' as const });
  const can = toUnits(u?.canGuarantee);
  const left = toUnits(u?.availableCapacity);
  if (n && !n.liquidFundsReadAt) return unknown(SAFE_UNREAD);
  if (!u || can === null || left === null) return unknown("Utilization couldn't be loaded");
  if (can <= 0n) return { value: 'Not available', note: `${nothingToGuarantee(n, u)}, so utilization can't be worked out`, warning: 'No room: new quotes are refused', state: 'over' };
  const ratio = toUnits(u.ratio);
  if (ratio === null) return unknown("Utilization couldn't be loaded");
  // Liquid Funds short of an asset overstate utilization, so it says which
  const note = `${formatUsdt(u.outstandingGuarantees)} outstanding against ${formatUsdt(u.canGuarantee)} we can guarantee${leavesOut(n)}`;
  // the backend's own capacity decides, so this never disagrees with whether quotes are refused
  if (left > 0n) return { value: percent(u.ratio), note, warning: null, state: 'under' };
  const over = ratio > 10n ** BigInt(SCALE);
  return { value: percent(u.ratio), note, warning: `${over ? 'Over' : 'At'} 100%: new quotes are refused`, state: over ? 'over' : 'at' };
}

/** Up to 4 decimals, marked "≈" when that rounds it: "4", "≈ 3.3333". */
function rounded(value: string): string {
  const short = formatNumber(formatNumber(value, 4).replace(/,/g, ''));
  return short === formatNumber(value) ? short : `≈ ${short}`;
}

/** The formula worked out one step per line down to G, or why it can't be. */
export type Worked = { steps: string[]; note: string | null } | { missing: string };

export function workedCapacity(n: CapacityNav | null | undefined): Worked {
  const u = n?.utilization;
  if (n && !n.liquidFundsReadAt) return { missing: `${SAFE_UNREAD}. New quotes are refused until it is read.` };
  const lf = toUnits(u?.liquidFunds);
  const claims = toUnits(u?.claimsToPay);
  const rate = toUnits(u?.defaultRate);
  const sf = toUnits(u?.safetyFactor);
  const multiplier = toUnits(u?.multiplier);
  const can = toUnits(u?.canGuarantee);
  if (!u || lf === null || claims === null || rate === null || sf === null || multiplier === null || can === null) return { missing: "The live figures aren't available now." };
  const one = 10n ** BigInt(SCALE);
  const usdt = (units: bigint) => formatNumber(fromUnits(units), 2);
  const money = lf - claims;
  const dr = `${rounded(fromUnits(rate * 100n))}%`;
  const factor = rounded(fromUnits(sf));
  const steps = [`(${usdt(lf)} − ${usdt(claims)}) × min(1 ÷ ${dr}, ${factor})`];
  // with a rate of 0 there's no 1 ÷ DR, and the safety factor is the smaller
  if (rate > 0n) steps.push(`${usdt(money)} × min(${rounded(fromUnits((one * one) / rate))}, ${factor})`);
  steps.push(`${usdt(money)} × ${rounded(fromUnits(multiplier))}`);
  steps.push(formatUsdt(u.canGuarantee));
  return { steps, note: can <= 0n ? `${nothingToGuarantee(n, u)}, so the pool can't guarantee anything new.` : null };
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
