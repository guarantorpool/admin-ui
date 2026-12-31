import { formatNumber } from './format';

// How the backend's codes read on screen, and the colour of their status pills, as in the wireframe:
// green for done or in good standing, violet for in use, amber for waiting, red for refused or stopped, grey otherwise.

export type Tone = 'neutral' | 'ok' | 'warn' | 'bad' | 'plan';

interface Label {
  text: string;
  tone: Tone;
}

const MEMBER_STATUS: Record<string, Label> = {
  active: { text: 'Active', tone: 'ok' },
  inactive: { text: 'Inactive', tone: 'neutral' },
  disabled: { text: 'Disabled', tone: 'bad' }
};

const KYC: Record<string, Label> = {
  not_submitted: { text: 'Not submitted', tone: 'neutral' },
  pending: { text: 'Pending', tone: 'warn' },
  verified: { text: 'Verified', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

// complete is a document approved, partial a map pin only (BlockCoop #32)
const PROOF_OF_ADDRESS: Record<string, Label> = {
  complete: { text: 'Complete', tone: 'ok' },
  partial: { text: 'Map pin only', tone: 'warn' },
  none: { text: 'None', tone: 'neutral' }
};

// the six Identity stages of a member's KYC, in the order they're shown
const STAGE: Record<string, string> = {
  basic_information: 'Basic information',
  identity: 'Identity verification',
  contact: 'Contact verification',
  residence: 'Residence verification',
  tax_and_income: 'Tax and income verification',
  next_of_kin: 'Next of kin verification'
};

// basic information is given or not; the others are checked
const STAGE_STATUS: Record<string, Label> = {
  not_given: { text: 'Not given', tone: 'neutral' },
  given: { text: 'Given', tone: 'ok' },
  waiting: { text: 'Waiting', tone: 'warn' },
  verified: { text: 'Verified', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

const STAGE_SOURCE: Record<string, string> = {
  lipa: 'Lipa na BLOCKS',
  guarantor_pool: 'Guarantor Pool'
};

const CONNECTION_STATUS: Record<string, Label> = {
  pending: { text: 'Pending', tone: 'warn' },
  accepted: { text: 'Accepted', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

const GUARANTEE_STATUS: Record<string, Label> = {
  pending_payment: { text: 'Quote', tone: 'warn' },
  active: { text: 'Active', tone: 'ok' },
  // a loan is recorded against it; it counts wherever an active one does
  used: { text: 'Used', tone: 'plan' },
  in_claim: { text: 'In claim', tone: 'bad' },
  closed: { text: 'Closed', tone: 'neutral' },
  expired: { text: 'Expired', tone: 'neutral' }
};

function pick(table: Record<string, Label>, code: string | null | undefined): Label {
  if (!code) return { text: '—', tone: 'neutral' };
  return table[code] ?? { text: sentence(code), tone: 'neutral' };
}

/** A code the tables don't know yet, shown readably rather than hidden: `in_review` → "In review". */
export function sentence(code: string): string {
  const s = code.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const memberStatus = (code: string | null | undefined) => pick(MEMBER_STATUS, code);
export const kycStatus = (code: string | null | undefined) => pick(KYC, code);
export const stageName = (code: string | null | undefined) => (code ? STAGE[code] ?? sentence(code) : '—');
export const stageStatus = (code: string | null | undefined) => pick(STAGE_STATUS, code);
export const stageSource = (code: string | null | undefined) => (code ? STAGE_SOURCE[code] ?? sentence(code) : '—');
export const proofOfAddress = (code: string | null | undefined) => pick(PROOF_OF_ADDRESS, code);
export const connectionStatus = (code: string | null | undefined) => pick(CONNECTION_STATUS, code);
export const guaranteeStatus = (code: string | null | undefined) => pick(GUARANTEE_STATUS, code);
/** Live, with or without a loan recorded: what an admin can close by hand. */
export const isLiveGuarantee = (code: string | null | undefined) => code === 'active' || code === 'used';

const CONNECTION_TYPE: Record<string, string> = {
  mutual_trust: 'Mutual trust',
  trust: 'Trust',
  connection: 'Connection',
  referral: 'Referral'
};

export const connectionType = (code: string | null | undefined) => (code ? CONNECTION_TYPE[code] ?? sentence(code) : '—');

export const PILLARS = ['identity', 'relationship', 'activity', 'financial'] as const;

const PILLAR: Record<string, string> = {
  identity: 'Identity',
  relationship: 'Relationship',
  activity: 'Activity',
  financial: 'Financial'
};

export const pillarName = (code: string | null | undefined) => (code ? PILLAR[code] ?? sentence(code) : '—');

const METRIC: Record<string, string> = {
  basic_information: 'Basic information',
  identity_verified: 'Identity verification',
  contact_verified: 'Contact verification',
  residence_verified: 'Residence verification',
  tax_and_income_verified: 'Tax and income verification',
  next_of_kin_verified: 'Next of kin verification',
  // the metrics the stages replaced, still named in scores from before them
  kyc_verified: 'KYC verified',
  phone_verified: 'Phone verified',
  proof_of_address: 'Proof of address',
  account_age: 'Account age',
  network_size: 'Network size',
  relationship_longevity: 'Relationship longevity',
  network_value: 'Trusted Network Value',
  deposit_transactions: 'Deposit transactions',
  deposit_volume: 'Deposit volume',
  locked_savings_frequency: 'Locked savings frequency',
  active_weeks: 'Active weeks',
  blocks_staked: 'BLOCKS staked',
  lp_held: 'LP tokens held',
  loans_taken: 'Loans taken',
  loans_repaid_on_time: 'Loans repaid on time',
  defaults: 'Defaults',
  external_credit: 'External credit'
};

export const metricName = (code: string | null | undefined) => (code ? METRIC[code] ?? sentence(code) : '—');

// what made the Trust Score change
const TRIGGER: Record<string, string> = {
  event: 'Something the member did',
  nightly: 'Nightly recalculation',
  parameter: 'A pool setting changed',
  valuation: 'Prices changed'
};

export const scoreTrigger = (code: string | null | undefined) => (code ? TRIGGER[code] ?? sentence(code) : '—');

/** A share held as a fraction (0.15) shown as a percentage ("15%"). */
export function percent(fraction: number | string | null | undefined): string {
  if (fraction === null || fraction === undefined || fraction === '') return '—';
  const n = Number(fraction);
  if (!Number.isFinite(n)) return '—';
  // grouped, as pool utilization can run to thousands: "9,809.32%"
  return `${formatNumber(Number((n * 100).toFixed(2)))}%`;
}

// a proof of address document's review (BlockCoop D-025)
const DOCUMENT_STATUS: Record<string, Label> = {
  pending: { text: 'Pending', tone: 'warn' },
  approved: { text: 'Approved', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

export const documentStatus = (code: string | null | undefined) => pick(DOCUMENT_STATUS, code);

const ID_TYPE: Record<string, string> = {
  national_id: 'National ID',
  passport: 'Passport',
  alien_id: 'Alien ID'
};

export const idType = (code: string | null | undefined) => (code ? ID_TYPE[code] ?? sentence(code) : '—');

const DOCUMENT_TYPE: Record<string, string> = {
  utility_bill: 'Utility bill',
  bank_statement: 'Bank statement'
};

export const documentType = (code: string | null | undefined) => (code ? DOCUMENT_TYPE[code] ?? sentence(code) : '—');

// an open quote is "quoted" in the API, and "Open" on screen as in the wireframe (BlockCoop #140)
const QUOTE_STATUS: Record<string, Label> = {
  quoted: { text: 'Open', tone: 'warn' },
  accepted: { text: 'Accepted', tone: 'warn' },
  paid: { text: 'Paid', tone: 'ok' },
  replaced: { text: 'Replaced', tone: 'neutral' },
  expired: { text: 'Expired', tone: 'neutral' }
};

export const quoteStatus = (code: string | null | undefined) => pick(QUOTE_STATUS, code);

const PAYMENT_STATUS: Record<string, Label> = {
  pending: { text: 'Pending', tone: 'warn' },
  confirmed: { text: 'Paid', tone: 'ok' },
  failed: { text: 'Failed', tone: 'bad' },
  refunded: { text: 'Refunded', tone: 'neutral' },
  needs_confirmation: { text: 'Needs confirmation', tone: 'warn' }
};

export const paymentStatus = (code: string | null | undefined) => pick(PAYMENT_STATUS, code);

// the Lipa API's own status for a payment on a quote
const LIPA_STATUS: Record<string, Label> = {
  PROCESSING: { text: 'Processing', tone: 'warn' },
  SUCCESS: { text: 'Success', tone: 'ok' },
  FAILED: { text: 'Failed', tone: 'bad' }
};

export const lipaStatus = (code: string | null | undefined) => pick(LIPA_STATUS, code);
export const LIPA_STATUSES = Object.keys(LIPA_STATUS);

// how a Lipa API status reached us: the Lipa API's signed callback, or our own status check
const LIPA_SOURCE: Record<string, string> = {
  CALLBACK: 'Callback',
  STATUS_CHECK: 'Status check'
};

export const lipaSource = (code: string | null | undefined) => (code ? LIPA_SOURCE[code] ?? sentence(code) : '—');

// a KES activity's status in the Lipa API's feed: a completed one counts, a reversed one is taken back
const KES_STATUS: Record<string, Label> = {
  COMPLETED: { text: 'Completed', tone: 'ok' },
  REVERSED: { text: 'Reversed', tone: 'warn' },
  FAILED: { text: 'Failed', tone: 'bad' }
};

export const KES_STATUSES = Object.keys(KES_STATUS);
export const kesStatus = (code: string | null | undefined) => pick(KES_STATUS, code);

const KES_TYPE: Record<string, string> = {
  DEPOSIT: 'Deposit',
  PAYMENT: 'Payment'
};

export const KES_TYPES = Object.keys(KES_TYPE);
export const kesType = (code: string | null | undefined) => (code ? KES_TYPE[code] ?? sentence(code) : '—');

const PAYMENT_METHOD: Record<string, string> = {
  lipa: 'Lipa API',
  wallet: 'Wallet',
  mobile_money: 'M-Pesa'
};

export const paymentMethod = (code: string | null | undefined) => (code ? PAYMENT_METHOD[code] ?? sentence(code) : '—');

// a refund is owed, then entered by one admin, then paid once a second admin approves it (3.5 Refunds)
const REFUND_STATUS: Record<string, Label> = {
  owed: { text: 'Owed', tone: 'warn' },
  entered: { text: 'Entered', tone: 'warn' },
  paid: { text: 'Paid', tone: 'ok' }
};

export const refundStatus = (code: string | null | undefined) => pick(REFUND_STATUS, code);

// The refund types the Lipa API can owe, as the filter offers them; the last two below only exist from before D-039.
export const REFUND_TYPES = ['overpayment', 'window_lapsed', 'capacity_changed', 'stray_payment', 'amount_mismatch', 'retired_wallet'] as const;

// why each type is owed, in the brief's words (screen 11)
const REFUND_WHY: Record<string, string> = {
  overpayment: 'More than the amount due arrived. The extra is owed back.',
  window_lapsed: 'The USDT arrived after the quote ended.',
  capacity_changed: 'The USDT arrived, but the pool had no capacity left for the guarantee.',
  stray_payment: "The USDT arrived for a quote already replaced or paid, or while a claim paused the member's new guarantees.",
  amount_mismatch: 'Less than the amount due arrived, so it was never credited. The quote stays open.',
  retired_wallet: "The USDT went to a retired pool wallet after its watch ended, so it wasn't credited. It's owed back now a sweep has moved it to the current wallet.",
  payment_failed: 'A direct payment, from before the Lipa API, failed after part of it arrived.',
  blocks_payment: 'Paid in BLOCKS on a payment started before premiums were priced in USDT, so it never activated.'
};

export const refundWhy = (code: string | null | undefined) => (code ? REFUND_WHY[code] ?? sentence(code) : '—');

// A guaranteed loan is open until the lender reports it repaid or defaulted. A default's claim is verified against
// its documents, paid once claim_waiting_days have passed, then recovered or written off (3.5).
interface LoanState {
  status?: string;
  claimPaid?: string;
  /** an instalment claim's USDT still to pay (#208); absent for a claim paid in one payout */
  claimOutstanding?: string;
  defaultVerifiedAt?: string;
  recoveryClosedAt?: string;
  writtenOff?: boolean;
}

/** Whether an instalment claim still has something to pay (#208); "0" is nothing left. */
export const claimStillOwed = (l: { claimOutstanding?: string | null }) => Number(l.claimOutstanding ?? 0) > 0;

export function loanStatus(l: LoanState): Label {
  if (l.status === 'open') return { text: 'Open', tone: 'ok' };
  if (l.status === 'repaid') return { text: 'Repaid', tone: 'neutral' };
  if (l.status !== 'defaulted') return pick({}, l.status);
  if (!l.claimPaid) return l.defaultVerifiedAt ? { text: 'Claim waiting', tone: 'bad' } : { text: 'Default, not verified', tone: 'bad' };
  if (l.writtenOff) return { text: 'Written off', tone: 'neutral' };
  if (claimStillOwed(l)) return { text: 'Claim being paid in instalments', tone: 'warn' };
  return l.recoveryClosedAt ? { text: 'Recovered', tone: 'ok' } : { text: 'Claim paid, recovering', tone: 'warn' };
}

// what each step waiting on a loan, or done on it, is called
const STEP: Record<string, string> = {
  repayment: 'Repaid in full',
  default: 'Default reported',
  reversal: 'Default reversed',
  payout: 'Claim paid',
  write_off: 'Written off'
};

export const stepName = (code: string | null | undefined) => (code ? STEP[code] ?? sentence(code) : '—');

// how a guaranteed loan is repaid (#208): monthly unless the lender says otherwise
const REPAYMENT_FREQUENCY: Record<string, string> = { monthly: 'Monthly', weekly: 'Weekly', bullet: 'In one payment at the end (bullet)' };

export const REPAYMENT_FREQUENCIES = Object.keys(REPAYMENT_FREQUENCY);
export const repaymentFrequency = (code: string | null | undefined) => (code ? REPAYMENT_FREQUENCY[code] ?? sentence(code) : 'Monthly');

// a claim's instalment, fixed when its default is approved (#208)
const INSTALMENT_STATUS: Record<string, Label> = {
  unpaid: { text: 'Unpaid', tone: 'warn' },
  paid: { text: 'Paid', tone: 'ok' },
  cancelled: { text: 'Cancelled', tone: 'neutral' }
};

export const instalmentStatus = (code: string | null | undefined) => pick(INSTALMENT_STATUS, code);

const STEP_STATUS: Record<string, Label> = {
  pending: { text: 'Waiting for approval', tone: 'warn' },
  approved: { text: 'Approved', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

export const stepStatus = (code: string | null | undefined) => pick(STEP_STATUS, code);

// a member's loan, on-chain or guaranteed, as it stands against its due date and grace period
const MEMBER_LOAN_STATUS: Record<string, Label> = {
  open: { text: 'Open', tone: 'ok' },
  overdue: { text: 'Overdue', tone: 'warn' },
  defaulted: { text: 'Defaulted', tone: 'bad' },
  repaid: { text: 'Repaid', tone: 'neutral' },
  repaid_late: { text: 'Repaid late', tone: 'warn' },
  repaid_after_default: { text: 'Repaid after default', tone: 'bad' },
  repaid_date_unknown: { text: 'Repaid, date not known yet', tone: 'neutral' },
  liquidated: { text: 'Closed by selling its collateral', tone: 'warn' }
};

// why an on-chain loan counts in none of the Trust Score's loan metrics
const LOAN_NOT_COUNTED: Record<string, string> = {
  no_due_date: 'It has no due date.',
  below_min_amount: 'The amount borrowed is below the minimum loan amount.',
  below_min_length: 'It is shorter than the minimum loan length.',
  amount_not_read: 'The amount borrowed has not been read yet.'
};

export const loanNotCountedReason = (code: string | null | undefined) => LOAN_NOT_COUNTED[code ?? ''] ?? 'It does not qualify for the Trust Score.';

/** Every status a member's loan can have, for the filter. */
export const MEMBER_LOAN_STATUSES = Object.keys(MEMBER_LOAN_STATUS);

export const memberLoanStatus = (code: string | null | undefined) => pick(MEMBER_LOAN_STATUS, code);

export const loanSource = (code: string | null | undefined) => (code === 'guaranteed' ? 'Guaranteed' : code === 'lipa_onchain' ? 'Lipa API' : sentence(code ?? '—'));

/** How a guaranteed loan reached the pool (#169): sent by the lender's own system, or entered by an admin. */
export const loanRecordedVia = (code: string | null | undefined) => (code === 'lender_api' ? "Sent by the lender's system" : code === 'admin' ? 'Entered by an admin' : '—');

// extra liquidity: a movement counts toward Liquid Funds only once a second admin approves it (3.4.3)
export const movementStatus = stepStatus;

// an admin's account has a member's statuses
export const adminStatus = memberStatus;

export const movementType = (code: string | null | undefined) => (code === 'top_up' ? 'Into Liquid Funds' : code === 'withdrawal' ? 'Out of Liquid Funds' : sentence(code ?? '—'));

// a pool wallet is proposed, then current once approved, and retired when the next one is approved (BlockCoop #68)
const WALLET_STATUS: Record<string, Label> = {
  proposed: { text: 'Waiting for approval', tone: 'warn' },
  current: { text: 'Current', tone: 'ok' },
  retired: { text: 'Retired', tone: 'neutral' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

export const walletStatus = (code: string | null | undefined) => pick(WALLET_STATUS, code);

// a sweep of a retired wallet is recorded by one admin and approved by a second (#142 E1)
const SWEEP_STATUS: Record<string, Label> = {
  pending: { text: 'Waiting for approval', tone: 'warn' },
  approved: { text: 'Approved', tone: 'ok' },
  rejected: { text: 'Rejected', tone: 'bad' }
};

export const sweepStatus = (code: string | null | undefined) => pick(SWEEP_STATUS, code);

// USDT paid to a retired wallet after its watch ended waits for a sweep, then is owed back (R-43)
const LATE_STATUS: Record<string, Label> = {
  waiting: { text: 'Waiting for a sweep', tone: 'warn' },
  refund_owed: { text: 'Refund owed', tone: 'neutral' }
};

export const lateStatus = (code: string | null | undefined) => pick(LATE_STATUS, code);

// reconciliation (#142 E2): whether a record and the transfers read on-chain agree
const MATCH_STATUS: Record<string, Label> = {
  matched: { text: 'Matched', tone: 'ok' },
  missing_on_chain: { text: 'Missing on-chain', tone: 'bad' },
  no_record: { text: 'No record', tone: 'warn' }
};

export const matchStatus = (code: string | null | undefined) => pick(MATCH_STATUS, code);

const MATCH_KIND: Record<string, string> = {
  premium: 'Premium',
  late_payment: 'Late payment',
  sweep: 'Sweep',
  transfer: 'Transfer'
};

export const matchKind = (code: string | null | undefined) => (code ? (MATCH_KIND[code] ?? code) : '—');

// what last recalculated the Correction Factor
const FACTOR_TRIGGER: Record<string, string> = {
  scheduled: 'Scheduled recalculation',
  change: 'A pool total moved',
  parameter: 'A pool setting changed',
  valuation: 'Prices changed'
};

export const factorTrigger = (code: string | null | undefined) => (code ? FACTOR_TRIGGER[code] ?? sentence(code) : '—');

// a pool setting's change: one that applies at once is applied as it's made; any other waits for a second admin
const CHANGE_STATUS: Record<string, Label> = {
  ...STEP_STATUS,
  applied: { text: 'Applied at once', tone: 'ok' }
};

export const changeStatus = (code: string | null | undefined) => pick(CHANGE_STATUS, code);

// Pool alerts (#67): how serious each is, and whether it's open, acknowledged by an admin with a note, or cleared.
const ALERT_LEVEL: Record<string, Label> = {
  CRITICAL: { text: 'Critical', tone: 'bad' },
  WARNING: { text: 'Warning', tone: 'warn' },
  INFO: { text: 'Info', tone: 'neutral' }
};

export const alertLevel = (code: string | null | undefined) => pick(ALERT_LEVEL, code);

export const ALERT_LEVELS = ['CRITICAL', 'WARNING', 'INFO'] as const;

const ALERT_STATUS: Record<string, Label> = {
  OPEN: { text: 'Open', tone: 'bad' },
  ACKNOWLEDGED: { text: 'Acknowledged', tone: 'warn' },
  RESOLVED: { text: 'Resolved', tone: 'ok' }
};

export const alertStatus = (code: string | null | undefined) => pick(ALERT_STATUS, code);

// what raised each alert; the last three are from before the Lipa API (D-039) and only show on old alerts
const ALERT_TYPE: Record<string, string> = {
  LIPA_PAYMENT_REFUSED: 'Lipa payment refused',
  DIRECT_PAYMENT_UNSETTLED: 'Direct payment not settled',
  KES_RATE_STALE: 'KES rate out of date',
  BLOCKS_PRICE_STALE: 'BLOCKS price out of date',
  VALUATION_FAILED: 'Revaluing backing failed',
  BOOK_RATIO_BELOW_TARGET: 'Book ratio below target',
  POOL_WALLET_CHANGED: 'Pool wallet changed',
  RETIRED_WALLET_PAYMENT: 'Payment to a retired wallet',
  REFUND_VOLUME: 'Many refunds',
  REFUND_HELD_TOO_LONG: 'Refunds owed too long',
  ONCHAIN_READER_FAILING: 'On-chain reader failing',
  MOBILE_MONEY_PAUSED: 'Mobile money paused',
  PAYBILL_MISMATCH: 'Paybill mismatch',
  MPESA_REFUND_FAILED: 'M-Pesa refund failed',
  RESERVE_SHORTFALL: 'Liquid Funds below the reserve',
  BACKUP_MISSING: 'Database backup missing'
};

export const ALERT_TYPES = Object.keys(ALERT_TYPE);

// what an activity record says happened; the last six are read on-chain, never imported (BlockCoop D-017, D-019)
const FACT_TYPE: Record<string, string> = {
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
  LOAN_DISBURSED: 'Loan paid out',
  LOAN_REPAYMENT: 'Loan repayment',
  BLOCKS_STAKED: 'BLOCKS staked',
  BLOCKS_UNSTAKED: 'BLOCKS unstaked',
  BLOCKS_LOCKED: 'BLOCKS locked',
  BLOCKS_UNLOCKED: 'BLOCKS unlocked',
  LIPA_PAYMENT: 'Lipa payment in BLOCKS',
  LIPA_TOKEN_PAYMENT: 'Lipa payment in USDT',
  LIPA_BUY: 'BLOCKS bought through Lipa',
  LIPA_LOCK: 'Lipa savings lock'
};

export const FACT_TYPES = Object.keys(FACT_TYPE);

/** The types a CSV file may hold. */
export const IMPORTABLE_FACT_TYPES = FACT_TYPES.slice(0, 6);

export const factType = (code: string | null | undefined) => (code ? FACT_TYPE[code] ?? sentence(code) : '—');

const FACT_VIA: Record<string, string> = { API: 'Service key', CSV: 'CSV import', SEED: 'Seed data', ONCHAIN: 'On-chain' };

/** How an activity record reached the GP API. */
export const factVia = (code: string | null | undefined) => (code ? FACT_VIA[code] ?? sentence(code) : '—');

export const alertType = (code: string | null | undefined) => (code ? ALERT_TYPE[code] ?? sentence(code) : '—');

// the figures an alert carries, by their key in its details
const ALERT_DETAIL: Record<string, string> = {
  quoteId: 'Quote',
  guaranteeId: 'Guarantee',
  paymentId: 'Payment ID',
  txHash: 'Transaction',
  reason: 'Why it was refused',
  amountAsked: 'Amount asked',
  paymentReference: 'Payment reference',
  rateSource: 'Rate from',
  rateUpdatedAt: 'Rate last updated',
  maxAgeHours: 'Oldest allowed, hours',
  usdtPerBlocks: 'Last BLOCKS price, USDT',
  blocksReadAt: 'BLOCKS price read',
  error: 'Error',
  lockMisses: 'Locks not read',
  bookRatio: 'Book ratio',
  target: 'Target',
  totalPremiumUsdt: 'Premiums, USDT',
  totalExpectedLossUsdt: 'Expected loss, USDT',
  checkedAt: 'Checked',
  previous: 'Previous wallet',
  previousWatchedUntil: 'Previous wallet watched until',
  proposedBy: 'Proposed by',
  approvedBy: 'Approved by',
  threshold: 'Threshold',
  wallet: 'Wallet',
  reference: 'Reference',
  arrivedAt: 'Arrived',
  watchedUntil: 'Watched until',
  refunds: 'Refunds',
  windowHours: 'Within, hours',
  heldHours: 'Owed for more than, hours',
  oldestRefundId: 'Oldest refund',
  oldestSince: 'Oldest owed since',
  reader: 'Reader',
  failedMembers: 'Members failed last run',
  runsInARow: 'Runs failed in a row',
  liquidFunds: 'Liquid Funds, USDT',
  requiredReserve: 'Required reserve, USDT',
  claimInstalmentsDue: 'Claim instalments due, USDT',
  expectedDefaults: 'Expected defaults, USDT',
  investableSurplus: 'Investable surplus, USDT',
  shortfall: 'Short by, USDT',
  windowDays: 'Window, days',
  movementId: 'Movement',
  amount: 'Amount, USDT'
};

/** A detail's name: `amountAsked` → "Amount asked", for one the table doesn't know too. */
export const alertDetail = (key: string) => ALERT_DETAIL[key] ?? sentence(key.replace(/([a-z0-9])([A-Z])/g, '$1_$2'));

const KEY_STATUS: Record<string, Label> = {
  active: { text: 'In use', tone: 'ok' },
  rotated: { text: 'Rotated', tone: 'neutral' },
  revoked: { text: 'Revoked', tone: 'bad' }
};

/** A service key: in use, or revoked by hand or by rotating it. */
export const keyStatus = (code: string | null | undefined) => pick(KEY_STATUS, code);

const SCOPE: Record<string, string> = { 'facts:write': 'Send activity records', 'facts:read': 'Read activity records', 'loans:write': "Send a lender's new loans", 'quotes:read': 'Read quotes', 'members:lookup': 'Look up members' };

export const scopeLabel = (code: string | null | undefined) => (code ? SCOPE[code] ?? code : '—');

// what waits in the approvals inbox (BlockCoop's approvals inbox, #142 B3)
const APPROVAL_KIND: Record<string, string> = {
  guarantee_close: 'Guarantee close',
  loan_step: 'Loan report or claim step',
  default_verification: 'Default to verify',
  loan_recovery: 'Recovery',
  refund_payout: 'Refund payout',
  liquidity_adjustment: 'Extra liquidity',
  pool_wallet: 'New pool wallet',
  pool_wallet_sweep: 'Sweep of a retired wallet',
  parameter_change: 'Setting change',
  parameter_change_set: 'Setting changes, together',
  backing_change: 'Backing change',
  investments_nav: 'Investments NAV',
  contract_change: 'Contract address change'
};

export const APPROVAL_KINDS = Object.keys(APPROVAL_KIND);
export const approvalKind = (code: string | null | undefined) => (code ? APPROVAL_KIND[code] ?? sentence(code) : '—');

// the contracts and wallets on the Contracts page, where only their key is known
const CONTRACT: Record<string, string> = {
  lipa_savings_lock: 'Lipa savings',
  vesting_vault_v1: 'Vault V1',
  vesting_vault_v2: 'Vault V2',
  usdt_vault: 'Savings vault',
  lp_pair: 'PancakeSwap USDT/BLOCKS',
  blocks_token: 'BLOCKS token',
  usdt_token: 'USDT token',
  pancake_factory: 'PancakeSwap factory',
  operating_fee_wallet: 'Operating fee wallet',
  lipa_swap_executor: 'Lipa payment contract',
  lipa_relayer: 'Lipa relayer',
  lipa_buy_wallet: 'Lipa buy wallet',
  lipa_loan_manager: 'Lipa loans',
  lipa_term_manager: 'Lipa term loans',
  lipa_borrowing_manager: 'Lipa loans (previous)'
};

export const contractName = (key: string | null | undefined) => (key ? CONTRACT[key] ?? sentence(key) : '—');

// a community, organisation or school's type (BlockCoop D-043)
const ENTRY_TYPE: Record<string, string> = {
  SACCO: 'SACCO',
  CHAMA: 'Chama',
  CHURCH: 'Church',
  ASSOCIATION: 'Association',
  PROFESSIONAL_BODY: 'Professional body',
  INVESTMENT_GROUP: 'Investment group',
  SOCIAL_GROUP: 'Social group',
  BUSINESS_NETWORK: 'Business network',
  EMPLOYER: 'Employer',
  BUSINESS: 'Own business',
  SECONDARY: 'Secondary school',
  COLLEGE: 'College',
  UNIVERSITY: 'University'
};

export const entryType = (code: string | null | undefined) => (code ? ENTRY_TYPE[code] ?? sentence(code) : '—');

// a member's request for a missing community, organisation or school
const LIST_REQUEST_STATUS: Record<string, Label> = {
  PENDING: { text: 'Waiting', tone: 'warn' },
  APPROVED: { text: 'Approved', tone: 'ok' },
  REJECTED: { text: 'Rejected', tone: 'bad' },
  WITHDRAWN: { text: 'Withdrawn', tone: 'neutral' }
};

export const listRequestStatus = (code: string | null | undefined) => pick(LIST_REQUEST_STATUS, code);

// Pool Size is the Pool NAV, the pool's own money: Liquid Funds + Investments NAV − what the pool owes. A quote divides
// its amount by the available capacity, MAX(the money the pool can guarantee − outstanding guarantees, 0). Quotes and
// guarantees keep the values they were priced with, so older ones show the members' Total Backing they used, which was right at the time.
export const POOL_SIZE = 'Pool size (Pool NAV)';
export const AVAILABLE_CAPACITY = 'Available capacity (money we can guarantee − outstanding)';
/** On a quote priced while a share of the Pool NAV was the limit. */
export const AVAILABLE_CAPACITY_THEN = 'Available capacity (Pool NAV × limit − outstanding)';
export const LIQUIDITY_RATIO_HELP = 'Liquidity ratio = Liquid Funds ÷ Pool NAV';
// the Pool NAV can't be worked out, or is 0: the backend gives Pool Size 0 and LR falls back to the setting
export const NO_POOL_NAV = 'No Pool NAV now, or it is 0';
/** Whether the liquidity ratio fell back for want of a Pool NAV, rather than for want of Liquid Funds data. */
export const noPoolNav = (i: { poolSize?: string; liquidityRatio?: { fallback?: boolean } }) =>
  Boolean(i.liquidityRatio?.fallback) && Number(i.poolSize) === 0;
export const PRICED_POOL_NOTE =
  'Pool size and available capacity are as this was priced. Quotes priced before Pool Size became the Pool NAV keep the members’ Total Backing they used. The multiplier is how many times its money, Liquid Funds less claims waiting to be paid, the pool could guarantee then.';
