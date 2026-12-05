export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  CATEGORY_WEIGHTS: Record<string, number>;
  STRONG_CATEGORIES: string[];
  WEAK_CATEGORIES: string[];
  fitted_farm_constants: {
    category: Record<string, { setup_minutes: number; weekly_minutes: number; setup_transactions: number; weekly_transactions: number }>;
    cost_tiers: { min_tvl_usd: number; test_position_usd: number; target_position_usd: number }[];
    default_cost_tier: { test_position_usd: number; target_position_usd: number };
    gas_tiers: Record<string, { chains: string[]; range_usd: [number, number]; estimate_usd: number }>;
    default_gas_tier: string;
    buffer_min_usd: number;
    buffer_rate: number;
    setup_hours_range: [number, number];
    weekly_hours_range: [number, number];
    minutes_per_hour: number;
    currency_scale: number;
    days_per_week: number;
    hold_weeks_range: [number, number];
    extra_chain_review_minutes: number;
    verification_minutes: number;
    withdrawal_test_minutes: number;
    withdrawal_test_transactions: number;
    exit_review_minutes: number;
    news_minutes_weekly: number;
    upkeep_weeks: number;
    cost_basis: string;
  };
}

export interface FittedFactor {
  multiplier: number;
  sample_count: number;
  median_ratio: number | null;
  status: 'fitted' | 'thin sample' | 'no samples' | 'zero baseline';
}

