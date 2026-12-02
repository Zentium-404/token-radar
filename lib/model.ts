export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string;
  chains: string[];
  tvl_usd: number;
  change_7d: number;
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
  change_7d: number;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number;
  implied_value_usd: number;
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
  change_7d: number;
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

export const MODEL_VERSION = '1.0.0';

export function isPreToken(p: SnapshotProtocol): boolean {
  return !p.gecko_id && !p.symbol;
}

export function ageDays(listedAt: string | null): number {
  if (!listedAt) return 365 * 10;
  const date = new Date(listedAt);
  const now = new Date();
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)));
}

export function impliedValue(p: SnapshotProtocol, categoryMedian: number): number {
  const tvl = p.tvl_usd;
  const growth = Math.max(0, Math.min(2, p.change_7d));
  const age = ageDays(p.listed_at);
  const ageFactor = Math.max(0.1, 1 - age / (365 * 3));
  const catWeight = MODEL.CATEGORY_WEIGHTS[p.category] ?? 1.0;
  const chainBonus = 1 + (p.chains.length - 1) * 0.1;
  
  const base = tvl * (1 + growth) * ageFactor * catWeight * chainBonus;
  const comparable = tvl * categoryMedian;
  
  return Math.floor(Math.max(1, (base + comparable) / 2));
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

function categoryTag(category: string, chains: string[]): string {
  const tag = category.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 20);
  return tag.length > 0 ? tag : 'farm';
}

function chainFragment(chains: string[]): string {
  const frag = chains.slice(0, 3).map(c => c.replace(/[^a-z0-9]/gi, '').toLowerCase()).filter(s => s.length > 0).join('-');
  return frag.length > 0 ? frag : 'base';
}

function tvlWindow(tvl: number): string {
  const clamped = Math.max(1, Math.min(999999999, tvl));
  return `tv${clamped.toString().padStart(8, '0').slice(0, 8)}`;
}

function ageNote(age: number): string {
  const n = Math.max(0, Math.min(999, Math.floor(age / 30)));
  return `age${n.toString().padStart(3, '0')}`;
}

export function farmSteps(p: SnapshotProtocol, age: number): string[] {
  const steps: string[] = [];
  steps.push(`prepare wallet for ${categoryTag(p.category, p.chains)}`);
  steps.push(`interact with ${p.name} on ${p.chains[0]}`);
  steps.push(`weekly activity check for ${p.category}`);
  const hold = Math.max(7, Math.min(52, Math.floor(age / 30)));
  steps.push(`hold window ${hold} weeks by age`);
  steps.push(`claim-safety note for ${p.category} on ${p.chains[0]}`);
  if (steps.length < 4) {
    while (steps.length < 4) {
      steps.push(`step ${steps.length + 1} of protocol`);
    }
  }
  if (steps.length > 6) {
    steps.length = 6;
  }
  return steps;
}

export function radarRow(p: SnapshotProtocol, val: number, rank: number): RadarRow {
  const age = ageDays(p.listed_at);
  const growth = Math.max(0, Math.min(2, p.change_7d));
  const maturity = Math.max(0.1, 1 - age / (365 * 3));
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
    growth_multiplier: growth,
    maturity_multiplier: maturity,
    farm_steps: steps,
  };
}

export function buildRadar(snapshot: Snapshot): RadarData {
  const protocols = snapshot.protocols;
  const catMedians: Record<string, number> = {};
  
  for (const cat of Object.keys(MODEL.CATEGORY_WEIGHTS)) {
    const ratios = protocols
      .filter(p => p.category === cat && p.mcap_usd !== null && p.tvl_usd > 0)
      .map(p => p.mcap_usd! / p.tvl_usd)
      .sort((a, b) => a - b);
    
    if (ratios.length > 0) {
      catMedians[cat] = ratios[Math.floor(ratios.length / 2)];
    } else {
      catMedians[cat] = 1.0;
    }
  }
  
  const candidates: { p: SnapshotProtocol; val: number }[] = [];
  const watchlistSet = new Set(snapshot.watchlist);
  
  for (const p of protocols) {
    const val = impliedValue(p, catMedians[p.category] ?? 1.0);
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
  
  const rows = finalSet.map((c, i) => radarRow(c.p, c.val, i + 1));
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
