import { formatAmount, formatNumber, formatUsdt } from './format';
import { percent } from './labels';

// Liquid Funds, the liquid reserve, the investable surplus and the pool NAV as they read on screen (BlockCoop #208,
// #238). Liquid Funds are the pool Safe's USDT read on-chain; the Investments NAV is the total value of the pool's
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

interface NavLike {
  nav?: string | null;
  safe?: { read?: boolean; error?: string | null } | null;
  safeBlocks?: { countedInNav?: boolean } | null;
}

/**
 * The Pool NAV's headline: its value, or why there's none. The backend leaves it null when the pool Safe's USDT can't
 * be read on-chain now, or no pool wallet is current, rather than build it on an old reading.
 */
export function navEntry(n: NavLike | null | undefined): { value: string; note: string; unread: boolean } {
  if (n?.nav !== null && n?.nav !== undefined && n.nav !== '') {
    const counted = n.safeBlocks?.countedInNav;
    const note = counted === true
      ? 'Safe USDT + Safe BLOCKS + Investments NAV − what the pool owes'
      : counted === false
        ? "Safe USDT + Investments NAV − what the pool owes (excludes the Safe's BLOCKS: value unavailable)"
        : 'Safe USDT + Investments NAV − what the pool owes';
    return { value: formatNumber(n.nav, 2), note, unread: false };
  }
  const why = n?.safe?.error ? ` (${n.safe.error})` : '';
  return { value: 'Not available', note: `The pool Safe's USDT couldn't be read on-chain${why}, so the Pool NAV isn't shown.`, unread: true };
}

interface SafeBlocksLike {
  status?: string;
  blocks?: string | null;
  usdtValue?: string | null;
  usdtPerBlocks?: string | null;
  error?: string | null;
  countedInNav?: boolean;
}

/** The label of the Safe's BLOCKS line: they are shown beside Liquid Funds but never counted in them. */
export const SAFE_BLOCKS_LABEL = 'Safe BLOCKS (not counted as liquid funds)';

/**
 * The pool Safe's BLOCKS as one line: "100 BLOCKS ≈ 50.00 USDT", the BLOCKS alone when the price couldn't be read, or
 * a plain message when the balance couldn't be read, never a 0 that looks like an empty Safe.
 */
export function safeBlocksEntry(b: SafeBlocksLike | null | undefined): { value: string; note: string | null; unavailable: boolean } {
  const why = b?.error ? ` (${b.error})` : '';
  if (!b || b.status === 'unavailable' || b.blocks === null || b.blocks === undefined || b.blocks === '') {
    return { value: 'Unavailable', note: `The pool Safe's BLOCKS couldn't be read on-chain now${why}.`, unavailable: true };
  }
  const blocks = formatAmount(b.blocks, 'BLOCKS');
  if (b.status !== 'available' || !b.usdtValue) {
    return { value: `${blocks} ≈ USDT value unavailable`, note: `The BLOCKS price couldn't be read now${why}.`, unavailable: false };
  }
  return { value: `${blocks} ≈ ${formatUsdt(b.usdtValue)}`, note: b.usdtPerBlocks ? `At ${formatNumber(b.usdtPerBlocks)} USDT per BLOCKS` : null, unavailable: false };
}

/** The label of the Safe's BLOCKS line on the Pool NAV card, where they are one of the lines making up the NAV. */
export const SAFE_BLOCKS_NAV_LABEL = '+ Safe BLOCKS';

/**
 * The pool Safe's BLOCKS as a Pool NAV line: "≈ 50.00 USDT" when the backend counted them in the NAV, or a plain
 * "excluded" with the reason when their USDT value couldn't be read, so the NAV leaves them out.
 */
export function safeBlocksNavEntry(b: SafeBlocksLike | null | undefined): { value: string; note: string | null; unavailable: boolean } {
  const held = b?.blocks !== null && b?.blocks !== undefined && b.blocks !== '' ? formatAmount(b.blocks, 'BLOCKS') : null;
  if (b?.countedInNav) {
    const rate = b.usdtPerBlocks ? ` at ${formatNumber(b.usdtPerBlocks)} USDT per BLOCKS` : '';
    return { value: b.usdtValue ? `≈ ${formatUsdt(b.usdtValue)}` : 'Value not given', note: held ? `${held}${rate}` : null, unavailable: !b.usdtValue };
  }
  const why = b?.error ? ` (${b.error})` : '';
  const holds = held ? `The Safe holds ${held}, but their` : "The Safe's BLOCKS";
  return { value: 'Excluded from NAV', note: `${holds} USDT value is unavailable now${why}, so the Pool NAV excludes it.`, unavailable: true };
}