export interface FittedModel extends ModelConstants {
  fitted_category_weights: Record<string, FittedFactor>;
  fitted_growth_premium: Record<string, FittedFactor>;
  fitted_age_buckets: Record<string, FittedFactor>;
  peers_record: { live_samples: number; token_share: number; overall_median_ratio: number; snapshot_samples: number };
  token_odds_fit: {
    smoothing: number;
    clamp: [number, number];
    token_definition: string;
    age_tvl_cells: Record<string, { sample_count: number; token_count: number }>;
    category_token_share: Record<string, number>;
    tvl_buckets: string[];
  };
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number;
  implied_value_usd: number;
  token_odds: number;
  expected_value_usd: number;
  farm_total_cost_usd: number;
  suggested_initial_position_usd: number;
  target_position_usd: number;
  monthly_gas_usd: number;
  farm_buffer_usd: number;
  farm_monthly_transactions: number;
  farm_gas_usd_per_transaction: number;
  farm_hours_setup: number;
  farm_hours_weekly: number;
  watchlist: boolean;
  score_usd: number;
  ci_low_usd: number;
  ci_high_usd: number;
  confidence: 'high' | 'medium' | 'low';
  comparable_median_ratio: number;
  score_factors: {
    tvl_usd: number;
    growth_applied: number;
    age_factor: number;
    category_weight: number;
    chain_bonus: number;
    comparable_component: number;
  };
  growth_multiplier: number;
  maturity_multiplier: number;
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: FittedModel;
  model_version: string;
  fitted_category_weights: FittedModel['fitted_category_weights'];
  fitted_growth_premium: FittedModel['fitted_growth_premium'];
  fitted_age_buckets: FittedModel['fitted_age_buckets'];
  peers_record: FittedModel['peers_record'];
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

export const MODEL: ModelConstants = {
  // Empty legacy fields; valuation uses only snapshot-fitted factors.
  CATEGORY_WEIGHTS: {},
  STRONG_CATEGORIES: [],
  WEAK_CATEGORIES: [],
  fitted_farm_constants: {
    category: {
      DEXs: { setup_minutes: 30, weekly_minutes: 15, setup_transactions: 3, weekly_transactions: 1 },
      Lending: { setup_minutes: 25, weekly_minutes: 10, setup_transactions: 2, weekly_transactions: 1 },
      CDP: { setup_minutes: 40, weekly_minutes: 15, setup_transactions: 3, weekly_transactions: 1 },
      Perps: { setup_minutes: 35, weekly_minutes: 20, setup_transactions: 3, weekly_transactions: 2 },
      default: { setup_minutes: 30, weekly_minutes: 15, setup_transactions: 2, weekly_transactions: 1 },
    },
    cost_tiers: [
      { min_tvl_usd: 1e9, test_position_usd: 100, target_position_usd: 500 },
      { min_tvl_usd: 50e6, test_position_usd: 50, target_position_usd: 250 },
      { min_tvl_usd: 0, test_position_usd: 25, target_position_usd: 100 },
    ],
    default_cost_tier: { test_position_usd: 10, target_position_usd: 50 },
    gas_tiers: {
      ethereum: { chains: ['Ethereum', 'Ethereum Mainnet'], range_usd: [3, 8], estimate_usd: 5 },
      solana: { chains: ['Solana'], range_usd: [0.02, 0.02], estimate_usd: 0.02 },
      l2: { chains: ['Base', 'Arbitrum', 'Arbitrum One', 'Optimism', 'OP Mainnet', 'Polygon zkEVM', 'zkSync Era', 'ZKsync Era', 'Starknet', 'Scroll', 'Linea', 'Blast', 'Mantle', 'Manta', 'Mode', 'Metis', 'Boba', 'Zora', 'Fraxtal', 'Unichain', 'Soneium', 'World Chain', 'Abstract'], range_usd: [0.1, 0.5], estimate_usd: 0.25 },
      other: { chains: [], range_usd: [0.5, 2], estimate_usd: 1 },
    },
    default_gas_tier: 'other',
    buffer_min_usd: 25,
    buffer_rate: 0.25,
    setup_hours_range: [0.5, 3],
    weekly_hours_range: [0.25, 1],
    minutes_per_hour: 60,
    currency_scale: 100,
    days_per_week: 7,
    hold_weeks_range: [4, 52],
    extra_chain_review_minutes: 15,
    verification_minutes: 10,
    withdrawal_test_minutes: 10,
    withdrawal_test_transactions: 1,
    exit_review_minutes: 5,
    news_minutes_weekly: 5,
    upkeep_weeks: 4,
    cost_basis: 'Deterministic planning assumptions, not observed quotes. TVL tier selects a test position and first-month target (test capital is part of the target, not added twice). Gas = first-chain tier estimate × (category setup transactions + withdrawal test + upkeep weeks × weekly transactions). Buffer = max(buffer_min_usd, buffer_rate × (target + gas)). First-month total = target position + gas + buffer; position is capital at risk, not a fee. Bridging, trading fees and funding are not separately priced. Hours sum category tasks and chain review time, then clamp to the exposed ranges.',
  },
};

export const MODEL_VERSION = '4.0.0';

export function isPreToken(p: SnapshotProtocol): boolean {
  return !p.gecko_id && !p.symbol;
}

export function ageDays(listedAt: string | null, asOf: string): number {
  if (!listedAt) return 365 * 10;
  const snapshotTime = Date.parse(asOf);
  const listedTime = Date.parse(listedAt);
  if (!Number.isFinite(snapshotTime) || !Number.isFinite(listedTime)) {
    throw new SnapshotError('Invalid snapshot as_of or protocol listed_at date');
  }
  return Math.max(0, Math.floor((snapshotTime - listedTime) / (1000 * 60 * 60 * 24)));
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function growthBucket(change: number | null): string {
  return change === null || change <= 0 ? 'null/<=0' : change <= 10 ? '0-10' : change <= 25 ? '10-25' : '>25';
}

function ageBucket(age: number): string {
  return age < 180 ? '0-180d' : age < 540 ? '180-540d' : age < 1080 ? '540-1080d' : 'older';
}

function tvlBucket(tvl: number): string {
  return tvl < 50e6 ? '<50M' : tvl < 250e6 ? '50-250M' : tvl < 1e9 ? '250M-1B' : '>=1B';
}

function hasToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null || !isPreToken(p);
}

export function fitModel(snapshot: Snapshot): FittedModel {
  const live = snapshot.protocols.filter(p => p.mcap_usd !== null && p.tvl_usd > 0);
  const overallMedian = median(live.map(p => p.mcap_usd! / p.tvl_usd)) ?? 1;
  const fit = (peers: SnapshotProtocol[], category = false): FittedFactor => {
    const ratio = median(peers.map(p => p.mcap_usd! / p.tvl_usd));
    const thin = category && peers.length < 5;
    const multiplier = thin || ratio === null || overallMedian <= 0 ? 1 : ratio / overallMedian;
    return {
      multiplier: category ? Math.max(0.6, Math.min(1.8, multiplier)) : multiplier,
      sample_count: peers.length,
      median_ratio: ratio,
      status: thin ? 'thin sample' : ratio === null ? 'no samples' : overallMedian <= 0 ? 'zero baseline' : 'fitted',
    };
  };
  const categories = [...new Set(snapshot.protocols.map(p => p.category))].sort();
  const categoryWeights: Record<string, FittedFactor> = {};
  const categoryTokenShare: Record<string, number> = {};
  for (const category of categories) {
    categoryWeights[category] = fit(live.filter(p => p.category === category), true);
    const peers = snapshot.protocols.filter(p => p.category === category);
    categoryTokenShare[category] = peers.filter(hasToken).length / peers.length;
  }
  const growthPremium: Record<string, FittedFactor> = {};
  for (const bucket of ['null/<=0', '0-10', '10-25', '>25']) {
    growthPremium[bucket] = fit(live.filter(p => growthBucket(p.change_7d) === bucket));
  }
  const ageBuckets: Record<string, FittedFactor> = {};
  const cells: FittedModel['token_odds_fit']['age_tvl_cells'] = {};
  const tvlBuckets = ['<50M', '50-250M', '250M-1B', '>=1B'];
  for (const bucket of ['0-180d', '180-540d', '540-1080d', 'older']) {
    ageBuckets[bucket] = fit(live.filter(p => ageBucket(ageDays(p.listed_at, snapshot.as_of)) === bucket));
    for (const tvl of tvlBuckets) {
      const peers = snapshot.protocols.filter(p => ageBucket(ageDays(p.listed_at, snapshot.as_of)) === bucket && tvlBucket(p.tvl_usd) === tvl);
      cells[`${bucket}|${tvl}`] = { sample_count: peers.length, token_count: peers.filter(hasToken).length };
    }
  }
  return {
    ...MODEL,
    fitted_category_weights: categoryWeights,
    fitted_growth_premium: growthPremium,
    fitted_age_buckets: ageBuckets,
    peers_record: {
      live_samples: live.length,
      token_share: snapshot.protocols.length ? snapshot.protocols.filter(hasToken).length / snapshot.protocols.length : 0,
      overall_median_ratio: overallMedian,
      snapshot_samples: snapshot.protocols.length,
    },
    token_odds_fit: {
      smoothing: 5,
      clamp: [0.05, 0.9],
      token_definition: 'Current token evidence: mcap_usd non-null or gecko_id/symbol present; a snapshot token share, not an eventual-launch probability. Missing listed_at uses the older age bucket.',
      age_tvl_cells: cells,
      category_token_share: categoryTokenShare,
      tvl_buckets: tvlBuckets,
    },
  };
}

function scoreFactors(p: SnapshotProtocol, categoryMedian: number, age: number, model: FittedModel): RadarRow['score_factors'] {
  const ageFactor = model.fitted_age_buckets[ageBucket(age)]?.multiplier ?? 1;
  return {
    tvl_usd: p.tvl_usd,
    growth_applied: model.fitted_growth_premium[growthBucket(p.change_7d)]?.multiplier ?? 1,
    age_factor: ageFactor,
    category_weight: model.fitted_category_weights[p.category]?.multiplier ?? 1,
    chain_bonus: Math.min(1.4, 1 + 0.05 * Math.max(0, p.chains.length - 1)),
    comparable_component: p.tvl_usd * categoryMedian * ageFactor,
  };
}

export function impliedValue(p: SnapshotProtocol, categoryMedian: number, asOf: string, model: FittedModel = fitModel({ as_of: asOf, protocols: [], source: '', floor_usd: 0, watchlist: [] })): number {
  const factors = scoreFactors(p, categoryMedian, ageDays(p.listed_at, asOf), model);
  // Anchor both halves of the legacy blend to observed peer mcap/TVL ratios.
  // growth_applied is already a peer multiplier, not a percentage or an increment.
  const base = factors.tvl_usd * model.peers_record.overall_median_ratio * factors.growth_applied * factors.age_factor
    * factors.category_weight * factors.chain_bonus;
  return Math.floor(Math.max(1, 0.5 * base + 0.5 * factors.comparable_component));
}

export function parseSnapshot(json: string): Snapshot {
  try {
    return JSON.parse(json);
  } catch (e) {
    throw new SnapshotError('Invalid snapshot JSON');
  }
}

export function boardIssue(snapshot: Snapshot, rows: RadarRow[]): string | null {
  const slugs = new Set(rows.map(r => r.slug));
  for (const slug of snapshot.watchlist) {
    if (!slugs.has(slug)) return `Watchlist slug ${slug} missing from board`;
  }
  
  const ranks = rows.map(r => r.rank);
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] !== i + 1) return `Ranks must be 1..n`;
  }
  
  for (let i = 0; i < rows.length - 1; i++) {
    if (rows[i].implied_value_usd < rows[i + 1].implied_value_usd) {
      return `Board must be sorted by implied_value_usd descending`;
    }
  }
  
  for (const row of rows) {
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) {
      return `Implied value must be positive safe integer`;
    }
  }
  
  const firstVal = rows[0]?.implied_value_usd;
  if (rows.length > 0 && rows.every(r => r.implied_value_usd === firstVal)) {
    return `Refuse when all rows share one identical implied value`;
  }
  
  return null;
}

