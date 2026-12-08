import { formatDate, formatNumber, formatUsdt } from './format';
import { percent } from './labels';

// Pool investments (BlockCoop #203, #208): how a position's liquidity, a movement's ends, the NAV and the reserve read
// on screen, and the live warning for a move from the Safe beyond the investable surplus. Amounts are worked out on
// their digits, as the backend keeps 18 decimals.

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
 * sent and the breach warning (worked out on the same text) always agree. Null otherwise.
 */
export function plainAmount(text: string, { zero = false } = {}): number | null {
  const t = text.trim();
  if (!PLAIN.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && (zero ? n >= 0 : n > 0) ? n : null;
}

/** An amount taken off a total, signed by its value: "− 500.00 USDT", or "+ 20.00 USDT" when more came back. */
export function deduction(value: string | null | undefined): string {
  const u = toUnits(value) ?? 0n;
  if (u === 0n) return formatUsdt('0');
  return `${u > 0n ? '−' : '+'} ${formatUsdt(fromUnits(u < 0n ? -u : u))}`;
}

interface ReserveLike {
  total?: string;
  claimInstalmentsDue?: string;
  expectedDefaults?: string;
  loanInstalmentsDue?: string;
  baseDefaultRate?: string;
  windowDays?: number;
}

/**
 * The required reserve as the sum it is: claim instalments due + expected defaults = reserve, the expected defaults
 * being the base default rate of the loan instalments due in the window.
 */
export function reserveSum(r: ReserveLike | null | undefined): { k: string; v: string }[] {
  return [
    { k: `Claim instalments due within ${formatNumber(r?.windowDays)} days`, v: formatUsdt(r?.claimInstalmentsDue) },
    { k: `+ Expected defaults: ${percent(r?.baseDefaultRate)} of ${formatUsdt(r?.loanInstalmentsDue)} loan instalments due`, v: formatUsdt(r?.expectedDefaults) },
    { k: '= Required reserve', v: formatUsdt(r?.total) }
  ];
}

interface Liquid {
  liquidity?: string | null;
  noticeDays?: number | null;
  maturesOn?: string | null;
}

/** How quickly a position's money can come back: "Instant", "Notice 30d", "Matures 1 Mar 2027", or "Not set". */
export function liquidityLabel(p: Liquid): string {
  switch (p.liquidity) {
    case 'instant':
      return 'Instant';
    case 'notice':
      return p.noticeDays ? `Notice ${formatNumber(p.noticeDays)}d` : 'Notice';
    case 'maturity':
      return p.maturesOn ? `Matures ${formatDate(`${p.maturesOn}T12:00:00Z`)}` : 'At maturity';
    default:
      return 'Not set';
  }
}

const KIND: Record<string, string> = { bank: 'Bank', fund: 'Fund', defi: 'DeFi', other: 'Other' };

export const POSITION_KINDS = Object.keys(KIND);
export const positionKind = (code: string | null | undefined) => (code ? KIND[code] ?? code : '—');

interface End {
  type?: string;
  name?: string;
}

/** One end of a movement: "Safe", or the position's name. */
export const endName = (e: End | null | undefined) => (!e ? '—' : e.type === 'safe' ? 'Safe' : e.name ?? 'A position');

/** "Safe → KCB fixed deposit". */
export const moveRoute = (from: End | null | undefined, to: End | null | undefined) => `${endName(from)} → ${endName(to)}`;

/**
 * The live warning for a move from the Safe into a position larger than the investable surplus: it is never refused,
 * only flagged as a reserve breach. Null for any other move, or one that fits.
 */
export function breachWarning(from: string, to: string, amount: string | number | null | undefined, surplus: string | null | undefined): string | null {
  if (from !== 'safe' || !to || to === 'safe') return null;
  const a = toUnits(amount);
  const s = toUnits(surplus);
  if (a === null || s === null || a <= 0n || a <= s) return null;
  return `${formatUsdt(fromUnits(a - s), { full: true })} above the investable surplus (${formatUsdt(fromUnits(s), { full: true })}). It will be flagged as a reserve breach.`;
}

/** What Liquid Funds are short of the required reserve, or null when they cover it. */
export function reserveShortfall(liquidFunds: string | null | undefined, required: string | null | undefined): string | null {
  const lf = toUnits(liquidFunds);
  const r = toUnits(required);
  if (lf === null || r === null || lf >= r) return null;
  return fromUnits(r - lf);
}

interface NavLike {
  nav?: string | null;
  safe?: { read?: boolean; error?: string | null } | null;
}

/**
 * The NAV's headline: its value, or why there's none. The backend leaves it null rather than understated when the
 * pool Safe's USDT can't be read on-chain, or no pool wallet is current.
 */
export function navEntry(n: NavLike | null | undefined): { value: string; note: string; unread: boolean } {
  if (n?.nav !== null && n?.nav !== undefined && n.nav !== '') return { value: formatNumber(n.nav, 2), note: 'Safe + open positions − what the pool owes', unread: false };
  const why = n?.safe?.error ? ` (${n.safe.error})` : '';
  return { value: 'Not available', note: `The pool Safe's USDT couldn't be read on-chain${why}, so the NAV isn't shown rather than understated.`, unread: true };
}

/** "Stale, 40 days": an open position's last value is older than position_stale_days. */
export function lastValued(p: { lastValueDate?: string | null; daysSinceValue?: number | null; stale?: boolean | null }): { text: string; stale: boolean } {
  const days = p.daysSinceValue ?? null;
  const ago = days === null ? '' : `, ${formatNumber(days)} ${days === 1 ? 'day' : 'days'} ago`;
  return { text: p.lastValueDate ? `${formatDate(`${p.lastValueDate}T12:00:00Z`)}${ago}` : `Never${days === null ? '' : ` (${formatNumber(days)} ${days === 1 ? 'day' : 'days'} since the first move in)`}`, stale: !!p.stale };
}
