import { formatNumber } from './format';
import { sentence } from './labels';

// The pool settings screen (screen 14): how its settings are grouped, shown and entered. The backend holds each
// setting's description and rules and checks every value; the portal only groups them and catches what's plainly
// not a number.

/**
 * A Trust Score metric: its name, its weight within its pillar out of 100, and the setting that holds that weight
 * (TrustScoreFormulas.Metric). `weight` is the default until the setting is read.
 */
export interface Metric {
  name: string;
  weight: number;
  key?: string;
}

/** One setting of a part, named by what it sets; `label` replaces its readable name where the part needs it. */
export interface SettingItem {
  key: string;
  label?: string;
}

/**
 * A part of a group, opened in the side panel with only its own settings. A Trust Score pillar's metrics are only in
 * its weights table; its settings are listed below it, one row each.
 */
export interface SettingPart {
  title: string;
  metrics?: readonly Metric[];
  /** how the metrics with nothing to set are scored, shown with the metrics */
  rules?: string;
  items: readonly SettingItem[];
  /** opened in a wider side panel, for a part with a table */
  wide?: boolean;
}

export interface SettingGroup {
  title: string;
  keys: readonly string[];
  /** a group opened by its parts (Trust Score, Maximum Guarantee); `keys` is then every part's keys */
  parts?: readonly SettingPart[];
}

