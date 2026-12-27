import { formatNumber } from './format';
import { sentence } from './labels';

// The pool settings screen (screen 14): how its settings are grouped, shown and entered. The backend holds each
// setting's description and rules and checks every value; the portal only groups them and catches what's plainly
// not a number.

/**
 * A Trust Score metric: its name, its weight within its pillar out of 100, and the setting that holds that weight
 * (TrustScoreFormulas.Metric). `weight` is the default until the setting is read; a yes/no metric says what its fixed
 * score is.
 */
export interface Metric {
  name: string;
  weight: number;
  key?: string;
  fixed?: string;
}

/**
 * One line of a part: a setting, a metric with the setting it's measured against, metrics that share one setting
 * (the no-history score), or a rule metric with nothing to set.
 */
export interface SettingItem {
  metrics?: readonly Metric[];
  key?: string;
  /** what the setting is to the metrics, when it isn't their benchmark */
  note?: string;
  /** a plain name for a setting with no metric: "Most points per default" */
  label?: string;
}

/** A part of a group, opened in the side panel with only its own settings. */
export interface SettingPart {
  title: string;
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
  activity_period_days: 'Activity period (days)',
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
  book_ratio_target: 'Book ratio target',
  ceiling_recalc_change: 'Change that recalculates ceilings',
  claim_grace_days: 'Claim grace period (days)',
  claim_waiting_days: 'Claim waiting period (days)',
  connection_requests_per_day: 'Connection requests per day',
  deposit_period_days: 'Deposit period (days)',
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
  lp_average_days: 'LP averaging period (days)',
  max_activity_bonus: 'Maximum Activity Bonus',
  max_guarantee_decimals: 'Maximum Guarantee decimal places',
  max_tenure_months: 'Longest tenure (months)',
  min_deposit_usdt: 'Smallest deposit (USDT)',
  min_lock_blocks: 'Smallest savings lock (BLOCKS)',
  min_qualified_txn_blocks: 'Smallest qualified payment (BLOCKS)',
  min_qualified_txn_usdt: 'Smallest qualified payment (USDT)',
  min_tenure_months: 'Shortest tenure (months)',
  metric_weight_account_age: 'Account age weight',
  metric_weight_active_weeks: 'Active weeks weight',
  metric_weight_blocks_staked: 'BLOCKS staked weight',
  metric_weight_defaults: 'Defaults weight',
  metric_weight_deposit_transactions: 'Deposit transactions weight',
  metric_weight_deposit_volume: 'Deposit volume weight',
  metric_weight_external_credit: 'External credit weight',
  metric_weight_kyc_verified: 'KYC verified weight',
  metric_weight_loans_repaid_on_time: 'Repaid on time weight',
  metric_weight_loans_taken: 'Loans taken weight',
  metric_weight_locked_savings_frequency: 'Locked savings frequency weight',
  metric_weight_lp_held: 'LP held weight',
  metric_weight_network_size: 'Network size weight',
  metric_weight_network_value: 'Network value weight',
  metric_weight_phone_verified: 'Phone verified weight',
  metric_weight_proof_of_address: 'Proof of address weight',
  metric_weight_relationship_longevity: 'Relationship longevity weight',
  network_default_bands: 'Band table version',
  network_default_fade_months: 'Network default fade (months)',
  network_default_max_points_per_default: 'Most points per default',
  network_default_total_cap: 'Most points from all defaults',
  network_default_weight_trust: 'Trust / Mutual Trust link weight',
  no_history_score: 'No-history score',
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
  recovery_rate: 'Recovery Rate',
  recovery_rate_calculated: 'Use the calculated Recovery Rate',
  relationship_warning_days: 'New relationship warning (days)',
  reserve_window_days: 'Liquid reserve window (days)',
  suggestion_active_days: 'Suggest members active within (days)',
  suggestion_list_size: 'Suggestions kept per member',
  target_qualified_transactions: 'Target qualified transactions',
  target_utilization: 'Utilization Threshold',
  tenure_step_months: 'Tenure step (months)',
  valuation_price_change: 'Price change that revalues members',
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

/** A setting's readable name: "Network share" for anv_network_share; an unknown key reads from its key, never blank. */
export function settingName(key: string | null | undefined): string {
  if (!key) return '—';
  return SETTING_NAMES[key] ?? sentence(key);
}

/** A metric with its default weight and the setting holding its weight: m('Defaults', 30, 'defaults'). */
const m = (name: string, weight: number, metric: string, fixed?: string): Metric => ({ name, weight, key: `metric_weight_${metric}`, ...(fixed ? { fixed } : {}) });
const benchmark = (name: string, weight: number, metric: string, key: string): SettingItem => ({ metrics: [m(name, weight, metric)], key });
const rule = (name: string, weight: number, metric: string, fixed: string): SettingItem => ({ metrics: [m(name, weight, metric, fixed)] });
const plainKeys = (...keys: string[]): SettingItem[] => keys.map((key) => ({ key }));
const named = (key: string, label: string): SettingItem => ({ key, label });

export const PILLAR_WEIGHTS: readonly string[] = ['pillar_weight_identity', 'pillar_weight_relationship', 'pillar_weight_activity', 'pillar_weight_financial'];

// The network default penalty (#268): the band table, changed only as a whole through its own change set; its key holds
// the table's version, so it's never picked or edited as a value. Then the trust link weight and the three limits.
export const NETWORK_DEFAULT = 'Network default penalty';
export const NETWORK_DEFAULT_BANDS = 'network_default_bands';
export const NETWORK_DEFAULT_WEIGHT_TRUST = 'network_default_weight_trust';
export const NETWORK_DEFAULT_LIMITS: readonly string[] = ['network_default_max_points_per_default', 'network_default_total_cap', 'network_default_fade_months'];

// The Trust Score by pillar: each metric with its weight and the benchmark it's measured against (BlockCoop 3.2.3 to
// 3.2.6). Each metric's weight is a setting, and a pillar's weights total 100, so they change together. KYC, phone and
// proof of address are yes/no metrics whose scores are fixed; repaid on time, defaults and external credit fall back to
// the one no-history score.
export const TRUST_SCORE_PARTS: readonly SettingPart[] = [
  { title: 'Pillar weights', items: plainKeys(...PILLAR_WEIGHTS) },
  {
    title: 'Identity',
    items: [
      rule('KYC verified', 30, 'kyc_verified', '100 when verified, 0 when not'),
      rule('Phone verified', 15, 'phone_verified', '100 when verified, 0 when not'),
      rule('Proof of address', 25, 'proof_of_address', '100 for an approved document, 50 for a map pin, 0 for none'),
      benchmark('Account age', 30, 'account_age', 'benchmark_account_age_days')
    ]
  },
  {
    title: 'Relationship',
    items: [
      benchmark('Network size', 35, 'network_size', 'benchmark_network_size'),
      benchmark('Relationship longevity', 25, 'relationship_longevity', 'benchmark_longevity_days'),
      benchmark('Network value', 40, 'network_value', 'benchmark_network_value')
    ]
  },
  {
    title: 'Activity',
    items: [
      benchmark('Deposit transactions', 20, 'deposit_transactions', 'benchmark_deposit_count'),
      benchmark('Deposit volume', 20, 'deposit_volume', 'benchmark_deposit_volume'),
      benchmark('Locked savings frequency', 20, 'locked_savings_frequency', 'benchmark_lock_weeks'),
      benchmark('Active weeks', 15, 'active_weeks', 'benchmark_active_weeks'),
      benchmark('BLOCKS staked', 15, 'blocks_staked', 'benchmark_blocks_staked'),
      benchmark('LP held', 10, 'lp_held', 'benchmark_lp_held'),
      // counting rules: what counts towards the activity metrics
      ...plainKeys('deposit_period_days', 'activity_period_days', 'min_deposit_usdt', 'min_lock_blocks', 'lp_average_days')
    ]
  },
  {
    title: 'Financial',
    items: [
      benchmark('Loans taken', 10, 'loans_taken', 'benchmark_loans_taken'),
      { metrics: [m('Repaid on time', 40, 'loans_repaid_on_time'), m('Defaults', 30, 'defaults'), m('External credit', 20, 'external_credit')], key: 'no_history_score', note: 'Shared no-history score' }
    ]
  },
  {
    title: NETWORK_DEFAULT,
    wide: true,
    items: [
      named(NETWORK_DEFAULT_BANDS, 'Band table'),
      named(NETWORK_DEFAULT_WEIGHT_TRUST, 'Trust / Mutual Trust link weight'),
      named('network_default_max_points_per_default', 'Most points per default'),
      named('network_default_total_cap', 'Most points from all defaults'),
      named('network_default_fade_months', 'Fade months')
    ]
  }
];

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
  { title: 'Activity multiplier', items: plainKeys('max_activity_bonus', 'target_qualified_transactions', 'qualified_txn_period_days', 'min_qualified_txn_blocks', 'min_qualified_txn_usdt') },
  { title: 'Haircuts', items: plainKeys('blocks_haircut', 'kes_deposit_haircut', 'vault_savings_haircut') }
];