function farmPlan(p: SnapshotProtocol, age: number, constants = MODEL.fitted_farm_constants) {
  const chains = p.chains.slice(0, 3).join(', ') || 'the verified deployment chain (none is listed in this snapshot)';
  const primaryChain = p.chains[0] || 'the verified deployment chain';
   const hold = Math.max(constants.hold_weeks_range[0], Math.min(constants.hold_weeks_range[1], Math.ceil(age / constants.days_per_week)));
  const budget = constants.category[p.category] ?? constants.category.default;
   const gasTier = Object.values(constants.gas_tiers).find(tier => tier.chains.some(chain => chain.toLowerCase() === primaryChain.toLowerCase()))
     ?? constants.gas_tiers[constants.default_gas_tier];
   const gas = gasTier.estimate_usd;
  const verificationMinutes = constants.verification_minutes + Math.max(0, p.chains.length - 1) * constants.extra_chain_review_minutes;
  const setupGas = budget.setup_transactions * gas;
  const weeklyGas = budget.weekly_transactions * gas;
  const withdrawalGas = constants.withdrawal_test_transactions * gas;
   const position = constants.cost_tiers.find(tier => p.tvl_usd >= tier.min_tvl_usd) ?? constants.default_cost_tier;
   const roundUsd = (value: number) => Math.round(value * constants.currency_scale) / constants.currency_scale;
   const transactions = budget.setup_transactions + constants.withdrawal_test_transactions + constants.upkeep_weeks * budget.weekly_transactions;
   const monthlyGas = roundUsd(transactions * gas);
   const buffer = roundUsd(Math.max(constants.buffer_min_usd, constants.buffer_rate * (position.target_position_usd + monthlyGas)));
  let action: string;
  let weeklyCheck: string;
  switch (p.category) {
    case 'DEXs':
      action = 'provide liquidity in the deepest pool after checking pool TVL, recent volume, fees and both token contracts; start with a small position and account for impermanent loss';
      weeklyCheck = 'review pool volume, fees and price range; rebalance only when needed and avoid wash swaps';
      break;
    case 'Lending':
      action = 'supply the largest market with an asset you already hold; if you borrow, keep the health factor above 1.5 and leave enough collateral to absorb price swings';
      weeklyCheck = 'check utilization, supply rates and withdrawal liquidity; keep any borrowing health factor above 1.5';
      break;
    case 'CDP':
      action = 'open a vault with conservative LTV, well below the liquidation threshold; mint only a small amount and keep repayment funds available';
      weeklyCheck = 'review vault LTV, collateral prices and stability fees; repay debt or add collateral before nearing liquidation';
      break;
    case 'Perps':
      action = 'trade modest size with low leverage and keep a small open-interest position only while it fits your risk limit; budget for funding and set a clear exit level';
      weeklyCheck = 'review open interest, margin and funding; reduce exposure if costs rise and avoid churn just to generate volume';
      break;
    default:
      action = `deposit a small amount into the flagship vault for its ${p.category} offering after checking the underlying assets, withdrawal queue and strategy risks`;
      weeklyCheck = 'review the vault strategy, fees and withdrawal queue; add or rebalance a small deposit only if the strategy still suits you';
  }
  const steps = [
    `Open ${p.name}'s official app and compare deployments on ${chains}. Start on ${primaryChain} and confirm contract addresses. Budget ${verificationMinutes} minutes for verification; this read-only step costs $0 in gas.`,
    `On ${primaryChain}, use ${p.name} to ${action}. Start with a $${position.test_position_usd} test, then target $${position.target_position_usd} total capital after the withdrawal test; both amounts come from the TVL tier for $${p.tvl_usd} TVL. The test is part of the target, not extra spending. Allow ${budget.setup_minutes} minutes and about $${setupGas} in gas for ${budget.setup_transactions} entry and approval transactions.`,
    `Once each week, revisit ${p.name} on ${primaryChain}: ${weeklyCheck}. Log balances and any points in the official app. Budget ${budget.weekly_minutes} minutes and about $${weeklyGas} in gas for ${budget.weekly_transactions} transactions per weekly visit for ${constants.upkeep_weeks} weeks.`,
    `Plan a ${hold}-week hold window for ${p.name} on ${primaryChain}, derived from its ${age}-day snapshot age and bounded to ${constants.hold_weeks_range.join('–')} weeks. Spend ${constants.exit_review_minutes} minutes setting exit conditions ($0 gas). First-month budget: $${position.target_position_usd} position + $${monthlyGas} gas (${transactions} on-chain transactions × $${gas}, tier range $${gasTier.range_usd.join('–$')}) + $${buffer} buffer = $${roundUsd(position.target_position_usd + monthlyGas + buffer)}.`,
    `For ${p.name} on ${primaryChain}, use a separate wallet, limit approvals and test a small withdrawal before increasing size. Allow ${constants.withdrawal_test_minutes} minutes and about $${withdrawalGas} in gas for this withdrawal test.`,
    `Check ${p.name}'s official announcements and governance forum for token news on ${chains}, eligibility dates and claim rules. Bookmark verified links. Allow ${constants.news_minutes_weekly} minutes weekly; this read-only check costs $0 in gas.`,
  ];
  return {
    steps,
    total_cost_usd: roundUsd(position.target_position_usd + monthlyGas + buffer),
    initial_position_usd: position.test_position_usd,
    target_position_usd: position.target_position_usd,
    monthly_gas_usd: monthlyGas,
    buffer_usd: buffer,
    transactions,
    gas_usd_per_transaction: gas,
    hours_setup: Math.max(constants.setup_hours_range[0], Math.min(constants.setup_hours_range[1],
      (verificationMinutes + budget.setup_minutes + constants.exit_review_minutes + constants.withdrawal_test_minutes) / constants.minutes_per_hour)),
    hours_weekly: Math.max(constants.weekly_hours_range[0], Math.min(constants.weekly_hours_range[1],
      (budget.weekly_minutes + constants.news_minutes_weekly) / constants.minutes_per_hour)),
  };
}