// A readable name for every pool setting the backend holds, shown above its key in small grey text. A key the portal
// doesn't know yet still reads as a name, from its key: settingName('new_cap_days') is "New cap days".
export const SETTING_NAMES: Readonly<Record<string, string>> = {
  active_weeks_min_deposit_usdt: 'Smallest deposit for an active week (USDT)',
  active_weeks_min_lock_blocks: 'Smallest lock for an active week (BLOCKS)',
  active_weeks_min_payment_blocks: 'Smallest BLOCKS payment for an active week (BLOCKS)',
  active_weeks_min_payment_usdt: 'Smallest USDT payment for an active week (USDT)',
  active_weeks_period_days: 'Active weeks period (days)',
  activity_multiplier_min_payment_blocks: 'Smallest qualified BLOCKS payment (BLOCKS)',
  activity_multiplier_min_payment_usdt: 'Smallest qualified USDT payment (USDT)',
  alert_reader_failures: 'On-chain reader failures before an alert',
  alert_refund_count: 'Refunds before an alert',
  alert_refund_held_hours: 'Hours a refund may stay owed',
  alert_refund_window_hours: 'Refund alert window (hours)',
  anv_network_share: 'Network share',
  anv_worth_multiplier: 'Individual Worth multiplier',
  base_default_rate: 'Base Default Rate',
  base_default_rate_calculated: 'Use the calculated Base Default Rate',
  benchmark_account_age_days: 'Account age benchmark (days)',
  benchmark_active_weeks: 'Active weeks benchmark',
  benchmark_blocks_staked: 'BLOCKS staked benchmark',
  benchmark_deposit_count: 'Deposit transactions benchmark',
  benchmark_deposit_volume: 'Deposit volume benchmark',
  benchmark_loans_taken: 'Loans taken benchmark',
  benchmark_lock_weeks: 'Locked savings frequency benchmark',
  benchmark_longevity_days: 'Relationship longevity benchmark (days)',
  benchmark_lp_held: 'LP held benchmark',
  benchmark_network_size: 'Network size benchmark',
  benchmark_network_value: 'Network value benchmark',
  blocks_haircut: 'Locked BLOCKS haircut',
  blocks_price_average_hours: 'BLOCKS price averaging (hours)',
  book_ratio_alert_level: 'Book ratio alert level',
  buffer_multiplier_floor: 'Buffer multiplier floor',
  ceiling_recalc_backing_change: 'Total Backing change that recalculates ceilings',
  ceiling_recalc_network_value_change: 'Total Network Value change that recalculates ceilings',
  ceiling_recalc_outstanding_change: 'Total Outstanding change that recalculates ceilings',
  ceiling_snapshot_change: 'Ceiling change that keeps a history entry',
  claim_grace_days: 'Claim grace period (days)',
  claim_waiting_days: 'Claim waiting period (days)',
  connection_requests_per_day: 'Connection requests per day',
  deposit_count_min_usdt: 'Smallest deposit for deposit transactions (USDT)',
  deposit_count_period_days: 'Deposit transactions period (days)',
  deposit_volume_min_usdt: 'Smallest deposit for deposit volume (USDT)',
  deposit_volume_period_days: 'Deposit volume period (days)',
  factor_refresh_seconds: 'Correction Factor refresh (seconds)',
  interaction_lookback_days: 'Transfer suggestion window (days)',
  interaction_min_usdt: 'Smallest transfer that suggests (USDT)',
  invite_max_unused: 'Most unused invites',
  invite_token_ttl_hours: 'Invite link lifetime (hours)',
  kes_deposit_haircut: 'KES deposit haircut',
  liquid_funds_blocks_haircut: 'Liquid Funds BLOCKS haircut',
  liquidity_ratio: 'Liquidity Ratio',
  liquidity_ratio_calculated: 'Use the calculated Liquidity Ratio',
  list_requests_pending_max: 'Most waiting list requests',
  kyc_verified_needs_basic_information: 'Basic information needed for verified status',
  kyc_verified_needs_identity: 'Identity verification needed for verified status',
  kyc_verified_needs_contact: 'Contact verification needed for verified status',
  kyc_verified_needs_residence: 'Residence verification needed for verified status',
  kyc_verified_needs_tax_and_income: 'Tax and income verification needed for verified status',
  kyc_verified_needs_next_of_kin: 'Next of kin verification needed for verified status',
  lock_weeks_min_blocks: 'Smallest lock for locked savings frequency (BLOCKS)',
  lock_weeks_period_days: 'Locked savings frequency period (days)',
  lp_average_days: 'LP averaging period (days)',
  lp_haircut: 'LP haircut',
  max_activity_bonus: 'Maximum Activity Bonus',
  max_guarantee_decimals: 'Maximum Guarantee decimal places',
  max_tenure_months: 'Longest tenure (months)',
  metric_weight_account_age: 'Account age weight',
  metric_weight_active_weeks: 'Active weeks weight',
  metric_weight_basic_information: 'Basic information weight',
  metric_weight_blocks_staked: 'BLOCKS staked weight',
  metric_weight_contact_verified: 'Contact verification weight',
  metric_weight_defaults: 'Defaults weight',
  metric_weight_deposit_transactions: 'Deposit transactions weight',
  metric_weight_deposit_volume: 'Deposit volume weight',
  metric_weight_external_credit: 'External credit weight',
  metric_weight_identity_verified: 'Identity verification weight',
  metric_weight_loans_repaid_on_time: 'Repaid on time weight',
  metric_weight_loans_taken: 'Loans taken weight',
  metric_weight_locked_savings_frequency: 'Locked savings frequency weight',
  metric_weight_lp_held: 'LP held weight',
  metric_weight_network_size: 'Network size weight',
  metric_weight_network_value: 'Network value weight',
  metric_weight_next_of_kin_verified: 'Next of kin verification weight',
  metric_weight_relationship_longevity: 'Relationship longevity weight',
  metric_weight_residence_verified: 'Residence verification weight',
  metric_weight_tax_and_income_verified: 'Tax and income verification weight',
  min_loan_amount_usdt: 'Minimum loan amount (USDT)',
  min_loan_length_days: 'Minimum loan length (days)',
  min_tenure_months: 'Shortest tenure (months)',
  network_default_bands: 'Band table version',
  network_default_fade_months: 'Network default fade (months)',
  network_default_max_points_per_default: 'Most points per default',
  network_default_total_cap: 'Most points from all defaults',
  network_default_weight_connection: 'Connection penalty weight',
  network_default_weight_mutual_trust: 'Mutual Trust penalty weight',
  network_default_weight_referral: 'Referral penalty weight',
  network_default_weight_trust: 'Trust penalty weight',
  no_history_score_defaults: 'Defaults score with no loan history',
  no_history_score_external_credit: 'External credit score with no credit history',
  no_history_score_repaid_on_time: 'Repaid on time score with no loans due',
  operating_fee_max_usd: 'Largest operating fee (USDT)',
  operating_fee_min_usd: 'Smallest operating fee (USDT)',
  operating_fee_rate: 'Operating fee rate',
  pillar_weight_activity: 'Activity pillar weight',
  pillar_weight_financial: 'Financial pillar weight',
  pillar_weight_identity: 'Identity pillar weight',
  pillar_weight_relationship: 'Relationship pillar weight',
  pool_wallet_watch_days: 'Retired wallet watch period (days)',
  qualified_txn_period_days: 'Qualified transaction period (days)',
  quote_validity_seconds: 'Quote validity (seconds)',
  pool_safety_factor: 'Safety factor',
  recovery_rate: 'Recovery Rate',
  recovery_rate_calculated: 'Use the calculated Recovery Rate',
  relationship_warning_days: 'New relationship warning (days)',
  reserve_window_days: 'Liquid reserve window (days)',
  suggestion_active_days: 'Suggest members active within (days)',
  suggestion_list_size: 'Suggestions kept per member',
  target_qualified_transactions: 'Target qualified transactions',
  target_utilization: "Utilization Threshold (members' backing)",
  tenure_step_months: 'Tenure step (months)',
  valuation_blocks_price_change: 'BLOCKS price change that revalues members',
  valuation_kes_rate_change: 'KES rate change that revalues members',
  vault_savings_haircut: 'Vault savings haircut',
  weight_connection: 'Connection weight',
  weight_connection_pending: 'Pending Connection weight',
  weight_connection_rejected: 'Rejected Connection weight',
  weight_mutual_trust: 'Mutual Trust weight',
  weight_mutual_trust_pending: 'Pending Mutual Trust weight',
  weight_mutual_trust_rejected: 'Rejected Mutual Trust weight',
  weight_referral: 'Referral weight',
  weight_referral_pending: 'Pending Referral weight',
  weight_referral_rejected: 'Rejected Referral weight',
  weight_trust: 'Trust weight',
  weight_trust_pending: 'Pending Trust weight',
  weight_trust_rejected: 'Rejected Trust weight'
};

