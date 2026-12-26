import { APPLIES_AT_ONCE, groupSettings, NETWORK_DEFAULT, OTHER, pickerGroups, readValue, sameValue, SETTING_GROUPS, SETTING_NAMES, settingName, settingValue, sumValues } from './settings';

describe('pool settings groups', () => {
  it('opens Maximum Guarantee into its parts, with the haircuts under it', () => {
    const groups = groupSettings([
      { key: 'blocks_haircut', type: 'static' },
      { key: 'anv_worth_multiplier', type: 'static' },
      { key: 'anv_network_share', type: 'static' },
      { key: 'max_activity_bonus', type: 'static' }
    ]);
    expect(groups.map((g) => g.title)).toEqual(['Maximum Guarantee']);
    expect(groups[0]!.parts!.map((p) => [p.title, p.settings.map((s) => s.key)])).toEqual([
      ['Adjusted Network Value', ['anv_network_share', 'anv_worth_multiplier']],
      ['Activity multiplier', ['max_activity_bonus']],
      ['Haircuts', ['blocks_haircut']]
    ]);
  });

  it('opens Trust Score by pillar, each metric with its weight and benchmark, rules with nothing to set', () => {
    const groups = groupSettings([
      { key: 'operating_fee_max_usd', type: 'static' },
      { key: 'pillar_weight_financial', type: 'static' },
      { key: 'benchmark_account_age_days', type: 'static' },
      { key: 'no_history_score', type: 'static' },
      { key: 'pillar_weight_identity', type: 'static' },
      { key: 'operating_fee_rate', type: 'static' }
    ]);
    expect(groups.map((g) => [g.title, g.settings.map((s) => s.key)])).toEqual([
      ['Trust Score', ['pillar_weight_identity', 'pillar_weight_financial', 'benchmark_account_age_days', 'no_history_score']],
      ['Operating fee', ['operating_fee_rate', 'operating_fee_max_usd']]
    ]);
    const parts = groups[0]!.parts!;
    expect(parts.map((p) => p.title)).toEqual(['Pillar weights', 'Identity', 'Financial']);
    const identity = parts[1]!.items.map((i) => [i.metrics.map((m) => `${m.name} (${m.weight})`).join(', '), i.setting?.key]);
    expect(identity).toEqual([
      ['KYC verified (30)', undefined],
      ['Phone verified (15)', undefined],
      ['Proof of address (25)', undefined],
      ['Account age (30)', 'benchmark_account_age_days']
    ]);
    const shared = parts[2]!.items[0]!;
    expect(shared.metrics.map((m) => m.name)).toEqual(['Repaid on time', 'Defaults', 'External credit']);
    expect(shared.setting?.key).toBe('no_history_score');
    expect(shared.note).toBe('Shared no-history score');
  });

  it('lists each part on its own when choosing a setting', () => {
    const groups = pickerGroups([
      { key: 'pillar_weight_identity', type: 'static' },
      { key: 'benchmark_lp_held', type: 'static' },
      { key: 'claim_grace_days', type: 'static' }
    ]);
    expect(groups.map((g) => g.title)).toEqual(['Trust Score · Pillar weights', 'Trust Score · Activity', 'Claims']);
  });

  it('points a metric whose setting applies at once to that list', () => {
    const groups = groupSettings([{ key: 'benchmark_lp_held', type: 'dynamic' }, { key: 'pillar_weight_identity', type: 'static' }]);
    const activity = groups[0]!.parts!.find((p) => p.title === 'Activity')!;
    expect(activity.items).toEqual([{ metrics: [{ name: 'LP held', weight: 10 }], note: undefined, atOnce: true }]);
    expect(groups.at(-1)!.title).toBe(APPLIES_AT_ONCE);
  });

  it('lists a setting that applies at once on its own, and one it does not know under other settings', () => {
    const groups = groupSettings([
      { key: 'invite_max_unused', type: 'dynamic' },
      // a known key the backend has since made dynamic moves with the type, not the list
      { key: 'claim_waiting_days', type: 'dynamic' },
      { key: 'new_backend_setting', type: 'static' }
    ]);
    expect(groups.map((g) => [g.title, g.settings.map((s) => s.key)])).toEqual([
      [APPLIES_AT_ONCE, ['invite_max_unused', 'claim_waiting_days']],
      [OTHER, ['new_backend_setting']]
    ]);
  });

  it('puts the network default settings under Trust Score in their own wide part, not under other settings', () => {
    const keys = ['network_default_bands', 'network_default_weight_trust', 'network_default_max_points_per_default', 'network_default_total_cap', 'network_default_fade_months'];
    const groups = groupSettings(keys.map((key) => ({ key, type: 'static' })));
    expect(groups.map((g) => g.title)).toEqual(['Trust Score']);
    const part = groups[0]!.parts!.find((p) => p.title === NETWORK_DEFAULT)!;
    expect(part.wide).toBe(true);
    expect(part.items.map((i) => [i.label, i.setting?.key])).toEqual([
      ['Band table', 'network_default_bands'],
      ['Trust / Mutual Trust link weight', 'network_default_weight_trust'],
      ['Most points per default', 'network_default_max_points_per_default'],
      ['Most points from all defaults', 'network_default_total_cap'],
      ['Fade months', 'network_default_fade_months']
    ]);
    // the band table's version is never a value to pick for a change set
    expect(pickerGroups(keys.map((key) => ({ key, type: 'static' })))[0]!.settings.map((s) => s.key)).not.toContain('network_default_bands');
  });

  it('names each key once', () => {
    const keys = SETTING_GROUPS.flatMap((g) => g.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('setting values', () => {
  it('shows the value in full, and a switch as on or off', () => {
    expect(settingValue('liquidity_ratio', 0.485)).toBe('0.485');
    expect(settingValue('quote_validity_seconds', 86400)).toBe('86,400');
    expect(settingValue('recovery_rate_calculated', 0)).toBe('0 (off)');
    expect(settingValue('recovery_rate_calculated', 1)).toBe('1 (on)');
    expect(settingValue('recovery_rate', undefined)).toBe('—');
  });

  it('reads a typed value, refusing what is not a plain number', () => {
    expect(readValue(' 0.25 ')).toEqual({ value: 0.25 });
    expect(readValue('.5')).toEqual({ value: 0.5 });
    expect(readValue('72')).toEqual({ value: 72 });
    expect(readValue('')).toEqual({ error: 'Enter the new value.' });
    for (const bad of ['-1', '1,000', '10%', '0.5 USD', '1e3', 'abc', '.']) expect(readValue(bad)).toHaveProperty('error');
    // past what a JSON number keeps exactly
    expect(readValue('0.123456789012345678')).toHaveProperty('error');
  });

  it('compares values as numbers', () => {
    expect(sameValue('0.10', 0.1)).toBe(true);
    expect(sameValue(72, '72.000')).toBe(true);
    expect(sameValue(0.1, 0.2)).toBe(false);
    expect(sameValue(undefined, 0)).toBe(false);
  });

  it('adds decimals exactly', () => {
    expect(sumValues([0.15, 0.25, 0.25, 0.35])).toBe('1');
    expect(sumValues(['0.1', '0.2'])).toBe('0.3');
    expect(sumValues(['0.2', '0.25', '0.25', '0.35'])).toBe('1.05');
    expect(sumValues([])).toBe('0');
  });
});

describe('setting names', () => {
  // every setting the GP API holds (pool_parameters, through V46)
  const KNOWN_KEYS = [
    'activity_period_days', 'alert_reader_failures', 'alert_refund_count', 'alert_refund_held_hours', 'alert_refund_window_hours',
    'anv_network_share', 'anv_worth_multiplier', 'base_default_rate', 'base_default_rate_calculated', 'benchmark_account_age_days',
    'benchmark_active_weeks', 'benchmark_blocks_staked', 'benchmark_deposit_count', 'benchmark_deposit_volume', 'benchmark_loans_taken',
    'benchmark_lock_weeks', 'benchmark_longevity_days', 'benchmark_lp_held', 'benchmark_network_size', 'benchmark_network_value',
    'blocks_haircut', 'book_ratio_target', 'ceiling_recalc_change', 'claim_grace_days', 'claim_waiting_days', 'connection_requests_per_day',
    'deposit_period_days', 'factor_refresh_seconds', 'interaction_lookback_days', 'interaction_min_usdt', 'invite_max_unused',
    'invite_token_ttl_hours', 'kes_deposit_haircut', 'liquidity_ratio', 'liquidity_ratio_calculated', 'list_requests_pending_max',
    'lp_average_days', 'max_activity_bonus', 'max_guarantee_decimals', 'max_tenure_months', 'min_deposit_usdt', 'min_lock_blocks',
    'min_qualified_txn_blocks', 'min_qualified_txn_usdt', 'min_tenure_months', 'network_default_bands', 'network_default_fade_months',
    'network_default_max_points_per_default', 'network_default_total_cap', 'network_default_weight_trust', 'no_history_score',
    'operating_fee_max_usd', 'operating_fee_min_usd', 'operating_fee_rate', 'pillar_weight_activity', 'pillar_weight_financial',
    'pillar_weight_identity', 'pillar_weight_relationship', 'pool_wallet_watch_days', 'qualified_txn_period_days', 'quote_validity_seconds',
    'recovery_rate', 'recovery_rate_calculated', 'relationship_warning_days', 'reserve_window_days', 'suggestion_active_days',
    'suggestion_list_size', 'target_qualified_transactions', 'target_utilization', 'tenure_step_months', 'valuation_price_change',
    'vault_savings_haircut', 'weight_connection', 'weight_connection_pending', 'weight_connection_rejected', 'weight_mutual_trust',
    'weight_mutual_trust_pending', 'weight_mutual_trust_rejected', 'weight_referral', 'weight_referral_pending', 'weight_referral_rejected',
    'weight_trust', 'weight_trust_pending', 'weight_trust_rejected'
  ];

  it('gives every known setting a readable name', () => {
    expect(KNOWN_KEYS).toHaveLength(84);
    const grouped = SETTING_GROUPS.flatMap((g) => g.keys);
    for (const key of new Set([...KNOWN_KEYS, ...grouped])) {
      expect(SETTING_NAMES[key], key).toBeTruthy();
      expect(settingName(key)).not.toMatch(/_/);
    }
    expect(settingName('anv_network_share')).toBe('Network share');
  });

  it('reads an unknown key as a name, never blank', () => {
    expect(settingName('new_cap_days')).toBe('New cap days');
    expect(settingName(undefined)).toBe('—');
  });

  it('carries no decision, issue, PR or ADR references', () => {
    for (const name of Object.values(SETTING_NAMES)) expect(name).not.toMatch(/D-\d{2,}|#\d+|\bPR\b|\bADR\b/);
  });
});