export function farmSteps(p: SnapshotProtocol, age: number): string[] {
  return farmPlan(p, age).steps;
}

export function radarRow(p: SnapshotProtocol, val: number, rank: number, asOf: string, categoryMedian: number, model: FittedModel = fitModel({ as_of: asOf, protocols: [], source: '', floor_usd: 0, watchlist: [] }), watchlist = false): RadarRow {
  const age = ageDays(p.listed_at, asOf);
  const factors = scoreFactors(p, categoryMedian, age, model);
  // Heuristic 90%-style band, not a statistically calibrated confidence interval.
  // Each missing signal and each chain short of three widens the band.
  const bandPercent = 25 + (p.change_7d === null ? 20 : 0)
    + (p.listed_at === null ? 20 : 0) + 10 * Math.max(0, 3 - p.chains.length);
  const band = bandPercent / 100;
  const plan = farmPlan(p, age, model.fitted_farm_constants);
  const oddsFit = model.token_odds_fit;
  const cell = oddsFit.age_tvl_cells[`${ageBucket(age)}|${tvlBucket(p.tvl_usd)}`] ?? { token_count: 0, sample_count: 0 };
  const prior = oddsFit.category_token_share[p.category] ?? model.peers_record.token_share;
  const odds = hasToken(p) ? 1 : Math.max(oddsFit.clamp[0], Math.min(oddsFit.clamp[1],
    (cell.token_count + oddsFit.smoothing * prior) / (cell.sample_count + oddsFit.smoothing)));
  
  return {
    rank,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    age_days: age,
    implied_value_usd: val,
    token_odds: odds,
    expected_value_usd: Math.floor(val * odds),
    farm_total_cost_usd: plan.total_cost_usd,
    suggested_initial_position_usd: plan.initial_position_usd,
    target_position_usd: plan.target_position_usd,
    monthly_gas_usd: plan.monthly_gas_usd,
    farm_buffer_usd: plan.buffer_usd,
    farm_monthly_transactions: plan.transactions,
    farm_gas_usd_per_transaction: plan.gas_usd_per_transaction,
    farm_hours_setup: plan.hours_setup,
    farm_hours_weekly: plan.hours_weekly,
    watchlist,
    score_usd: val,
    ci_low_usd: Math.max(1, Math.floor(val * (1 - band))),
    ci_high_usd: Math.ceil(val * (1 + band)),
    confidence: bandPercent <= 25 ? 'high' : bandPercent <= 45 ? 'medium' : 'low',
    comparable_median_ratio: categoryMedian,
    score_factors: factors,
    growth_multiplier: factors.growth_applied,
    maturity_multiplier: factors.age_factor,
    farm_steps: plan.steps,
  };
}