/** The settings no longer in use, by name: only their history is left, listed in the History tab. */
export const RETIRED_SETTING_NAMES: Readonly<Record<string, string>> = {
  activity_period_days: 'Activity period (days)',
  benchmark_tenure_months: 'Benchmark tenure (months)',
  book_ratio_target: 'Book ratio target',
  ceiling_recalc_change: 'Change that recalculates ceilings',
  deposit_period_days: 'Deposit period (days)',
  kyc_verified_min_points: 'Minimum KYC score that counted as verified',
  metric_weight_kyc_verified: 'KYC verified weight',
  metric_weight_phone_verified: 'Phone verified weight',
  metric_weight_proof_of_address: 'Proof of address weight',
  min_deposit_usdt: 'Smallest deposit (USDT)',
  min_lock_blocks: 'Smallest savings lock (BLOCKS)',
  min_qualified_txn_blocks: 'Smallest qualified payment (BLOCKS)',
  min_qualified_txn_usdt: 'Smallest qualified payment (USDT)',
  network_default_points_0_20: 'Network default points, 0 to 20%',
  network_default_points_20_40: 'Network default points, 20 to 40%',
  network_default_points_40_60: 'Network default points, 40 to 60%',
  network_default_points_60_80: 'Network default points, 60 to 80%',
  network_default_points_80_100: 'Network default points, 80 to 100%',
  no_history_score: 'Score with no history',
  pool_utilization_limit: 'Pool utilization limit',
  refund_capacity_changed_auto: 'Automatic refund when capacity changed',
  refund_capacity_changed_max_kes: 'Largest automatic refund when capacity changed (KES)',
  refund_overpayment_auto: 'Automatic refund of an overpayment',
  refund_overpayment_max_kes: 'Largest automatic refund of an overpayment (KES)',
  refund_payment_failed_auto: 'Automatic refund of a failed payment',
  refund_payment_failed_max_kes: 'Largest automatic refund of a failed payment (KES)',
  refund_stray_payment_auto: 'Automatic refund of an unmatched payment',
  refund_stray_payment_max_kes: 'Largest automatic refund of an unmatched payment (KES)',
  refund_window_lapsed_auto: 'Automatic refund of a late payment',
  refund_window_lapsed_max_kes: 'Largest automatic refund of a late payment (KES)',
  valuation_price_change: 'Price change that revalues members'
};

/** A setting's readable name: "Network share" for anv_network_share; an unknown key reads from its key, never blank. */
export function settingName(key: string | null | undefined): string {
  if (!key) return '—';
  return SETTING_NAMES[key] ?? RETIRED_SETTING_NAMES[key] ?? sentence(key);
}

/** A metric with its default weight and the setting holding its weight: m('Defaults', 30, 'defaults'). */
const m = (name: string, weight: number, metric: string): Metric => ({ name, weight, key: `metric_weight_${metric}` });
const plainKeys = (...keys: string[]): SettingItem[] => keys.map((key) => ({ key }));
const named = (key: string, label: string): SettingItem => ({ key, label });

export const PILLAR_WEIGHTS: readonly string[] = ['pillar_weight_identity', 'pillar_weight_relationship', 'pillar_weight_activity', 'pillar_weight_financial'];

// The network default penalty (#268): the band table, changed only as a whole through its own change set; its key holds
// the table's version, so it's never picked or edited as a value. Then the penalty's own weight for each voucher tier
// (separate from the Relationship weights) and the three limits.
export const NETWORK_DEFAULT = 'Network default penalty';
export const NETWORK_DEFAULT_BANDS = 'network_default_bands';
export const NETWORK_DEFAULT_WEIGHTS: readonly string[] = ['network_default_weight_mutual_trust', 'network_default_weight_trust', 'network_default_weight_connection', 'network_default_weight_referral'];
export const NETWORK_DEFAULT_LIMITS: readonly string[] = ['network_default_max_points_per_default', 'network_default_total_cap', 'network_default_fade_months'];

// The Trust Score by pillar (BlockCoop 3.2.3 to 3.2.6): every metric with its weight, shown only in the pillar's
// weights table, and below it each setting on its own row, next to the settings of the same metric. A pillar's weights
// total 100, so they change together. The Identity stages score all or
// nothing, so they have only a weight, and a choice of whether a member needs them to be verified.
export const TRUST_SCORE_PARTS: readonly SettingPart[] = [
  { title: 'Pillar weights', items: plainKeys(...PILLAR_WEIGHTS) },
  {
    title: 'Identity',
    metrics: [
      m('Basic information', 10, 'basic_information'),
      m('Identity verification', 25, 'identity_verified'),
      m('Contact verification', 15, 'contact_verified'),
      m('Residence verification', 15, 'residence_verified'),
      m('Tax and income verification', 15, 'tax_and_income_verified'),
      m('Next of kin verification', 10, 'next_of_kin_verified'),
      m('Account age', 10, 'account_age')
    ],
    rules: 'Basic information scores 100 when the member has given it. Each verification scores 100 when it is verified. Until then a stage scores 0, never a part of its share. Account age grows to 100 over the number of days set below.',
    items: [
      named('kyc_verified_needs_basic_information', 'Basic information'),
      named('kyc_verified_needs_identity', 'Identity verification'),
      named('kyc_verified_needs_contact', 'Contact verification'),
      named('kyc_verified_needs_residence', 'Residence verification'),
      named('kyc_verified_needs_tax_and_income', 'Tax and income verification'),
      named('kyc_verified_needs_next_of_kin', 'Next of kin verification'),
      { key: 'benchmark_account_age_days' }
    ]
  },
  {
    title: 'Relationship',
    metrics: [m('Network size', 35, 'network_size'), m('Relationship longevity', 25, 'relationship_longevity'), m('Network value', 40, 'network_value')],
    items: plainKeys('benchmark_network_size', 'benchmark_longevity_days', 'benchmark_network_value')
  },
  {
    title: 'Activity',
    metrics: [
      m('Deposit transactions', 20, 'deposit_transactions'),
      m('Deposit volume', 20, 'deposit_volume'),
      m('Locked savings frequency', 20, 'locked_savings_frequency'),
      m('Active weeks', 15, 'active_weeks'),
      m('BLOCKS staked', 15, 'blocks_staked'),
      m('LP held', 10, 'lp_held')
    ],
    items: plainKeys(
      'benchmark_deposit_count',
      'deposit_count_period_days',
      'deposit_count_min_usdt',
      'benchmark_deposit_volume',
      'deposit_volume_period_days',
      'deposit_volume_min_usdt',
      'benchmark_lock_weeks',
      'lock_weeks_period_days',
      'lock_weeks_min_blocks',
      'benchmark_active_weeks',
      'active_weeks_period_days',
      'active_weeks_min_deposit_usdt',
      'active_weeks_min_lock_blocks',
      'active_weeks_min_payment_blocks',
      'active_weeks_min_payment_usdt',
      'benchmark_blocks_staked',
      'benchmark_lp_held',
      'lp_average_days'
    )
  },
  {
    title: 'Financial',
    metrics: [m('Loans taken', 10, 'loans_taken'), m('Repaid on time', 40, 'loans_repaid_on_time'), m('Defaults', 30, 'defaults'), m('External credit', 20, 'external_credit')],
    items: plainKeys('benchmark_loans_taken', 'min_loan_amount_usdt', 'min_loan_length_days', 'no_history_score_repaid_on_time', 'no_history_score_defaults', 'no_history_score_external_credit')
  },
  {
    title: NETWORK_DEFAULT,
    wide: true,
    items: [
      named(NETWORK_DEFAULT_BANDS, 'Band table'),
      named('network_default_weight_mutual_trust', 'Mutual Trust'),
      named('network_default_weight_trust', 'Trust'),
      named('network_default_weight_connection', 'Connection'),
      named('network_default_weight_referral', 'Referral'),
      named('network_default_max_points_per_default', 'Most points per default'),
      named('network_default_total_cap', 'Most points from all defaults'),
      named('network_default_fade_months', 'Fade months')
    ]
  }
];