/** A part's metrics, in order. */
const partMetrics = (part: SettingPart) => part.items.flatMap((i) => i.metrics ?? []);

/** A part's settings: its metric weights first, then the settings its lines hold. */
const partKeys = (parts: readonly SettingPart[]) =>
  parts.flatMap((p) => [...partMetrics(p).flatMap((metric) => (metric.key ? [metric.key] : [])), ...p.items.flatMap((i) => (i.key ? [i.key] : []))]);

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

// In the wireframe's order, then the settings it didn't show. A setting that applies at once is listed under
// APPLIES_AT_ONCE whatever its group, and one the portal doesn't know yet under OTHER, so none is hidden.
export const SETTING_GROUPS: readonly SettingGroup[] = [
  { title: TRUST_SCORE, keys: partKeys(TRUST_SCORE_PARTS), parts: TRUST_SCORE_PARTS },
  { title: MAXIMUM_GUARANTEE, keys: partKeys(MAXIMUM_GUARANTEE_PARTS), parts: MAXIMUM_GUARANTEE_PARTS },
  {
    title: 'Pricing inputs',
    keys: ['base_default_rate', 'base_default_rate_calculated', 'recovery_rate', 'recovery_rate_calculated', 'liquidity_ratio', 'liquidity_ratio_calculated', 'book_ratio_target', 'target_utilization']
  },
  { title: 'Operating fee', keys: ['operating_fee_rate', 'operating_fee_min_usd', 'operating_fee_max_usd'] },
  { title: 'Quotes and tenures', keys: ['quote_validity_seconds', 'min_tenure_months', 'max_tenure_months', 'tenure_step_months', 'max_guarantee_decimals'] },
  { title: 'Claims', keys: ['claim_waiting_days', 'claim_grace_days'] },
  { title: 'Liquid Funds and reserve', keys: ['liquid_funds_blocks_haircut', 'reserve_window_days'] },
  { title: 'Pool upkeep and alerts', keys: ['factor_refresh_seconds', 'pool_wallet_watch_days', 'alert_reader_failures', 'alert_refund_count', 'alert_refund_window_hours', 'alert_refund_held_hours'] }
];

