export type AssetCategory =
  | 'solana-movers'
  | 'tokenized-stocks'
  | 'fresh-pools'
  | 'rwa-trending';

export type HealthTier = 'green' | 'amber' | 'red' | 'unverified';

export interface SolanaMintSafety {
  mintAddress: string;
  tokenProgram: 'spl-token' | 'token-2022' | 'unknown';
  isToken2022: boolean;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  supplyRaw: string | null;
  decimals: number | null;
  extensions: string[];
  rpcSlot: number | null;
  verifiedOnChain: boolean;
  isRegulatedIssuerAsset: boolean;
}

export interface HealthCheckItem {
  id: string;
  label: string;
  sourceKind: 'pool' | 'market' | 'rpc';
  status: 'pass' | 'caution' | 'warn' | 'info';
  summary: string;
  detail: string;
}

export interface HealthCheckInput {
  symbol: string;
  name: string;
  category: AssetCategory;
  priceUsd: number;
  priceChange24hPct: number;
  volume24hUsd: number;
  liquidityUsd: number | null;
  marketCapUsd: number | null;
  poolAgeDays: number | null;
  buys24h: number | null;
  sells24h: number | null;
  top10HoldersPct: number | null;
  isHoneypot: boolean | null;
  gtScore: number | null;
  mintSafety: SolanaMintSafety | null;
}

export interface HealthCheckResult {
  score: number | null;
  tier: HealthTier;
  tierLabel: string;
  scopeNote: string;
  consumerSummary: string;
  buySharePct: number | null;
  hasMeasuredPoolLiquidity: boolean;
  checks: HealthCheckItem[];
}

export interface PlainEnglishStory {
  headline: string;
  whyMoving: string;
  safetyTakeaway: string;
  badgeText: string;
}

export interface PulseAsset {
  id: string;
  coingeckoId: string | null;
  solanaMint: string | null;
  poolAddress: string | null;
  dexName: string | null;
  poolObservedAt: string | null;
  symbol: string;
  name: string;
  imageUrl: string | null;
  category: AssetCategory;
  priceUsd: number;
  priceChange1hPct: number | null;
  priceChange24hPct: number;
  priceChange7dPct: number | null;
  volume24hUsd: number;
  liquidityUsd: number | null;
  marketCapUsd: number | null;
  poolAgeDays: number | null;
  buys24h: number | null;
  sells24h: number | null;
  top10HoldersPct: number | null;
  isHoneypot: boolean | null;
  gtScore: number | null;
  sparkline7d: number[];
  mintSafety: SolanaMintSafety | null;
  health: HealthCheckResult;
  story: PlainEnglishStory;
  sourceLabel:
    | 'CoinGecko Markets'
    | 'CoinGecko + GeckoTerminal'
    | 'CoinGecko RWAs'
    | 'GeckoTerminal Onchain'
    | 'Solana RPC + GeckoTerminal';
  updatedAt: string;
}

export type PulseRuleType =
  | 'price_above'
  | 'price_below'
  | 'daily_jump_pct'
  | 'daily_drop_pct'
  | 'volume_above_usd';

export interface PulseRule {
  id: string;
  assetId: string;
  symbol: string;
  type: PulseRuleType;
  threshold: number;
  enabled: boolean;
  createdAt: string;
}

export interface TriggeredPulseAlert {
  ruleId: string;
  assetId: string;
  symbol: string;
  message: string;
  severity: 'positive' | 'negative' | 'info';
}

export type ProvenanceMode = 'LIVE_API' | 'RATE_LIMITED' | 'ERROR' | 'OFFLINE_SANDBOX';

export interface DataProvenanceState {
  mode: ProvenanceMode;
  lastSyncedAt: string | null;
  solanaSlot: number | null;
  sourceSummary: string;
  errorMessage: string | null;
}