/** What a setting's value is counted in, and one plain line saying what it does, worked out from its value. */
export interface SettingDetail {
  unit: (value: number) => string;
  help: (value: number) => string;
}

const n = (v: number) => formatNumber(v);
const half = (v: number) => formatNumber(Math.round((v / 2) * 1e6) / 1e6);
const plural = (one: string, many = `${one}s`) => (v: number) => (v === 1 ? one : many);
const days = plural('day');
const hours = plural('hour');
const weeks = (v: number) => `${n(Math.floor(v / 7))} calendar weeks`;
const fixed = (unit: string) => () => unit;
const benchmarkHelp = (what: string, unit: (v: number) => string) => (v: number) => `${what} for a full score. ${half(v)} ${unit(v / 2)} scores half.`;
// rounded to 4 decimals of a percent, so a float such as 0.07 × 100 reads 7%, not 7.000000000000001%
const share = (v: number) => `${formatNumber(Math.round(v * 1e6) / 1e4)}%`;

const needed = (stage: string): SettingDetail => ({
  unit: fixed(''),
  help: (v) => `${v ? `A member shows as verified only once ${stage} is complete.` : `A member can show as verified without ${stage}.`}`
});

// Each Trust Score setting, and the split settings outside it, with its unit and one line of help. A setting not here
// shows its description from the backend instead.
export const SETTING_DETAILS: Readonly<Record<string, SettingDetail>> = {
  pillar_weight_identity: { unit: fixed('of 1'), help: (v) => `Identity is ${share(v)} of the Trust Score. The four pillar weights total 1.` },
  pillar_weight_relationship: { unit: fixed('of 1'), help: (v) => `Relationship is ${share(v)} of the Trust Score. The four pillar weights total 1.` },
  pillar_weight_activity: { unit: fixed('of 1'), help: (v) => `Activity is ${share(v)} of the Trust Score. The four pillar weights total 1.` },
  pillar_weight_financial: { unit: fixed('of 1'), help: (v) => `Financial is ${share(v)} of the Trust Score. The four pillar weights total 1.` },
  kyc_verified_needs_basic_information: needed('basic information'),
  kyc_verified_needs_identity: needed('identity verification'),
  kyc_verified_needs_contact: needed('contact verification'),
  kyc_verified_needs_residence: needed('residence verification'),
  kyc_verified_needs_tax_and_income: needed('tax and income verification'),
  kyc_verified_needs_next_of_kin: needed('next of kin verification'),
  benchmark_account_age_days: { unit: days, help: benchmarkHelp('Days since the email was confirmed', days) },
  benchmark_network_size: { unit: plural('link'), help: benchmarkHelp('Accepted links', plural('link')) },
  benchmark_longevity_days: { unit: days, help: benchmarkHelp('Average age of the links, in days,', days) },
  benchmark_network_value: { unit: fixed('USDT'), help: benchmarkHelp('Trusted Network Value', fixed('USDT')) },
  benchmark_deposit_count: { unit: plural('deposit'), help: benchmarkHelp('Deposits', plural('deposit')) },
  deposit_count_period_days: { unit: days, help: (v) => `Deposits made in the last ${n(v)} ${days(v)} count for Deposit transactions.` },
  deposit_count_min_usdt: { unit: fixed('USDT'), help: (v) => `A deposit counts for Deposit transactions from ${n(v)} USDT.` },
  benchmark_deposit_volume: { unit: fixed('USDT'), help: benchmarkHelp('USDT deposited', fixed('USDT')) },
  deposit_volume_period_days: { unit: days, help: (v) => `Deposits made in the last ${n(v)} ${days(v)} add to Deposit volume.` },
  deposit_volume_min_usdt: { unit: fixed('USDT'), help: (v) => `A deposit adds to Deposit volume from ${n(v)} USDT.` },
  benchmark_lock_weeks: { unit: plural('week'), help: benchmarkHelp('Weeks with a savings lock', plural('week')) },
  lock_weeks_period_days: { unit: days, help: (v) => `Weeks with a savings lock count over the last ${weeks(v)}.` },
  lock_weeks_min_blocks: { unit: fixed('BLOCKS'), help: (v) => `A savings lock makes its week count for Locked savings frequency from ${n(v)} BLOCKS.` },
  benchmark_active_weeks: { unit: plural('week'), help: benchmarkHelp('Weeks with Lipa activity', plural('week')) },
  active_weeks_period_days: { unit: days, help: (v) => `Weeks with Lipa activity count over the last ${weeks(v)}.` },
  active_weeks_min_deposit_usdt: { unit: fixed('USDT'), help: (v) => `A deposit makes its week active from ${n(v)} USDT.` },
  active_weeks_min_lock_blocks: { unit: fixed('BLOCKS'), help: (v) => `A savings lock makes its week active from ${n(v)} BLOCKS.` },
  active_weeks_min_payment_blocks: { unit: fixed('BLOCKS'), help: (v) => `A Lipa payment in BLOCKS makes its week active from ${n(v)} BLOCKS.` },
  active_weeks_min_payment_usdt: { unit: fixed('USDT'), help: (v) => `A Lipa payment in USDT or by M-Pesa makes its week active from ${n(v)} USDT.` },
  activity_multiplier_min_payment_blocks: { unit: fixed('BLOCKS'), help: (v) => `A Lipa payment in BLOCKS counts toward the Activity multiplier from ${n(v)} BLOCKS.` },
  activity_multiplier_min_payment_usdt: { unit: fixed('USDT'), help: (v) => `A Lipa payment in USDT or by M-Pesa counts toward the Activity multiplier from ${n(v)} USDT.` },
  benchmark_blocks_staked: { unit: fixed('BLOCKS'), help: benchmarkHelp('Locked BLOCKS', fixed('BLOCKS')) },
  benchmark_lp_held: { unit: fixed('BLOCKS'), help: benchmarkHelp('BLOCKS in liquidity pool tokens', fixed('BLOCKS')) },
  lp_average_days: { unit: days, help: (v) => `LP held is the daily average over the last ${n(v)} ${days(v)}.` },
  benchmark_loans_taken: { unit: plural('loan'), help: benchmarkHelp('Loans', plural('loan')) },
  min_loan_amount_usdt: { unit: fixed('USDT'), help: (v) => `An on-chain loan that borrowed less than ${n(v)} USDT is not counted.` },
  min_loan_length_days: { unit: days, help: (v) => (v > 0 ? `An on-chain loan due less than ${n(v)} ${days(v)} after it opened is not counted.` : 'No minimum: an on-chain loan is not left out for being short.') },
  no_history_score_repaid_on_time: { unit: fixed('out of 100'), help: (v) => `Repaid on time scores ${n(v)} until the member has a loan due.` },
  no_history_score_defaults: { unit: fixed('out of 100'), help: (v) => `Defaults scores ${n(v)} until the member has a loan with a due date.` },
  no_history_score_external_credit: { unit: fixed('out of 100'), help: (v) => `External credit scores ${n(v)} while the member has no credit history.` },
  network_default_weight_mutual_trust: { unit: fixed('of 1'), help: (v) => `A voucher who trusted the borrower both ways loses ${share(v)} of the band points.` },
  network_default_weight_trust: { unit: fixed('of 1'), help: (v) => `A voucher who trusted the borrower loses ${share(v)} of the band points.` },
  network_default_weight_connection: { unit: fixed('of 1'), help: (v) => `A Connection voucher loses ${share(v)} of the band points.` },
  network_default_weight_referral: { unit: fixed('of 1'), help: (v) => `A Referral voucher loses ${share(v)} of the band points.` },
  lp_haircut: { unit: fixed(''), help: (v) => `A member's LP in the USDT/BLOCKS pair, both its BLOCKS half and its USDT half, counts at ${share(v)} of its value in their Individual Worth. From 0 to 1.` },
  blocks_price_average_hours: { unit: hours, help: (v) => `Members' locked BLOCKS and LP are valued at the average BLOCKS price over the last ${v === 1 ? 'hour' : `${n(v)} hours`}, so a short spike or drop moves them less. A whole number from 1 to 168.` },
  valuation_blocks_price_change: { unit: fixed(''), help: (v) => `A move in the average BLOCKS price over ${share(v)} revalues every member.` },
  valuation_kes_rate_change: { unit: fixed(''), help: (v) => `A KES rate move over ${share(v)} revalues every member.` },
  ceiling_recalc_backing_change: { unit: fixed(''), help: (v) => `Total Backing moving over ${share(v)} recalculates every ceiling at once.` },
  ceiling_recalc_outstanding_change: { unit: fixed(''), help: (v) => `Total Outstanding moving over ${share(v)} recalculates every ceiling at once.` },
  ceiling_recalc_network_value_change: { unit: fixed(''), help: (v) => `Total Network Value moving over ${share(v)} recalculates every ceiling at once.` },
  ceiling_snapshot_change: { unit: fixed(''), help: (v) => `In a revaluation, a ceiling moving over ${share(v)} keeps a history entry.` },
  buffer_multiplier_floor: { unit: fixed('×'), help: (v) => `Every premium is at least ${n(v)} × its expected loss.` },
  pool_safety_factor: {
    unit: fixed('×'),
    help: (v) =>
      `The maximum multiplier of the money the pool has, from 0 to 10. ${v > 0 ? `At ${n(v)}, the pool never guarantees more than ${n(v)} ${v === 1 ? 'time' : 'times'} that money.` : 'At 0, the pool guarantees nothing new.'}`
  },
  target_utilization: { unit: fixed(''), help: (v) => `Maximum Guarantees may add up to ${share(v)} of members' uncommitted backing. It is about members' backing, not the pool's own money.` },
  book_ratio_alert_level: { unit: fixed('×'), help: (v) => `Admins are alerted when the nightly book ratio is below ${n(v)}×.` }
};