export function buildRadar(snapshot: Snapshot): RadarData {
  const protocols = snapshot.protocols;
  const model = fitModel(snapshot);
  const catMedians: Record<string, number> = {};
  
  for (const [category, factor] of Object.entries(model.fitted_category_weights)) {
    catMedians[category] = factor.median_ratio ?? model.peers_record.overall_median_ratio;
  }
  
  const candidates: { p: SnapshotProtocol; val: number }[] = [];
  const watchlistSet = new Set(snapshot.watchlist);
  
  for (const p of protocols) {
    const val = impliedValue(p, catMedians[p.category] ?? model.peers_record.overall_median_ratio, snapshot.as_of, model);
    if (watchlistSet.has(p.slug) || (isPreToken(p) && p.tvl_usd < snapshot.floor_usd)) {
      candidates.push({ p, val });
    }
  }
  
  const sorted = candidates.sort((a, b) => {
    if (b.val !== a.val) return b.val - a.val;
    return a.p.slug.localeCompare(b.p.slug);
  });
  
  const finalSet: { p: SnapshotProtocol; val: number }[] = [];
  const watchlistItems = sorted.filter(c => watchlistSet.has(c.p.slug));
  const preTokenItems = sorted.filter(c => !watchlistSet.has(c.p.slug) && isPreToken(c.p)).slice(0, 160);
  
  finalSet.push(...watchlistItems);
  finalSet.push(...preTokenItems);
  finalSet.sort((a, b) => {
    if (b.val !== a.val) return b.val - a.val;
    return a.p.slug.localeCompare(b.p.slug);
  });
  
  const rows = finalSet.map((c, i) => radarRow(c.p, c.val, i + 1, snapshot.as_of, catMedians[c.p.category] ?? model.peers_record.overall_median_ratio, model, watchlistSet.has(c.p.slug)));
  const liveProtocols = protocols.filter(p => p.mcap_usd !== null);
  const live = liveProtocols
    .sort((a, b) => b.mcap_usd! - a.mcap_usd!)
    .slice(0, 24)
    .map(p => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
  
  return {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    fitted_category_weights: model.fitted_category_weights,
    fitted_growth_premium: model.fitted_growth_premium,
    fitted_age_buckets: model.fitted_age_buckets,
    peers_record: model.peers_record,
    watchlist_size: snapshot.watchlist.length,
    board_size: rows.length,
    early_size: rows.length,
    live_size: live.length,
    rows,
    live,
  };
}

export function liveRows(data: RadarData): LiveRow[] {
  return data.live;
}

export function dataScript(data: RadarData): string {
  return `window.RADAR=${JSON.stringify(data)};`;
}
