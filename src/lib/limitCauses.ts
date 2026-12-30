import type { NetworkValueCause, NetworkValueSnapshot } from '@/api/members';
import { contractName } from './labels';
import { settingName } from './settings';

// Why a member's Maximum Guarantee changed, in plain words, from the causes the backend saved with each figure. Only what
// a cause says is stated: a name that's missing reads "another member", and a cause that isn't known "Cause not recorded".

export const CAUSE_NOT_RECORDED = 'Cause not recorded';

/** One line under a figure: a sentence, or the pool share's with each action that moved it. */
export interface CauseLine {
  text: string;
  actions?: string[];
}

/** A contract's address changing is saved as a setting's change, under this and the contract's key. */
const CONTRACT_KEY = 'contract_';

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The price behind a price change; one not named here reads as either. */
const PRICE_MOVED: Readonly<Record<string, string>> = {
  BLOCKS_PRICE: 'BLOCKS price changed',
  KES_RATE: 'KES rate changed',
  BOTH: 'BLOCKS price and KES rate changed'
};

/** What a cause says happened, as seen from `me`'s page; null for one that isn't known. */
function action(c: NetworkValueCause, me: string): string | null {
  const own = c.memberId === me;
  const toMe = c.otherMemberId === me;
  const who = c.memberName?.trim() || 'another member';
  const other = c.otherMemberName?.trim() || 'another member';
  switch (c.type) {
    case 'REQUEST_SENT':
      return own ? `sent a connection request to ${other}` : toMe ? `${who} sent a connection request` : `${who} sent a connection request to ${other}`;
    case 'REQUEST_CLOSED':
      return own ? `closed the connection request with ${other}` : toMe ? `${who} closed the connection request` : `${who} closed the connection request with ${other}`;
    case 'CONNECTED':
      return own ? `connected with ${other}` : toMe ? `connected with ${who}` : c.otherMemberName?.trim() ? `${who} and ${other} connected` : `${who} connected with ${other}`;
    case 'CONNECTION_REMOVED':
      return own ? `removed the connection with ${other}` : toMe ? `${who} removed the connection` : `${who} removed the connection with ${other}`;
    case 'CONNECTION_TYPE_CHANGED':
      return own ? `changed the connection type with ${other}` : toMe ? `${who} changed the connection type` : `${who} changed the connection type with ${other}`;
    case 'TRUST_GIVEN':
      return own ? `gave trust to ${other}` : toMe ? `${who} gave trust to this member` : `${who} gave trust to ${other}`;
    case 'TRUST_REMOVED':
      return own ? `removed trust from ${other}` : toMe ? `${who} removed trust from this member` : `${who} removed trust from ${other}`;
    case 'ASSETS_CHANGED':
      return own ? 'own assets changed' : `${who}'s assets changed`;
    case 'ACTIVITY_CHANGED':
      return own ? 'own activity changed' : `${who}'s activity changed`;
    case 'EMAIL_CONFIRMED':
      return own ? 'confirmed their email' : `${who} confirmed their email`;
    case 'GUARANTEE_CHANGED':
      return own ? 'own guarantee changed' : `${who}'s guarantee changed`;
    case 'MEMBER_JOINED':
      return own ? 'joined' : `${who} joined`;
    case 'PRICE_CHANGED':
      return PRICE_MOVED[c.priceMoved ?? ''] ?? 'BLOCKS price or KES rate changed';
    case 'SETTING_CHANGED':
      if (c.settingKey?.startsWith(CONTRACT_KEY)) return `contract address changed: ${contractName(c.settingKey.slice(CONTRACT_KEY.length))}`;
      return c.settingKey ? `pool setting changed: ${settingName(c.settingKey)}` : 'pool setting changed';
    default:
      return null;
  }
}

const isPoolWide = (c: NetworkValueCause) => c.type === 'PRICE_CHANGED' || c.type === 'SETTING_CHANGED';

/** The first figure in USDT: the ones before it are in BLOCKS, so nothing in it is compared with them. */
export const isUsdtBaseline = (row: NetworkValueSnapshot) => row.reason === 'usdt-migration';

/** What another member does that never counts in this member's Adjusted Network Value, only in the pool's totals. */
const POOL_ONLY: readonly NetworkValueCause['type'][] = ['ACTIVITY_CHANGED', 'GUARANTEE_CHANGED'];

/**
 * Whether a cause reached this member only through the shared Correction Factor. Another member's assets, for one, can
 * also move a connected member's Adjusted Network Value, so they're put down to the pool share only when that didn't move.
 */
function throughPoolShare(c: NetworkValueCause, row: NetworkValueSnapshot, me: string): boolean {
  if (!row.poolShareChanged || isPoolWide(c) || c.memberId === me || c.otherMemberId === me) return false;
  return Boolean(c.otherMemberId) || POOL_ONLY.includes(c.type) || same(row.previousAdjustedNetworkValue, row.adjustedNetworkValue);
}

const same = (a: string | null | undefined, b: string | null | undefined) => a != null && b != null && Number(a) === Number(b);

/** The lines saying why a figure changed; none for a row from an API that doesn't send causes yet. */
export function causeLines(row: NetworkValueSnapshot, me: string): CauseLine[] {
  const baseline: CauseLine[] = isUsdtBaseline(row) ? [{ text: 'The USDT baseline' }] : [];
  if (!row.causes) return baseline;
  const lines = new Set<string>();
  const pool = new Set<string>();
  let unknown = false;
  for (const c of row.causes) {
    const text = action(c, me);
    if (!text) unknown = true;
    else if (throughPoolShare(c, row, me)) pool.add(text);
    else lines.add(capital(text));
  }
  const out: CauseLine[] = [...baseline, ...[...lines].map((text) => ({ text }))];
  if (pool.size) {
    const by = Number(row.correctionFactor) - Number(row.previousCorrectionFactor ?? NaN);
    out.push({ text: `Pool share ${by < 0 ? 'fell' : by > 0 ? 'rose' : 'changed'}`, actions: [...pool] });
  }
  if (!out.length) return [{ text: CAUSE_NOT_RECORDED }];
  if (unknown && !baseline.length) out.push({ text: 'Another cause was not recorded' });
  return out;
}