/** A setting's value with its unit: "182 days", "10 out of 100", "1 USDT"; a value with no unit as it is. */
export function valueWithUnit(key: string | undefined, value: number | string | null | undefined): string {
  const shown = settingValue(key, value);
  const detail = key ? SETTING_DETAILS[key] : undefined;
  if (!detail || shown === '—') return shown;
  const unit = detail.unit(Number(value));
  return unit ? `${shown} ${unit}` : shown;
}

/** A setting's one line of help, or undefined when it has none and its description is shown instead. */
export function settingHelp(key: string | undefined, value: number | string | null | undefined): string | undefined {
  const detail = key ? SETTING_DETAILS[key] : undefined;
  if (!detail || value === null || value === undefined || value === '') return undefined;
  return detail.help(Number(value));
}

/** What holds for every choice of whether a stage is needed: said once above them, and with each one opened on its own. */
export const NEEDED_RULES = "At least one stage must stay Yes. Members an admin verified stay verified. This doesn't change the Trust Score.";

const OWN_TEXT: readonly string[] = ['pool_safety_factor', 'lp_haircut', 'blocks_price_average_hours'];

/**
 * What a setting does, for its row, page and change form: the backend's description, or the portal's own help for the
 * safety factor, which reads with the formula shown above it, and for the LP haircut, the averaging hours and the stages
 * needed to be verified.
 */
