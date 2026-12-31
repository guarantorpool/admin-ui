import { MONEY_WE_CAN_GUARANTEE, valueHint, APPLIES_AT_ONCE, checkMetricWeights, groupSettings, METRIC_WEIGHTS, metricWeightPillar, metricWeightTotal, NETWORK_DEFAULT, OTHER, pickerGroups, readValue, RETIRED_SETTING_NAMES, sameValue, SETTING_DETAILS, SETTING_GROUPS, SETTING_NAMES, settingHelp, settingName, settingText, settingValue, sumValues, TRUST_SCORE_PARTS, valueWithUnit, WEIGHT_GROUPS } from './settings';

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

  it('opens Trust Score by pillar, with only settings below the weights and no rows for rules', () => {
    const groups = groupSettings([
      { key: 'operating_fee_max_usd', type: 'static' },
      { key: 'pillar_weight_financial', type: 'static' },
      { key: 'benchmark_account_age_days', type: 'static' },
      { key: 'no_history_score_defaults', type: 'static' },
      { key: 'no_history_score_repaid_on_time', type: 'static' },
      { key: 'pillar_weight_identity', type: 'static' },
      { key: 'operating_fee_rate', type: 'static' }
    ]);
    expect(groups.map((g) => [g.title, g.settings.map((s) => s.key)])).toEqual([
      ['Trust Score', ['pillar_weight_identity', 'pillar_weight_financial', 'benchmark_account_age_days', 'no_history_score_repaid_on_time', 'no_history_score_defaults']],
      ['Operating fee', ['operating_fee_rate', 'operating_fee_max_usd']]
    ]);
    const parts = groups[0]!.parts!;
    expect(parts.map((p) => p.title)).toEqual(['Pillar weights', 'Identity', 'Financial']);
    // KYC, phone and proof of address have nothing to set: they are only in the weights table
    expect(parts[1]!.items.map((i) => [i.key, i.setting?.key])).toEqual([['benchmark_account_age_days', 'benchmark_account_age_days']]);
    // each no-history metric has its own setting, one row each
    expect(parts[2]!.items.map((i) => i.key)).toEqual(['no_history_score_repaid_on_time', 'no_history_score_defaults']);
  });

  it('keeps each Activity metric\'s settings together, one row per setting', () => {
    const activity = TRUST_SCORE_PARTS.find((p) => p.title === 'Activity')!;
    expect(activity.items.map((i) => i.key)).toEqual([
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
    ]);
    expect(activity.metrics!.map((m) => m.name)).toEqual(['Deposit transactions', 'Deposit volume', 'Locked savings frequency', 'Active weeks', 'BLOCKS staked', 'LP held']);
  });

  it('lists each part on its own when choosing a setting', () => {
    const groups = pickerGroups([
      { key: 'pillar_weight_identity', type: 'static' },
      { key: 'benchmark_lp_held', type: 'static' },
      { key: 'claim_grace_days', type: 'static' }
    ]);
    expect(groups.map((g) => g.title)).toEqual(['Trust Score · Pillar weights', 'Trust Score · Activity', 'Claims']);
  });

  it('lists the loan minimums as their own rows under Financial', () => {
    const financial = TRUST_SCORE_PARTS.find((p) => p.title === 'Financial')!;
    expect(financial.items.map((i) => i.key).slice(0, 3)).toEqual(['benchmark_loans_taken', 'min_loan_amount_usdt', 'min_loan_length_days']);
    expect(settingHelp('min_loan_amount_usdt', 1)).toBe('An on-chain loan that borrowed less than 1 USDT is not counted.');
    expect(settingHelp('min_loan_length_days', 0)).toBe('No minimum: an on-chain loan is not left out for being short.');
    expect(settingHelp('min_loan_length_days', 30)).toBe('An on-chain loan due less than 30 days after it opened is not counted.');
  });

  it('points a setting that applies at once to that list', () => {
    const groups = groupSettings([{ key: 'benchmark_lp_held', type: 'dynamic' }, { key: 'pillar_weight_identity', type: 'static' }]);
    const activity = groups[0]!.parts!.find((p) => p.title === 'Activity')!;
    expect(activity.items).toEqual([{ key: 'benchmark_lp_held', atOnce: true }]);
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
    const keys = [
      'network_default_bands',
      'network_default_weight_mutual_trust',
      'network_default_weight_trust',
      'network_default_weight_connection',
      'network_default_weight_referral',
      'network_default_max_points_per_default',
      'network_default_total_cap',
      'network_default_fade_months'
    ];
    const groups = groupSettings(keys.map((key) => ({ key, type: 'static' })));
    expect(groups.map((g) => g.title)).toEqual(['Trust Score']);
    const part = groups[0]!.parts!.find((p) => p.title === NETWORK_DEFAULT)!;
    expect(part.wide).toBe(true);
    expect(part.items.map((i) => [i.label, i.setting?.key])).toEqual([
      ['Band table', 'network_default_bands'],
      ['Mutual Trust', 'network_default_weight_mutual_trust'],
      ['Trust', 'network_default_weight_trust'],
      ['Connection', 'network_default_weight_connection'],
      ['Referral', 'network_default_weight_referral'],
      ['Most points per default', 'network_default_max_points_per_default'],
      ['Most points from all defaults', 'network_default_total_cap'],
      ['Fade months', 'network_default_fade_months']
    ]);
    // the band table's version is never a value to pick for a change set
    expect(pickerGroups(keys.map((key) => ({ key, type: 'static' })))[0]!.settings.map((s) => s.key)).not.toContain('network_default_bands');
  });

  // the seven Identity weights, with account age's change waiting
  const IDENTITY_WEIGHTS = [
    ['Basic information', 'metric_weight_basic_information', 10],
    ['Identity verification', 'metric_weight_identity_verified', 25],
    ['Contact verification', 'metric_weight_contact_verified', 15],
    ['Residence verification', 'metric_weight_residence_verified', 15],
    ['Tax and income verification', 'metric_weight_tax_and_income_verified', 15],
    ['Next of kin verification', 'metric_weight_next_of_kin_verified', 10],
    ['Account age', 'metric_weight_account_age', 10]
  ] as const;
  const identityWeights = () => IDENTITY_WEIGHTS.map(([, key, value]) => ({ key: key as string, type: 'static', value: value as number, changePending: key === 'metric_weight_account_age' }));
  const identityPart = (groups: ReturnType<typeof groupSettings>) => groups[0]!.parts!.find((p) => p.title === 'Identity')!;

  it('shows a pillar\'s metric weights as a table, with the weights in force beside each metric', () => {
    const groups = groupSettings([...identityWeights(), { key: 'kyc_verified_needs_identity', type: 'static', value: 1 }, { key: 'benchmark_account_age_days', type: 'static', value: 1825 }]);
    expect(groups.map((g) => g.title)).toEqual(['Trust Score']);
    const identity = identityPart(groups);
    expect(identity.weights!.map((w) => [w.name, w.key, w.weight])).toEqual(IDENTITY_WEIGHTS);
    // the weights are the part's settings too, so what's waiting is counted and they can be picked for a change set
    expect(identity.settings.map((s) => s.key)).toEqual([...IDENTITY_WEIGHTS.map(([, key]) => key), 'kyc_verified_needs_identity', 'benchmark_account_age_days']);
    // below the table only the settings, never a weight again
    expect(identity.items.map((i) => i.key)).toEqual(['kyc_verified_needs_identity', 'benchmark_account_age_days']);
    expect(metricWeightTotal(identity.weights!, Object.fromEntries(identity.weights!.map((w) => [w.key, String(w.weight)])))).toBe('100');
    const financial = ['loans_taken', 'loans_repaid_on_time', 'defaults', 'external_credit'].map((k) => ({ key: `metric_weight_${k}`, type: 'static', value: 25 }));
    expect(pickerGroups(financial).map((g) => g.title)).toEqual(['Trust Score · Financial']);
  });

  it('lists every metric of a pillar when one weight applies at once, so none is hidden', () => {
    const identity = identityPart(groupSettings(identityWeights().map((s, i) => (i ? s : { ...s, type: 'dynamic' }))));
    expect(identity.weights).toBeUndefined();
    expect(identity.metrics!.map((m) => [m.name, m.weight, m.setting?.key, m.atOnce])).toEqual(IDENTITY_WEIGHTS.map(([name, key, weight], i) => [name, weight, i ? key : undefined, i ? undefined : true]));
    expect(identity.rules).toMatch(/Each KYC item scores 100 when it is complete\./);
  });

  it('shows no weights table for a pillar with only some of its weights, which could not be checked against 100', () => {
    const groups = groupSettings([...identityWeights().slice(0, 6), { key: 'benchmark_account_age_days', type: 'static', value: 1825 }]);
    expect(identityPart(groups).weights).toBeUndefined();
    // the weights it has still show, in the group's list of settings
    expect(groups[0]!.settings.map((s) => s.key)).toContain('metric_weight_identity_verified');
  });

  it('leaves out the KYC settings the KYC items replaced', () => {
    const old = ['kyc_verified_min_points', 'metric_weight_kyc_verified', 'metric_weight_phone_verified', 'metric_weight_proof_of_address'];
    expect(groupSettings(old.map((key) => ({ key, type: 'static', value: 1 })))).toEqual([]);
    for (const key of old) expect(settingName(key)).not.toMatch(/points/i);
  });

  it('shows and takes whether a KYC item is needed as yes or no', () => {
    expect(settingValue('kyc_verified_needs_contact', 1)).toBe('Yes');
    expect(settingValue('kyc_verified_needs_contact', '0')).toBe('No');
    expect(valueWithUnit('kyc_verified_needs_contact', 0)).toBe('No');
    expect(settingValue('kyc_verified_needs_contact', undefined)).toBe('—');
    expect(settingName('kyc_verified_needs_contact')).toBe('Contact verification needed for verified status');
    expect(settingHelp('kyc_verified_needs_contact', 1)).toMatch(/^A member shows as verified only once contact verification is complete\./);
    expect(settingHelp('kyc_verified_needs_residence', 0)).toMatch(/^A member can show as verified without residence verification\./);
    expect(settingText({ key: 'kyc_verified_needs_contact', value: 1, description: 'x' })).toMatch(/^A member shows as verified only once contact verification is complete\. At least one item must stay Yes\./);
    expect(readValue('', 'kyc_verified_needs_contact')).toEqual({ error: 'Choose Yes or No.' });
    expect(readValue('0', 'kyc_verified_needs_contact')).toEqual({ value: 0 });
  });

  it('knows each pillar\'s 20 metric weights and that they total 100', () => {
    expect(Object.entries(METRIC_WEIGHTS).map(([p, keys]) => [p, keys.length])).toEqual([
      ['Identity', 7],
      ['Relationship', 3],
      ['Activity', 6],
      ['Financial', 4]
    ]);
    expect(metricWeightPillar('metric_weight_lp_held')).toBe('Activity');
    expect(metricWeightPillar('pillar_weight_activity')).toBeUndefined();
    expect(WEIGHT_GROUPS.map((g) => [g.label, g.total])).toEqual([
      ['four pillar weights', '1'],
      ['Identity metric weights', '100'],
      ['Relationship metric weights', '100'],
      ['Activity metric weights', '100'],
      ['Financial metric weights', '100']
    ]);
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

  it('says what the safety factor is and takes 0 to 10', () => {
    expect(settingName('pool_safety_factor')).toBe('Safety factor');
    expect(settingValue('pool_safety_factor', '5.000000000000000000')).toBe('5');
    expect(settingText({ key: 'pool_safety_factor', value: 5, description: 'As described' })).toBe('The maximum multiplier of the money the pool has, from 0 to 10. At 5, the pool never guarantees more than 5 times that money.');
    expect(settingHelp('pool_safety_factor', 0)).toMatch(/At 0, the pool guarantees nothing new/);
    expect(valueHint('pool_safety_factor')).toBe('A number from 0 to 10, such as 5.');
    for (const [typed, value] of [['0', 0], ['2.5', 2.5], ['10', 10]] as const) expect(readValue(typed, 'pool_safety_factor')).toEqual({ value });
    expect(readValue('10.1', 'pool_safety_factor')).toEqual({ error: 'Enter a number from 0 to 10.' });
    expect(readValue('300', 'liquidity_ratio')).toEqual({ value: 300 });
    expect(readValue('25%', 'liquidity_ratio')).toHaveProperty('error');
    expect(settingText({ key: 'liquidity_ratio', value: 1, description: 'As described' })).toBe('As described');
    expect(settingName('target_utilization')).toContain("members' backing");
    expect(settingHelp('target_utilization', 0.7)).toMatch(/70% of members' uncommitted backing.*not the pool's own money/);
  });

  it('has the LP haircut and the price averaging hours each as its own item, needing two admins', () => {
    const groups = groupSettings([
      { key: 'lp_haircut', type: 'static', value: '1' },
      { key: 'blocks_haircut', type: 'static', value: '1' },
      { key: 'blocks_price_average_hours', type: 'static', value: '24' },
      { key: 'valuation_blocks_price_change', type: 'static', value: '0.05' }
    ]);
    expect(groups.find((g) => g.title === 'Maximum Guarantee')!.parts!.find((p) => p.title === 'Haircuts')!.settings.map((s) => s.key)).toEqual(['blocks_haircut', 'lp_haircut']);
    expect(groups.find((g) => g.title === 'Valuation')!.settings.map((s) => s.key)).toEqual(['blocks_price_average_hours', 'valuation_blocks_price_change']);
    expect(settingName('lp_haircut')).toBe('LP haircut');
    expect(settingText({ key: 'lp_haircut', value: '0.8', description: 'As described' })).toMatch(/BLOCKS half and its USDT half, counts at 80% of its value/);
    expect(valueWithUnit('blocks_price_average_hours', '24')).toBe('24 hours');
    expect(settingText({ key: 'blocks_price_average_hours', value: '24', description: 'As described' })).toMatch(/average BLOCKS price over the last 24 hours,/);
    expect(settingHelp('blocks_price_average_hours', 1)).toMatch(/over the last hour,/);
    expect(valueHint('blocks_price_average_hours')).toBe('A whole number of hours from 1 to 168, such as 24.');
  });

  it('has the safety factor in its own item, and keeps the old limit only for its history', () => {
    expect(SETTING_GROUPS.find((g) => g.title === MONEY_WE_CAN_GUARANTEE)?.keys).toEqual(['pool_safety_factor']);
    expect(groupSettings([{ key: 'pool_utilization_limit', value: 1 }])).toEqual([]);
    expect(settingValue('pool_utilization_limit', '3.000000000000000000')).toBe('300%');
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

describe('metric weights form', () => {
  const rows = [
    { name: 'Loans taken', key: 'metric_weight_loans_taken', weight: 10 },
    { name: 'Repaid on time', key: 'metric_weight_loans_repaid_on_time', weight: 40 },
    { name: 'Defaults', key: 'metric_weight_defaults', weight: 30 },
    { name: 'External credit', key: 'metric_weight_external_credit', weight: 20 }
  ];
  const typed = (...values: string[]) => Object.fromEntries(rows.map((r, i) => [r.key, values[i]!]));

  it('keeps a running total, counting what is not yet a whole number as 0', () => {
    expect(metricWeightTotal(rows, typed('10', '40', '30', '20'))).toBe('100');
    expect(metricWeightTotal(rows, typed('20', '40', '30', '20'))).toBe('110');
    expect(metricWeightTotal(rows, typed('', '40', '3.5', '20'))).toBe('60');
  });

  it('blocks a proposal unless the weights are whole numbers that total 100', () => {
    expect(checkMetricWeights(rows, typed('20', '40', '30', '20'))).toEqual({ error: 'The weights must total 100, but total 110.' });
    expect(checkMetricWeights(rows, typed('10.5', '40', '29.5', '20'))).toEqual({ error: 'Loans taken: enter a whole number from 0 to 100.' });
    expect(checkMetricWeights(rows, typed('101', '0', '0', '0'))).toEqual({ error: 'Loans taken: enter a whole number from 0 to 100.' });
    expect(checkMetricWeights(rows, typed('10', '40', '', '20'))).toEqual({ error: 'Defaults: enter a whole number from 0 to 100.' });
    expect(checkMetricWeights(rows, typed('10', '40', '30', '20'))).toEqual({ error: 'Change at least one weight.' });
  });

  it('proposes only the weights that changed, as one change set', () => {
    expect(checkMetricWeights(rows, typed('20', ' 40 ', '20', '20'))).toEqual({
      changes: [
        { key: 'metric_weight_loans_taken', value: 20 },
        { key: 'metric_weight_defaults', value: 20 }
      ]
    });
  });
});

describe('setting names', () => {
  // every setting the GP API holds (pool_parameters, through V60, and the LP haircut and price averaging hours)
  const KNOWN_KEYS = [
    'active_weeks_min_deposit_usdt', 'active_weeks_period_days', 'alert_reader_failures', 'alert_refund_count',
    'alert_refund_held_hours', 'alert_refund_window_hours', 'anv_network_share', 'anv_worth_multiplier', 'base_default_rate',
    'base_default_rate_calculated', 'benchmark_account_age_days', 'benchmark_active_weeks', 'benchmark_blocks_staked',
    'benchmark_deposit_count', 'benchmark_deposit_volume', 'benchmark_loans_taken', 'benchmark_lock_weeks',
    'benchmark_longevity_days', 'benchmark_lp_held', 'benchmark_network_size', 'benchmark_network_value', 'blocks_haircut',
    'blocks_price_average_hours', 'lp_haircut', 'book_ratio_alert_level', 'buffer_multiplier_floor', 'ceiling_recalc_backing_change', 'ceiling_recalc_network_value_change',
    'ceiling_recalc_outstanding_change', 'ceiling_snapshot_change', 'claim_grace_days', 'claim_waiting_days',
    'connection_requests_per_day', 'deposit_count_min_usdt', 'deposit_count_period_days', 'deposit_volume_min_usdt',
    'deposit_volume_period_days', 'factor_refresh_seconds', 'interaction_lookback_days', 'interaction_min_usdt',
    'invite_max_unused', 'invite_token_ttl_hours', 'kes_deposit_haircut', 'kyc_verified_needs_basic_information', 'kyc_verified_needs_identity', 'kyc_verified_needs_contact',
    'kyc_verified_needs_residence', 'kyc_verified_needs_tax_and_income', 'kyc_verified_needs_next_of_kin', 'liquid_funds_blocks_haircut', 'liquidity_ratio',
    'liquidity_ratio_calculated', 'list_requests_pending_max', 'lock_weeks_period_days', 'lp_average_days', 'max_activity_bonus',
    'max_guarantee_decimals', 'max_tenure_months', 'metric_weight_account_age', 'metric_weight_active_weeks',
    'metric_weight_blocks_staked', 'metric_weight_defaults', 'metric_weight_deposit_transactions', 'metric_weight_deposit_volume',
    'metric_weight_external_credit', 'metric_weight_basic_information', 'metric_weight_identity_verified', 'metric_weight_contact_verified', 'metric_weight_loans_repaid_on_time',
    'metric_weight_loans_taken', 'metric_weight_locked_savings_frequency', 'metric_weight_lp_held', 'metric_weight_network_size',
    'metric_weight_network_value', 'metric_weight_residence_verified', 'metric_weight_tax_and_income_verified', 'metric_weight_next_of_kin_verified',
    'metric_weight_relationship_longevity', 'lock_weeks_min_blocks', 'active_weeks_min_lock_blocks', 'active_weeks_min_payment_blocks',
    'active_weeks_min_payment_usdt', 'activity_multiplier_min_payment_blocks', 'activity_multiplier_min_payment_usdt',
    'min_loan_amount_usdt', 'min_loan_length_days', 'min_tenure_months', 'network_default_bands', 'network_default_fade_months', 'network_default_max_points_per_default',
    'network_default_total_cap', 'network_default_weight_connection', 'network_default_weight_mutual_trust',
    'network_default_weight_referral', 'network_default_weight_trust', 'no_history_score_defaults',
    'no_history_score_external_credit', 'no_history_score_repaid_on_time', 'operating_fee_max_usd', 'operating_fee_min_usd',
    'operating_fee_rate', 'pillar_weight_activity', 'pillar_weight_financial', 'pillar_weight_identity',
    'pillar_weight_relationship', 'pool_safety_factor', 'pool_wallet_watch_days', 'qualified_txn_period_days', 'quote_validity_seconds',
    'recovery_rate', 'recovery_rate_calculated', 'relationship_warning_days', 'reserve_window_days', 'suggestion_active_days',
    'suggestion_list_size', 'target_qualified_transactions', 'target_utilization', 'tenure_step_months',
    'valuation_blocks_price_change', 'valuation_kes_rate_change', 'vault_savings_haircut', 'weight_connection',
    'weight_connection_pending', 'weight_connection_rejected', 'weight_mutual_trust', 'weight_mutual_trust_pending',
    'weight_mutual_trust_rejected', 'weight_referral', 'weight_referral_pending', 'weight_referral_rejected', 'weight_trust',
    'weight_trust_pending', 'weight_trust_rejected'
  ];
  // retired by V50, V51 and V60
  const RETIRED = ['pool_utilization_limit', 'activity_period_days', 'book_ratio_target', 'ceiling_recalc_change', 'deposit_period_days', 'min_deposit_usdt', 'no_history_score', 'valuation_price_change', 'min_lock_blocks', 'min_qualified_txn_blocks', 'min_qualified_txn_usdt', 'kyc_verified_min_points', 'metric_weight_kyc_verified', 'metric_weight_phone_verified', 'metric_weight_proof_of_address'];

  it('gives every known setting a readable name', () => {
    expect(KNOWN_KEYS).toHaveLength(133);
    const grouped = SETTING_GROUPS.flatMap((g) => g.keys);
    for (const key of new Set([...KNOWN_KEYS, ...grouped])) {
      expect(SETTING_NAMES[key], key).toBeTruthy();
      expect(settingName(key)).not.toMatch(/_/);
    }
    expect(settingName('anv_network_share')).toBe('Network share');
  });

  it('places every split setting under its own item and no longer knows the retired ones', () => {
    const grouped = SETTING_GROUPS.flatMap((g) => g.keys);
    const split = ['no_history_score_', 'deposit_count_', 'deposit_volume_', 'lock_weeks_', 'active_weeks_', 'valuation_', 'ceiling_', 'network_default_weight_'];
    for (const key of KNOWN_KEYS.filter((k) => split.some((prefix) => k.startsWith(prefix))).concat('buffer_multiplier_floor', 'book_ratio_alert_level')) {
      expect(grouped, key).toContain(key);
    }
    for (const key of RETIRED) {
      expect(SETTING_NAMES[key], key).toBeUndefined();
      // its history still reads by name
      expect(RETIRED_SETTING_NAMES[key], key).toBeTruthy();
      expect(settingName(key)).toBe(RETIRED_SETTING_NAMES[key]);
      expect(grouped, key).not.toContain(key);
    }
    const partOf = (key: string) => TRUST_SCORE_PARTS.find((p) => p.items.some((i) => i.key === key))?.title;
    expect(partOf('kyc_verified_needs_identity')).toBe('Identity');
    expect(partOf('no_history_score_external_credit')).toBe('Financial');
    expect(partOf('active_weeks_period_days')).toBe('Activity');
    expect(partOf('network_default_weight_referral')).toBe(NETWORK_DEFAULT);
    const groupOf = (key: string) => SETTING_GROUPS.find((g) => g.keys.includes(key))?.title;
    expect(groupOf('activity_multiplier_min_payment_usdt')).toBe('Maximum Guarantee');
    expect(groupOf('valuation_kes_rate_change')).toBe('Valuation');
    expect(groupOf('ceiling_recalc_outstanding_change')).toBe('Ceilings');
    expect(groupOf('buffer_multiplier_floor')).toBe('Pricing inputs');
    expect(groupOf('book_ratio_alert_level')).toBe('Pool upkeep and alerts');
  });
});

describe('settings list', () => {
  it('shows each value with its unit', () => {
    expect(valueWithUnit('deposit_count_period_days', 182)).toBe('182 days');
    expect(valueWithUnit('no_history_score_defaults', 10)).toBe('10 out of 100');
    expect(valueWithUnit('deposit_volume_min_usdt', 1)).toBe('1 USDT');
    expect(valueWithUnit('benchmark_loans_taken', 10)).toBe('10 loans');
    expect(valueWithUnit('benchmark_network_size', 1)).toBe('1 link');
    expect(valueWithUnit('valuation_blocks_price_change', 0.01)).toBe('0.01');
    // a setting with no unit, or no value, as it is
    expect(valueWithUnit('claim_grace_days', 7)).toBe('7');
    expect(valueWithUnit('benchmark_loans_taken', undefined)).toBe('—');
  });

  it('explains each setting in one line, with an example from its value', () => {
    expect(settingHelp('benchmark_loans_taken', 10)).toBe('Loans for a full score. 5 loans scores half.');
    expect(settingHelp('deposit_count_period_days', 182)).toBe('Deposits made in the last 182 days count for Deposit transactions.');
    expect(settingHelp('active_weeks_period_days', 365)).toBe('Weeks with Lipa activity count over the last 52 calendar weeks.');
    expect(settingHelp('lock_weeks_min_blocks', 0.01)).toBe('A savings lock makes its week count for Locked savings frequency from 0.01 BLOCKS.');
    expect(settingHelp('activity_multiplier_min_payment_usdt', 0.3)).toBe('A Lipa payment in USDT or by M-Pesa counts toward the Activity multiplier from 0.3 USDT.');
    expect(settingHelp('valuation_kes_rate_change', 0.01)).toBe('A KES rate move over 1% revalues every member.');
    expect(settingHelp('network_default_weight_connection', 0.5)).toBe('A Connection voucher loses 50% of the band points.');
    // shares read as plain percents, never float noise
    expect(settingHelp('valuation_kes_rate_change', 0.07)).toBe('A KES rate move over 7% revalues every member.');
    expect(settingHelp('pillar_weight_identity', 0.29)).toBe('Identity is 29% of the Trust Score. The four pillar weights total 1.');
    // none for a setting the portal has no line for: its description is shown instead
    expect(settingHelp('claim_grace_days', 7)).toBeUndefined();
  });

  it('has a unit and a line for every Trust Score setting', () => {
    for (const part of TRUST_SCORE_PARTS) {
      for (const item of part.items) {
        if (item.key === 'network_default_bands' || part.title === NETWORK_DEFAULT && item.key.startsWith('network_default_') && !item.key.includes('weight')) continue;
        expect(SETTING_DETAILS[item.key], item.key).toBeDefined();
        expect(settingHelp(item.key, 10)).not.toMatch(/weight \d/i);
      }
    }
  });

  it('reads an unknown key as a name, never blank', () => {
    expect(settingName('new_cap_days')).toBe('New cap days');
    expect(settingName(undefined)).toBe('—');
  });

  it('carries no decision, issue, PR or ADR references', () => {
    for (const name of [...Object.values(SETTING_NAMES), ...Object.values(RETIRED_SETTING_NAMES)]) expect(name).not.toMatch(/D-\d{2,}|#\d+|\bPR\b|\bADR\b/);
  });
});