export const APPLIES_AT_ONCE = 'Applies at once';
export const OTHER = 'Other settings';

interface Keyed {
  key?: string;
  type?: string;
  value?: number | string | null;
}

/** A part's line with its setting, if the setting is held here; `atOnce` when it's listed under Applies at once. */
export interface ShownItem<T> {
  metrics: readonly Metric[];
  note?: string;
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

export interface ShownPart<T> {
  title: string;
  items: ShownItem<T>[];
  settings: T[];
  /** the pillar's metric weights, when the settings holding them are here */
  weights?: MetricWeightRow<T>[];
  wide?: boolean;
}

export interface ShownGroup<T> {
  title: string;
  settings: T[];
  parts?: ShownPart<T>[];
}

/** The settings in their groups, in order; groups with none are left out. */
export function groupSettings<T extends Keyed>(settings: readonly T[]): ShownGroup<T>[] {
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
        const items = p.items.flatMap((i): ShownItem<T>[] => {
          const metrics = (i.metrics ?? []).map(withWeight);
          if (!i.key) return [{ metrics, note: i.note }];
          const s = held(i.key);
          if (s) return [{ metrics, note: i.note, ...(i.label ? { label: i.label } : {}), setting: s }];
          // a metric whose setting has become one that applies at once still shows, pointing there
          if (byKey.has(i.key) && metrics.length) return [{ metrics, note: i.note, atOnce: true }];
          return [];
        });
        return {
          title: p.title,
          items,
          settings: [...weights.map((w) => w.setting), ...items.flatMap((i) => (i.setting ? [i.setting] : []))],
          ...(weights.length ? { weights } : {}),
          ...(p.wide ? { wide: true } : {})
        };
      })
      .filter((p) => p.items.length || p.weights);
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

/** A metric as it reads beside its setting: "Deposit volume (20)". */
export const metricName = (metric: Metric) => `${metric.name} (${metric.weight})`;

/** A part's slug in the address: "adjusted-network-value". */
export const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** BDR, RR and LR each switch once, from their setting to the calculated value (BlockCoop 3.4.3). */
export const isToggle = (key: string | undefined) => !!key?.endsWith('_calculated');

/** A setting's value as entered, in full: "0.485", "86,400"; a switch reads "1 (on)" or "0 (off)". */
export function settingValue(key: string | undefined, value: number | string | null | undefined): string {
  const n = formatNumber(value);
  if (!isToggle(key) || n === '—') return n;
  return Number(value) === 0 ? '0 (off)' : `${n} (on)`;
}

const plain = (v: number | string) => formatNumber(v).replace(/,/g, '');

/**
 * A typed value as the number to send, or a message. The backend checks each setting's own range; this only
 * refuses what isn't a plain number, or has more digits than a number sent as JSON keeps exactly.
 */
export function readValue(text: string): { value: number } | { error: string } {
  const t = text.trim();
  if (!t) return { error: 'Enter the new value.' };
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return { error: 'Enter a number of 0 or more, such as 0.25, with no units or commas.' };
  const value = Number(t);
  if (plain(value) !== plain(t)) return { error: 'That has more digits than can be sent exactly. Use 15 significant digits or fewer.' };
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