export const settingText = (p: { key?: string; value?: number | string | null; description?: string | null } | null | undefined): string | undefined =>
  (p?.key && isYesNo(p.key) ? `${settingHelp(p.key, p.value) ?? ''} ${NEEDED_RULES}`.trim() : p?.key && OWN_TEXT.includes(p.key) ? settingHelp(p.key, p.value) : undefined) ?? p?.description ?? undefined;

// Adjusted Network Value = MIN(Raw Network Value, share × Raw Network Value + multiplier × Individual Worth) (#230)
export const MAXIMUM_GUARANTEE_PARTS: readonly SettingPart[] = [
  { title: 'Adjusted Network Value', items: plainKeys('anv_network_share', 'anv_worth_multiplier') },
  {
    title: 'Relationship weights',
    items: plainKeys(
      'weight_mutual_trust',
      'weight_trust',
      'weight_connection',
      'weight_referral',
      'weight_mutual_trust_pending',
      'weight_trust_pending',
      'weight_connection_pending',
      'weight_referral_pending',
      'weight_mutual_trust_rejected',
      'weight_trust_rejected',
      'weight_connection_rejected',
      'weight_referral_rejected'
    )
  },
  { title: 'Activity multiplier', items: plainKeys('max_activity_bonus', 'target_qualified_transactions', 'qualified_txn_period_days', 'activity_multiplier_min_payment_blocks', 'activity_multiplier_min_payment_usdt') },
  { title: 'Haircuts', items: plainKeys('blocks_haircut', 'lp_haircut', 'kes_deposit_haircut', 'vault_savings_haircut') }
];

/** A part's metrics, in order. */
const partMetrics = (part: SettingPart) => part.metrics ?? [];

/** A part's settings: its metric weights first, then its own settings. */
const partKeys = (parts: readonly SettingPart[]) => parts.flatMap((p) => [...partMetrics(p).flatMap((metric) => (metric.key ? [metric.key] : [])), ...p.items.map((i) => i.key)]);

/** What a pillar's metric weights must total. */
export const METRIC_WEIGHT_TOTAL = '100';

/** The settings holding a pillar's metric weights, which total 100: "Identity" gives its four. */
export const METRIC_WEIGHTS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  TRUST_SCORE_PARTS.flatMap((p) => {
    const keys = partMetrics(p).flatMap((metric) => (metric.key ? [metric.key] : []));
    return keys.length ? [[p.title, keys]] : [];
  })
);

/** The pillar whose metric weights include this setting, or undefined. */
export const metricWeightPillar = (key: string | undefined) => Object.keys(METRIC_WEIGHTS).find((title) => !!key && METRIC_WEIGHTS[title]!.includes(key));

/** Weights that change only together, because the backend refuses a change that leaves their total off. */
export interface WeightGroup {
  label: string;
  keys: readonly string[];
  total: string;
}

export const WEIGHT_GROUPS: readonly WeightGroup[] = [
  { label: 'four pillar weights', keys: PILLAR_WEIGHTS, total: '1' },
  ...Object.entries(METRIC_WEIGHTS).map(([title, keys]) => ({ label: `${title} metric weights`, keys, total: METRIC_WEIGHT_TOTAL }))
];

export const TRUST_SCORE = 'Trust Score';
export const MAXIMUM_GUARANTEE = 'Maximum Guarantee';
/** The item showing the formula that limits new guarantees, with the one setting that is only its own. */
export const MONEY_WE_CAN_GUARANTEE = 'Money we can guarantee';
export const SAFETY_FACTOR = 'pool_safety_factor';

// In the wireframe's order, then the settings it didn't show. A setting that applies at once is listed under
// APPLIES_AT_ONCE whatever its group, and one the portal doesn't know yet under OTHER, so none is hidden.
export const SETTING_GROUPS: readonly SettingGroup[] = [
  { title: TRUST_SCORE, keys: partKeys(TRUST_SCORE_PARTS), parts: TRUST_SCORE_PARTS },
  { title: MAXIMUM_GUARANTEE, keys: partKeys(MAXIMUM_GUARANTEE_PARTS), parts: MAXIMUM_GUARANTEE_PARTS },
  { title: MONEY_WE_CAN_GUARANTEE, keys: [SAFETY_FACTOR] },
  {
    title: 'Pricing inputs',
    keys: ['base_default_rate', 'base_default_rate_calculated', 'recovery_rate', 'recovery_rate_calculated', 'liquidity_ratio', 'liquidity_ratio_calculated', 'buffer_multiplier_floor', 'target_utilization']
  },
  { title: 'Valuation', keys: ['blocks_price_average_hours', 'valuation_blocks_price_change', 'valuation_kes_rate_change'] },
  // these apply at once today, so they're listed under Applies at once; here if the backend makes them need two admins
  { title: 'Ceilings', keys: ['ceiling_recalc_backing_change', 'ceiling_recalc_outstanding_change', 'ceiling_recalc_network_value_change', 'ceiling_snapshot_change'] },
  { title: 'Operating fee', keys: ['operating_fee_rate', 'operating_fee_min_usd', 'operating_fee_max_usd'] },
  { title: 'Quotes and tenures', keys: ['quote_validity_seconds', 'min_tenure_months', 'max_tenure_months', 'tenure_step_months', 'max_guarantee_decimals'] },
  { title: 'Claims', keys: ['claim_waiting_days', 'claim_grace_days'] },
  { title: 'Liquid Funds and reserve', keys: ['liquid_funds_blocks_haircut', 'reserve_window_days'] },
  { title: 'Pool upkeep and alerts', keys: ['factor_refresh_seconds', 'pool_wallet_watch_days', 'book_ratio_alert_level', 'alert_reader_failures', 'alert_refund_count', 'alert_refund_window_hours', 'alert_refund_held_hours'] }
];

