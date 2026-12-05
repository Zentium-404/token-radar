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
  model: ModelConstants;
  model_version: string;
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
  CATEGORY_WEIGHTS: {
    'DEXs': 1.5,
    'Lending': 1.5,
    'CDP': 1.5,
    'Perps': 1.5,
    'NFT': 0.5,
    'Games': 0.5,
  },
  STRONG_CATEGORIES: ['DEXs', 'Lending', 'CDP', 'Perps'],
  WEAK_CATEGORIES: ['NFT', 'Games'],
};

export const MODEL_VERSION = '2.0.0';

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

function scoreFactors(p: SnapshotProtocol, categoryMedian: number, age: number): RadarRow['score_factors'] {
  // Linear decay reaches 0.15 at three years and stays there thereafter.
  const ageFactor = age >= 365 * 3 ? 0.15 : 1 - 0.85 * age / (365 * 3);
  return {
    tvl_usd: p.tvl_usd,
    growth_applied: Math.max(0, Math.min(2, p.change_7d ?? 0)),
    age_factor: ageFactor,
    category_weight: MODEL.CATEGORY_WEIGHTS[p.category] ?? 1.0,
    chain_bonus: Math.min(1.4, 1 + 0.05 * Math.max(0, p.chains.length - 1)),
    comparable_component: p.tvl_usd * categoryMedian * ageFactor,
  };
}

export function impliedValue(p: SnapshotProtocol, categoryMedian: number, asOf: string): number {
  const factors = scoreFactors(p, categoryMedian, ageDays(p.listed_at, asOf));
  const base = factors.tvl_usd * (1 + factors.growth_applied) * factors.age_factor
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

export function farmSteps(p: SnapshotProtocol, age: number): string[] {
  const chains = p.chains.slice(0, 3).join(', ') || 'the verified deployment chain (none is listed in this snapshot)';
  const primaryChain = p.chains[0] || 'the verified deployment chain';
  const hold = Math.max(4, Math.min(52, Math.ceil(age / 7)));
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
  return [
    `Open ${p.name}'s official app and compare its listed deployments on ${chains}. Start on ${primaryChain}, confirm contract addresses from the docs and reserve native gas for both entry and withdrawal.`,
    `On ${primaryChain}, use ${p.name} to ${action}. Record the transaction hash and your starting balance so you can measure the result.`,
    `Once each week, revisit ${p.name} on ${chains}: ${weeklyCheck}. Log balances, transaction hashes and any points shown in the official app.`,
    `Plan a ${hold}-week hold window for ${p.name} on ${primaryChain}, derived from its ${age}-day snapshot age (age rounded up to weeks, bounded to 4-52 weeks). Reassess weekly and exit sooner if liquidity or protocol conditions deteriorate.`,
    `For ${p.name} on ${chains}, practice wallet hygiene: use a separate farming wallet, send a tiny test transaction before the main deposit, limit token approvals and test a small withdrawal before increasing size.`,
    `Check ${p.name}'s official announcements and governance forum weekly for token news affecting ${chains}, including eligibility dates and claim rules. Bookmark verified links and confirm any claim contract in the docs before signing.`,
  ];
}

export function radarRow(p: SnapshotProtocol, val: number, rank: number, asOf: string, categoryMedian: number): RadarRow {
  const age = ageDays(p.listed_at, asOf);
  const factors = scoreFactors(p, categoryMedian, age);
  // Heuristic 90%-style band, not a statistically calibrated confidence interval.
  // Each missing signal and each chain short of three widens the band.
  const bandPercent = 25 + (p.change_7d === null ? 20 : 0)
    + (p.listed_at === null ? 20 : 0) + 10 * Math.max(0, 3 - p.chains.length);
  const band = bandPercent / 100;
  const steps = farmSteps(p, age);
  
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
    score_usd: val,
    ci_low_usd: Math.max(1, Math.floor(val * (1 - band))),
    ci_high_usd: Math.ceil(val * (1 + band)),
    confidence: bandPercent <= 25 ? 'high' : bandPercent <= 45 ? 'medium' : 'low',
    comparable_median_ratio: categoryMedian,
    score_factors: factors,
    growth_multiplier: factors.growth_applied,
    maturity_multiplier: factors.age_factor,
    farm_steps: steps,
  };
}

export function buildRadar(snapshot: Snapshot): RadarData {
  const protocols = snapshot.protocols;
  const catMedians: Record<string, number> = {};
  
  for (const cat of new Set(protocols.map(p => p.category))) {
    const ratios = protocols
      .filter(p => p.category === cat && p.mcap_usd !== null && p.tvl_usd > 0)
      .map(p => p.mcap_usd! / p.tvl_usd)
      .sort((a, b) => a - b);
    
    if (ratios.length > 0) {
      const middle = Math.floor(ratios.length / 2);
      catMedians[cat] = ratios.length % 2 === 0
        ? (ratios[middle - 1] + ratios[middle]) / 2
        : ratios[middle];
    } else {
      catMedians[cat] = 1.0;
    }
  }
  
  const candidates: { p: SnapshotProtocol; val: number }[] = [];
  const watchlistSet = new Set(snapshot.watchlist);
  
  for (const p of protocols) {
    const val = impliedValue(p, catMedians[p.category] ?? 1.0, snapshot.as_of);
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
  
  const rows = finalSet.map((c, i) => radarRow(c.p, c.val, i + 1, snapshot.as_of, catMedians[c.p.category] ?? 1.0));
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
    model: MODEL,
    model_version: MODEL_VERSION,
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