export const APPLIES_AT_ONCE = 'Applies at once';
export const OTHER = 'Other settings';

interface Keyed {
  key?: string;
  type?: string;
  value?: number | string | null;
}

/** A part's setting, if it is held here; `atOnce` when it's listed under Applies at once instead. */
export interface ShownItem<T> {
  key: string;
  label?: string;
  setting?: T;
  atOnce?: boolean;
}

/** One row of a pillar's metric weights table: the metric, and the setting holding its weight. */
export interface MetricWeightRow<T> {
  name: string;
  key: string;
  weight: number;
  setting: T;
}

/** A pillar's metric with its weight in force, and the setting holding it when that is here. */
export interface ShownMetric<T> {
  name: string;
  key: string;
  weight: number;
  setting?: T;
  atOnce?: boolean;
}

export interface ShownPart<T> {
  title: string;
  items: ShownItem<T>[];
  settings: T[];
  /** the pillar's metric weights, when the settings holding them are all here */
  weights?: MetricWeightRow<T>[];
  /** every metric of the pillar, shown as a list when the weights table can't be */
  metrics?: ShownMetric<T>[];
  rules?: string;
  wide?: boolean;
}

export interface ShownGroup<T> {
  title: string;
  settings: T[];
  parts?: ShownPart<T>[];
}

/** The settings in their groups, in order; groups with none, and settings no longer in use, are left out. */
export function groupSettings<T extends Keyed>(all: readonly T[]): ShownGroup<T>[] {
  const settings = all.filter((s) => !s.key || !(s.key in RETIRED_SETTING_NAMES));
  const byKey = new Map(settings.map((s) => [s.key, s]));
  const placed = new Set<string | undefined>();
  const held = (k: string) => {
    const s = byKey.get(k);
    return s && s.type !== 'dynamic' ? s : undefined;
  };
  const groups: ShownGroup<T>[] = SETTING_GROUPS.map((g) => {
    const shown = g.keys.flatMap((k) => {
      const s = held(k);
      if (!s) return [];
      placed.add(k);
      return [s];
    });
    if (!g.parts) return { title: g.title, settings: shown };
    // a metric reads the weight in force when its setting is here
    const withWeight = (metric: Metric): Metric => {
      const s = metric.key ? held(metric.key) : undefined;
      return s && s.value !== null && s.value !== undefined ? { ...metric, weight: Number(s.value) } : metric;
    };
    const parts = g.parts
      .map((p) => {
        // the table only with every weight of the pillar here: a part of them can't be checked against 100
        const found = partMetrics(p).flatMap((metric): MetricWeightRow<T>[] => {
          const s = metric.key ? held(metric.key) : undefined;
          return s ? [{ name: metric.name, key: metric.key!, weight: withWeight(metric).weight, setting: s }] : [];
        });
        const weights = found.length && found.length === (METRIC_WEIGHTS[p.title]?.length ?? 0) ? found : [];
        const metrics = partMetrics(p).map((metric): ShownMetric<T> => {
          const s = metric.key ? held(metric.key) : undefined;
          return { name: metric.name, key: metric.key!, weight: withWeight(metric).weight, ...(s ? { setting: s } : metric.key && byKey.has(metric.key) ? { atOnce: true } : {}) };
        });
        const items = p.items.flatMap((i): ShownItem<T>[] => {
          const label = i.label ? { label: i.label } : {};
          const s = held(i.key);
          if (s) return [{ key: i.key, ...label, setting: s }];
          // a setting that has become one that applies at once still shows, pointing there
          if (byKey.has(i.key)) return [{ key: i.key, ...label, atOnce: true }];
          return [];
        });
        return {
          title: p.title,
          items,
          settings: [...weights.map((w) => w.setting), ...items.flatMap((i) => (i.setting ? [i.setting] : []))],
          ...(weights.length ? { weights } : {}),
          ...(metrics.length ? { metrics } : {}),
          ...(p.rules ? { rules: p.rules } : {}),
          ...(p.wide ? { wide: true } : {})
        };
      })
      .filter((p) => p.items.length || p.weights || p.metrics?.some((metric) => metric.setting || metric.atOnce));
    return { title: g.title, settings: shown, parts };
  });
  const atOnce = settings.filter((s) => s.type === 'dynamic');
  atOnce.forEach((s) => placed.add(s.key));
  const other = settings.filter((s) => !placed.has(s.key));
  return [...groups, { title: APPLIES_AT_ONCE, settings: atOnce }, { title: OTHER, settings: other }].filter((g) => g.settings.length);
}

/**
 * The groups for choosing a setting from a list: a group with parts gives one list per part, "Trust Score · Identity".
 * The band table's version isn't a value to choose: the bands change as a whole in their own panel.
 */
export function pickerGroups<T extends Keyed>(settings: readonly T[]): { title: string; settings: T[] }[] {
  return groupSettings(settings)
    .flatMap((g) => (g.parts ? g.parts.map((p) => ({ title: `${g.title} · ${p.title}`, settings: p.settings })) : [g]))
    .map((g) => ({ ...g, settings: g.settings.filter((s) => s.key !== NETWORK_DEFAULT_BANDS) }))
    .filter((g) => g.settings.length);
}

/** A part's slug in the address: "adjusted-network-value". */
export const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** BDR, RR and LR each switch once, from their setting to the calculated value (BlockCoop 3.4.3). */
export const isToggle = (key: string | undefined) => !!key?.endsWith('_calculated');

/** Whether a member needs a stage to be verified: held as 1 or 0, shown and chosen as Yes or No. */
export const isYesNo = (key: string | undefined) => !!key?.startsWith('kyc_verified_needs_');

/** Settings shown as a percentage, though held as a share: 3 reads "300%". Only the retired limit's history has one. */
const isPercent = (key: string | undefined) => key === 'pool_utilization_limit';

/** A setting's value as entered, in full: "0.485", "86,400"; a switch reads "1 (on)" or "0 (off)", a choice "Yes" or "No", a percentage "300%". */
export function settingValue(key: string | undefined, value: number | string | null | undefined): string {
  const n = formatNumber(value);
  if (n === '—') return n;
  if (isPercent(key)) return `${formatNumber(Number(`${plain(n)}e2`))}%`;
  if (isYesNo(key)) return Number(value) === 0 ? 'No' : 'Yes';
  if (!isToggle(key)) return n;
  return Number(value) === 0 ? '0 (off)' : `${n} (on)`;
}

const plain = (v: number | string) => formatNumber(v).replace(/,/g, '');

/** The most a setting accepts, for the few whose form says so; the backend checks every range. */
const MOST: Readonly<Record<string, number>> = { [SAFETY_FACTOR]: 10 };

/** What to type for a setting: "A number from 0 to 10, such as 5." */
export const valueHint = (key: string | undefined) =>
  key === 'blocks_price_average_hours' ? 'A whole number of hours from 1 to 168, such as 24.' : isYesNo(key) ? 'Choose Yes or No.' : key && MOST[key] !== undefined ? `A number from 0 to ${MOST[key]}, such as 5.` : 'A plain number, as the setting is held: 0.25, not 25%.';

/**
 * A typed value as the number to send, or a message. The backend checks each setting's own range; this only refuses
 * what isn't a plain number, is over a limit the form names, or has more digits than a number sent as JSON keeps exactly.
 */
export function readValue(text: string, key?: string): { value: number } | { error: string } {
  const t = text.trim();
  if (!t) return { error: isYesNo(key) ? 'Choose Yes or No.' : 'Enter the new value.' };
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return { error: 'Enter a number of 0 or more, such as 0.25, with no units or commas.' };
  const value = Number(t);
  if (plain(value) !== plain(t)) return { error: 'That has more digits than can be sent exactly. Use 15 significant digits or fewer.' };
  const most = key ? MOST[key] : undefined;
  if (most !== undefined && value > most) return { error: `Enter a number from 0 to ${most}.` };
  return { value };
}

/** Whether two values are the same number: 0.10 and 0.1 are. */
export const sameValue = (a: number | string | null | undefined, b: number | string | null | undefined) =>
  a !== null && a !== undefined && b !== null && b !== undefined && plain(a) === plain(b);

// 18 decimals, the most the backend keeps
const SCALE = 18;

function scaled(v: number | string): bigint {
  const [int = '0', frac = ''] = plain(v).split('.');
  return BigInt(int + frac.padEnd(SCALE, '0').slice(0, SCALE));
}

/** The total of decimal values, worked out on their digits so 0.15 + 0.25 + 0.25 + 0.35 is exactly 1. */
export function sumValues(values: readonly (number | string)[]): string {
  const total = values.reduce((sum, v) => sum + scaled(v), 0n).toString().padStart(SCALE + 1, '0');
  const int = total.slice(0, -SCALE);
  const frac = total.slice(-SCALE).replace(/0+$/, '');
  return frac ? `${int}.${frac}` : int;
}

/** The total of a pillar's metric weights as typed; a weight not yet a whole number counts as 0. */
export function metricWeightTotal(rows: readonly { key: string }[], typed: Readonly<Record<string, string>>): string {
  return sumValues(rows.map((r) => (/^\d+$/.test(typed[r.key]?.trim() ?? '') ? typed[r.key]!.trim() : 0)));
}

/**
 * A pillar's metric weights as typed, checked: each a whole number from 0 to 100, at least one changed, and all of them
 * totalling 100. Gives the changed weights to propose as one change set, or the first problem.
 */
export function checkMetricWeights(rows: readonly { name: string; key: string; weight: number }[], typed: Readonly<Record<string, string>>): { changes: { key: string; value: number }[] } | { error: string } {
  for (const r of rows) {
    const t = typed[r.key]?.trim() ?? '';
    if (!/^\d+$/.test(t) || Number(t) > 100) return { error: `${r.name}: enter a whole number from 0 to 100.` };
  }
  const total = metricWeightTotal(rows, typed);
  if (total !== METRIC_WEIGHT_TOTAL) return { error: `The weights must total ${METRIC_WEIGHT_TOTAL}, but total ${total}.` };
  const changes = rows.filter((r) => Number(typed[r.key]!.trim()) !== r.weight).map((r) => ({ key: r.key, value: Number(typed[r.key]!.trim()) }));
  if (!changes.length) return { error: 'Change at least one weight.' };
  return { changes };
}
