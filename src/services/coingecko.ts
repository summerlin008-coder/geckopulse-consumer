import { calculatePoolAgeDays } from '../engine/formatters';
import { evaluateAssetHealth } from '../engine/healthScore';
import {
  buildPlainEnglishStory,
  isConsumerSafeAssetName,
  isDuplicateSolVariant,
  isStableOrWrappedSymbol,
} from '../engine/storyBrief';
import type { AssetCategory, PulseAsset, SolanaMintSafety } from '../engine/types';
import { DEFAULT_SOLANA_RPC_URL, fetchSolanaMintSafety } from './solanaRpc';

const CG_BASE =
  import.meta.env.VITE_COINGECKO_API_BASE || 'https://api.coingecko.com/api/v3';
const GT_BASE =
  import.meta.env.VITE_GECKOTERMINAL_API_BASE || 'https://api.geckoterminal.com/api/v2';

export const KNOWN_SOLANA_MINTS: Record<string, string> = {
  solana: 'So11111111111111111111111111111111111111112',
  'jupiter-exchange-solana': 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  bonk: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  raydium: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  'jito-governance-token': 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
  'pyth-network': 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  'render-token': 'rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof',
  'pudgy-penguins': '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv',
  dogwifcoin: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  'official-trump': '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
  'pump-fun': 'pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn',
  'nvidia-xstock': 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
  'tesla-xstock': 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB',
  'coinbase-xstock': 'Xs7ZdzSHLU9ftNJsii5fCeJhoRWSC32SQGzGQtePxNu',
  'circle-xstock': 'XsueG8BtpquVJX9LVLLEGuViXUungE6WmK5YZ3p3bd1',
  'robinhood-xstock': 'XsvNBAYkrDRNhA7wPHQfX3ZUXZyZLdnCQDfHZ56bzpg',
  'apple-xstock': 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp',
  'sp500-xstock': 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W',
  'amazon-xstock': 'Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg',
};

export interface ApiSettings {
  coingeckoApiKey: string;
  coingeckoTier: 'public' | 'demo' | 'pro';
  solanaRpcUrl: string;
}

export class ApiRateLimitError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const STORAGE_CACHE_KEY = 'geckopulse.liveCache.v4';
const STORAGE_CACHE_TTL_MS = 180_000;
const MEM_CACHE_TTL_MS = 120_000;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const memCache = new Map<string, CacheEntry<unknown>>();

async function fetchJson<T>(url: string, settings?: ApiSettings, forceFresh = false): Promise<T> {
  const cacheKey = `${url}:${settings?.coingeckoTier ?? 'public'}`;
  if (!forceFresh) {
    const cached = memCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
  }

  const headers: Record<string, string> = { accept: 'application/json' };
  let finalUrl = url;

  if (settings?.coingeckoApiKey && url.includes('coingecko.com')) {
    if (settings.coingeckoTier === 'pro') {
      finalUrl = url.replace(
        'https://api.coingecko.com/api/v3',
        'https://pro-api.coingecko.com/api/v3'
      );
      headers['x-cg-pro-api-key'] = settings.coingeckoApiKey.trim();
    } else {
      headers['x-cg-demo-api-key'] = settings.coingeckoApiKey.trim();
    }
  }

  const res = await fetch(finalUrl, { headers });
  if (res.status === 429) {
    throw new ApiRateLimitError(
      429,
      'CoinGecko public API rate limit reached (429). Wait a few seconds and click Retry, or add a free Demo/Analyst key in Settings.'
    );
  }
  if (!res.ok) {
    throw new Error(`API request failed (HTTP ${res.status}) for ${new URL(finalUrl).pathname}`);
  }
  const data = (await res.json()) as T;
  memCache.set(cacheKey, { expiresAt: Date.now() + MEM_CACHE_TTL_MS, data });
  return data;
}

interface CgMarketCoin {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  current_price: number | null;
  market_cap: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
  price_change_percentage_1h_in_currency?: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  sparkline_in_7d?: { price?: number[] };
  last_updated?: string;
}

interface GtPoolItem {
  id: string;
  type?: string;
  attributes: {
    address: string;
    name: string;
    pool_created_at: string | null;
    base_token_price_usd: string | null;
    reserve_in_usd: string | null;
    fdv_usd: string | null;
    market_cap_usd: string | null;
    volume_usd?: { h24?: string };
    transactions?: { h24?: { buys?: number; sells?: number } };
    price_change_percentage?: { h1?: string; h24?: string };
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
}

interface GtIncludedItem {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    image_url?: string;
    coingecko_coin_id?: string | null;
    pool_created_at?: string | null;
    reserve_in_usd?: string | null;
    transactions?: { h24?: { buys?: number; sells?: number } };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
  };
}

interface GtPoolsResponse {
  data: GtPoolItem[];
  included?: GtIncludedItem[];
}

interface GtMultiTokensResponse {
  data?: Array<{
    id: string;
    attributes?: {
      address?: string;
      total_reserve_in_usd?: string | null;
    };
    relationships?: {
      top_pools?: { data?: Array<{ id?: string; type?: string }> };
    };
  }>;
  included?: GtIncludedItem[];
}

interface PoolEnrichment {
  liquidityUsd: number;
  poolAddress: string | null;
  dexName: string | null;
  poolAgeDays: number | null;
  buys24h: number | null;
  sells24h: number | null;
}

const DEX_DISPLAY_NAMES: Record<string, string> = {
  'raydium-clmm': 'Raydium CLMM',
  raydium: 'Raydium',
  'meteora-dlmm': 'Meteora DLMM',
  meteora: 'Meteora',
  orca: 'Orca',
  'orca-whirlpool': 'Orca Whirlpool',
  pumpswap: 'PumpSwap',
  'pump-fun': 'Pump.fun',
  fluxbeam: 'FluxBeam',
};

function formatDexSlug(dexId: string | undefined): string | null {
  if (!dexId) return null;
  const key = dexId.toLowerCase();
  if (DEX_DISPLAY_NAMES[key]) return DEX_DISPLAY_NAMES[key];
  const cleaned = dexId.replace(/[-_]+/g, ' ').trim();
  if (!cleaned) return null;
  return cleaned
    .split(' ')
    .map((w) => {
      if (!w) return '';
      if (/^(clmm|dlmm|amm|dex)$/i.test(w)) return w.toUpperCase();
      return w[0].toUpperCase() + w.slice(1);
    })
    .join(' ');
}

function buildAssetFromCgMarket(
  coin: CgMarketCoin,
  category: AssetCategory,
  nowIso: string,
  enrichment?: PoolEnrichment
): PulseAsset {
  const priceUsd = coin.current_price ?? 0;
  const ch24 = coin.price_change_percentage_24h ?? 0;
  const ch1h = coin.price_change_percentage_1h_in_currency ?? null;
  const ch7d = coin.price_change_percentage_7d_in_currency ?? null;
  const vol24 = coin.total_volume ?? 0;
  const mcap = coin.market_cap ?? null;
  const solanaMint = KNOWN_SOLANA_MINTS[coin.id] ?? null;

  const liquidityUsd = enrichment?.liquidityUsd ?? null;
  const poolAgeDays = enrichment?.poolAgeDays ?? null;
  const buys24h = enrichment?.buys24h ?? null;
  const sells24h = enrichment?.sells24h ?? null;
  const dexName = enrichment?.dexName ?? null;
  const poolAddress = enrichment?.poolAddress ?? null;

  const health = evaluateAssetHealth({
    symbol: coin.symbol,
    name: coin.name,
    category,
    priceUsd,
    priceChange24hPct: ch24,
    volume24hUsd: vol24,
    liquidityUsd,
    marketCapUsd: mcap,
    poolAgeDays,
    buys24h,
    sells24h,
    top10HoldersPct: null,
    isHoneypot: false,
    gtScore: null,
    mintSafety: null,
  });

  const story = buildPlainEnglishStory(
    {
      symbol: coin.symbol,
      name: coin.name,
      category,
      priceUsd,
      priceChange1hPct: ch1h,
      priceChange24hPct: ch24,
      priceChange7dPct: ch7d,
      volume24hUsd: vol24,
      liquidityUsd,
      marketCapUsd: mcap,
      poolAgeDays,
      buySharePct: health.buySharePct,
      dexName,
      mintSafety: null,
    },
    health
  );

  return {
    id: coin.id,
    coingeckoId: coin.id,
    solanaMint,
    poolAddress,
    dexName,
    poolObservedAt: enrichment ? nowIso : null,
    symbol: coin.symbol,
    name: coin.name,
    imageUrl: coin.image ?? null,
    category,
    priceUsd,
    priceChange1hPct: ch1h,
    priceChange24hPct: ch24,
    priceChange7dPct: ch7d,
    volume24hUsd: vol24,
    liquidityUsd,
    marketCapUsd: mcap,
    poolAgeDays,
    buys24h,
    sells24h,
    top10HoldersPct: null,
    isHoneypot: false,
    gtScore: null,
    sparkline7d: (coin.sparkline_in_7d?.price ?? []).slice(-32),
    mintSafety: null,
    health,
    story,
    sourceLabel: enrichment ? 'CoinGecko + GeckoTerminal' : 'CoinGecko Markets',
    updatedAt: coin.last_updated ?? nowIso,
  };
}

function buildAssetsFromGtPools(
  payload: GtPoolsResponse,
  category: AssetCategory,
  nowIso: string
): PulseAsset[] {
  const includedMap = new Map<string, GtIncludedItem>();
  for (const item of payload.included ?? []) {
    includedMap.set(item.id, item);
  }

  const results: PulseAsset[] = [];
  for (const pool of payload.data ?? []) {
    const attr = pool.attributes;
    const baseTokenId = pool.relationships?.base_token?.data?.id ?? '';
    const dexId = pool.relationships?.dex?.data?.id ?? '';
    const tokenItem = includedMap.get(baseTokenId);
    const dexItem = includedMap.get(dexId);

    const mintAddress =
      tokenItem?.attributes?.address ??
      (baseTokenId.startsWith('solana_') ? baseTokenId.replace('solana_', '') : null);
    const rawSymbol =
      tokenItem?.attributes?.symbol ??
      (attr.name.split('/')[0] || 'TOKEN').trim();
    const rawName = tokenItem?.attributes?.name ?? attr.name;

    if (!isConsumerSafeAssetName(rawName, rawSymbol)) {
      continue;
    }

    const priceUsd = Number(attr.base_token_price_usd ?? 0) || 0;
    const liquidityUsd = Number(attr.reserve_in_usd ?? 0) || 0;
    const volume24hUsd = Number(attr.volume_usd?.h24 ?? 0) || 0;
    const marketCapUsd = Number(attr.market_cap_usd ?? attr.fdv_usd ?? 0) || null;
    const ch24 = Number(attr.price_change_percentage?.h24 ?? 0) || 0;
    const ch1h = Number(attr.price_change_percentage?.h1 ?? 0) || null;
    const buys24h = attr.transactions?.h24?.buys ?? null;
    const sells24h = attr.transactions?.h24?.sells ?? null;
    const poolAgeDays = calculatePoolAgeDays(attr.pool_created_at);
    const dexName = dexItem?.attributes?.name ?? formatDexSlug(dexId) ?? 'Solana DEX';

    const health = evaluateAssetHealth({
      symbol: rawSymbol,
      name: rawName,
      category,
      priceUsd,
      priceChange24hPct: ch24,
      volume24hUsd,
      liquidityUsd,
      marketCapUsd,
      poolAgeDays,
      buys24h,
      sells24h,
      top10HoldersPct: null,
      isHoneypot: null,
      gtScore: null,
      mintSafety: null,
    });

    const story = buildPlainEnglishStory(
      {
        symbol: rawSymbol,
        name: rawName,
        category,
        priceUsd,
        priceChange1hPct: ch1h,
        priceChange24hPct: ch24,
        priceChange7dPct: null,
        volume24hUsd,
        liquidityUsd,
        marketCapUsd,
        poolAgeDays,
        buySharePct: health.buySharePct,
        dexName,
        mintSafety: null,
      },
      health
    );

    results.push({
      id: `gt_${pool.attributes.address}`,
      coingeckoId: tokenItem?.attributes?.coingecko_coin_id ?? null,
      solanaMint: mintAddress,
      poolAddress: attr.address,
      dexName,
      poolObservedAt: nowIso,
      symbol: rawSymbol,
      name: rawName,
      imageUrl:
        tokenItem?.attributes?.image_url && tokenItem.attributes.image_url !== 'missing.png'
          ? tokenItem.attributes.image_url
          : null,
      category,
      priceUsd,
      priceChange1hPct: ch1h,
      priceChange24hPct: ch24,
      priceChange7dPct: null,
      volume24hUsd,
      liquidityUsd,
      marketCapUsd,
      poolAgeDays,
      buys24h,
      sells24h,
      top10HoldersPct: null,
      isHoneypot: null,
      gtScore: null,
      sparkline7d: [],
      mintSafety: null,
      health,
      story,
      sourceLabel: 'GeckoTerminal Onchain',
      updatedAt: nowIso,
    });
    if (results.length >= 16) break;
  }

  return results;
}

export interface LiveFeedBundle {
  assets: PulseAsset[];
  syncedAt: string;
  poolsWarning: string | null;
}

async function fetchPoolEnrichmentByMint(
  mints: string[],
  forceFresh: boolean
): Promise<Map<string, PoolEnrichment>> {
  const map = new Map<string, PoolEnrichment>();
  const unique = Array.from(new Set(mints)).slice(0, 28);
  if (unique.length === 0) return map;

  try {
    const payload = await fetchJson<GtMultiTokensResponse>(
      `${GT_BASE}/networks/solana/tokens/multi/${encodeURIComponent(unique.join(','))}?include=top_pools`,
      undefined,
      forceFresh
    );
    const poolById = new Map<string, GtIncludedItem>();
    for (const item of payload.included ?? []) {
      if (item.type === 'pool') poolById.set(item.id, item);
    }

    for (const token of payload.data ?? []) {
      const addr = token.attributes?.address ?? token.id.replace('solana_', '');
      const topPoolRef = token.relationships?.top_pools?.data?.[0]?.id;
      const topPool = topPoolRef ? poolById.get(topPoolRef) : undefined;
      const poolReserve = Number(topPool?.attributes?.reserve_in_usd ?? 0) || 0;
      const totalReserve = Number(token.attributes?.total_reserve_in_usd ?? 0) || 0;
      const liquidityUsd = poolReserve > 0 ? poolReserve : totalReserve;

      if (liquidityUsd > 0) {
        const poolAgeDays = calculatePoolAgeDays(topPool?.attributes?.pool_created_at);
        const buys24h = topPool?.attributes?.transactions?.h24?.buys ?? null;
        const sells24h = topPool?.attributes?.transactions?.h24?.sells ?? null;
        const dexName = formatDexSlug(topPool?.relationships?.dex?.data?.id);
        map.set(addr, {
          liquidityUsd,
          poolAddress: topPool?.attributes?.address ?? null,
          dexName,
          poolAgeDays,
          buys24h,
          sells24h,
        });
      }
    }
  } catch {
    // Graceful: omit pool enrichment if GeckoTerminal multi-token call is rate-limited
  }
  return map;
}

export async function fetchAllLivePulseFeeds(
  settings?: ApiSettings,
  forceFresh = false
): Promise<LiveFeedBundle> {
  if (!forceFresh && !settings?.coingeckoApiKey) {
    try {
      const raw = localStorage.getItem(STORAGE_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          expiresAt: number;
          bundle: LiveFeedBundle;
        };
        if (parsed.expiresAt > Date.now() && parsed.bundle?.assets?.length > 0) {
          return parsed.bundle;
        }
      }
    } catch {
      // ignore corrupt cache
    }
  }

  const nowIso = new Date().toISOString();

  // Keep CoinGecko calls compact (2 calls) to preserve public keyless rate budget
  const [solanaMarkets, xstocksMarkets] = await Promise.all([
    fetchJson<CgMarketCoin[]>(
      `${CG_BASE}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=40&page=1&sparkline=true&price_change_percentage=1h,24h,7d`,
      settings,
      forceFresh
    ),
    fetchJson<CgMarketCoin[]>(
      `${CG_BASE}/coins/markets?vs_currency=usd&category=xstocks-ecosystem&order=volume_desc&per_page=12&page=1&sparkline=true&price_change_percentage=1h,24h,7d`,
      settings,
      forceFresh
    ).catch(() => [] as CgMarketCoin[]),
  ]);

  const mintsToEnrich = [...solanaMarkets, ...xstocksMarkets]
    .map((c) => KNOWN_SOLANA_MINTS[c.id])
    .filter((m): m is string => Boolean(m));

  let poolsWarning: string | null = null;
  let trendingPools: GtPoolsResponse = { data: [], included: [] };

  const [poolEnrichmentMap, trendingResult] = await Promise.all([
    fetchPoolEnrichmentByMint(mintsToEnrich, forceFresh),
    fetchJson<GtPoolsResponse>(
      `${GT_BASE}/networks/solana/trending_pools?include=base_token,quote_token,dex`,
      undefined,
      forceFresh
    ).catch((err) => {
      poolsWarning =
        err instanceof ApiRateLimitError
          ? 'GeckoTerminal DEX pools temporarily rate-limited; CoinGecko markets & Solana RPC remain live.'
          : 'On-chain DEX pools unavailable right now; CoinGecko markets remain live.';
      return { data: [], included: [] } as GtPoolsResponse;
    }),
  ]);

  trendingPools = trendingResult;

  const hasNativeSol = solanaMarkets.some((c) => c.id === 'solana');
  const assets: PulseAsset[] = [];
  const seenIds = new Set<string>();

  const primarySolana: CgMarketCoin[] = [];
  const secondaryStable: CgMarketCoin[] = [];
  for (const coin of solanaMarkets) {
    if (!isConsumerSafeAssetName(coin.name, coin.symbol)) continue;
    // Group wrapped/staked SOL duplicates under native SOL by verified CoinGecko ID
    if (hasNativeSol && isDuplicateSolVariant(coin.id)) continue;

    if (
      isStableOrWrappedSymbol(
        coin.symbol,
        coin.current_price ?? undefined,
        coin.price_change_percentage_24h ?? undefined
      )
    ) {
      secondaryStable.push(coin);
    } else {
      primarySolana.push(coin);
    }
  }

  for (const coin of [...primarySolana, ...secondaryStable]) {
    if (seenIds.has(coin.id)) continue;
    seenIds.add(coin.id);
    const mint = KNOWN_SOLANA_MINTS[coin.id];
    const enrichment = mint ? poolEnrichmentMap.get(mint) : undefined;
    assets.push(buildAssetFromCgMarket(coin, 'solana-movers', nowIso, enrichment));
  }

  for (const stock of xstocksMarkets) {
    if (seenIds.has(stock.id)) continue;
    seenIds.add(stock.id);
    const mint = KNOWN_SOLANA_MINTS[stock.id];
    const enrichment = mint ? poolEnrichmentMap.get(mint) : undefined;
    assets.push(buildAssetFromCgMarket(stock, 'tokenized-stocks', nowIso, enrichment));
  }

  for (const poolAsset of buildAssetsFromGtPools(trendingPools, 'fresh-pools', nowIso)) {
    if (!seenIds.has(poolAsset.id)) {
      seenIds.add(poolAsset.id);
      assets.push(poolAsset);
    }
  }

  const bundle: LiveFeedBundle = {
    assets,
    syncedAt: nowIso,
    poolsWarning,
  };

  if (!settings?.coingeckoApiKey && assets.length > 0) {
    try {
      localStorage.setItem(
        STORAGE_CACHE_KEY,
        JSON.stringify({
          expiresAt: Date.now() + STORAGE_CACHE_TTL_MS,
          bundle,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  return bundle;
}

interface GtTokenInfoResponse {
  data?: {
    attributes?: {
      name?: string;
      symbol?: string;
      image_url?: string;
      coingecko_coin_id?: string | null;
      gt_score?: number | null;
      is_honeypot?: boolean | null;
      mint_authority?: string | null;
      freeze_authority?: string | null;
      holders?: {
        distribution_percentage?: { top_10?: string };
      };
    };
  };
}

interface GtTokenMainResponse {
  data?: {
    attributes?: {
      name?: string;
      symbol?: string;
      image_url?: string;
      coingecko_coin_id?: string | null;
      price_usd?: string | null;
      fdv_usd?: string | null;
      market_cap_usd?: string | null;
      total_reserve_in_usd?: string | null;
      volume_usd?: { h24?: string };
    };
  };
  included?: GtPoolItem[];
}

export async function runLiveSolanaTokenCheck(
  mintOrAsset: string | PulseAsset,
  settings?: ApiSettings
): Promise<PulseAsset> {
  const rpcUrl = settings?.solanaRpcUrl || DEFAULT_SOLANA_RPC_URL;
  const nowIso = new Date().toISOString();

  let mintAddress =
    typeof mintOrAsset === 'string' ? mintOrAsset.trim() : mintOrAsset.solanaMint ?? '';
  const existingAsset = typeof mintOrAsset === 'string' ? null : mintOrAsset;

  if (!mintAddress && existingAsset?.coingeckoId) {
    try {
      const coinMeta = await fetchJson<{ platforms?: Record<string, string> }>(
        `${CG_BASE}/coins/${existingAsset.coingeckoId}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`,
        settings
      );
      if (coinMeta.platforms?.solana) {
        mintAddress = coinMeta.platforms.solana;
      }
    } catch {
      // optional lookup
    }
  }

  if (!mintAddress) {
    throw new Error('This asset does not publish a Solana SPL mint address to verify.');
  }

  const isRegulatedHint = existingAsset?.category === 'tokenized-stocks';

  const [mintSafetyResult, gtInfoResult, gtTokenResult] = await Promise.allSettled([
    fetchSolanaMintSafety(mintAddress, isRegulatedHint, rpcUrl),
    fetchJson<GtTokenInfoResponse>(`${GT_BASE}/networks/solana/tokens/${mintAddress}/info`),
    fetchJson<GtTokenMainResponse>(
      `${GT_BASE}/networks/solana/tokens/${mintAddress}?include=top_pools`
    ),
  ]);

  const mintSafety: SolanaMintSafety | null =
    mintSafetyResult.status === 'fulfilled' ? mintSafetyResult.value : null;

  const gtInfoAttr =
    gtInfoResult.status === 'fulfilled' ? gtInfoResult.value.data?.attributes : undefined;
  const gtTokenAttr =
    gtTokenResult.status === 'fulfilled' ? gtTokenResult.value.data?.attributes : undefined;
  const topPool =
    gtTokenResult.status === 'fulfilled' ? gtTokenResult.value.included?.[0] : undefined;

  if (!mintSafety && !gtTokenAttr && !existingAsset) {
    const rpcErr =
      mintSafetyResult.status === 'rejected'
        ? mintSafetyResult.reason instanceof Error
          ? mintSafetyResult.reason.message
          : 'RPC lookup failed'
        : 'Token not indexed on GeckoTerminal';
    throw new Error(rpcErr);
  }

  const symbol =
    existingAsset?.symbol ?? gtTokenAttr?.symbol ?? gtInfoAttr?.symbol ?? 'TOKEN';
  const name =
    existingAsset?.name ??
    gtTokenAttr?.name ??
    gtInfoAttr?.name ??
    `Token ${mintAddress.slice(0, 6)}`;
  const category: AssetCategory =
    existingAsset?.category ??
    (mintSafety?.isRegulatedIssuerAsset ? 'tokenized-stocks' : 'solana-movers');

  const priceUsd = existingAsset?.priceUsd ?? (Number(gtTokenAttr?.price_usd ?? 0) || 0);
  const measuredReserve =
    Number(topPool?.attributes?.reserve_in_usd ?? gtTokenAttr?.total_reserve_in_usd ?? 0) || null;
  const liquidityUsd = existingAsset?.liquidityUsd ?? measuredReserve;
  const volume24hUsd =
    existingAsset?.volume24hUsd ??
    (Number(gtTokenAttr?.volume_usd?.h24 ?? topPool?.attributes?.volume_usd?.h24 ?? 0) || 0);
  const marketCapUsd =
    existingAsset?.marketCapUsd ??
    (Number(gtTokenAttr?.market_cap_usd ?? gtTokenAttr?.fdv_usd ?? 0) || null);
  const poolAgeDays =
    existingAsset?.poolAgeDays ?? calculatePoolAgeDays(topPool?.attributes?.pool_created_at);
  const ch24 =
    existingAsset?.priceChange24hPct ??
    (Number(topPool?.attributes?.price_change_percentage?.h24 ?? 0) || 0);
  const buys24h =
    existingAsset?.buys24h ?? topPool?.attributes?.transactions?.h24?.buys ?? null;
  const sells24h =
    existingAsset?.sells24h ?? topPool?.attributes?.transactions?.h24?.sells ?? null;
  const dexName =
    existingAsset?.dexName ??
    formatDexSlug(topPool?.relationships?.dex?.data?.id) ??
    null;

  const top10Str = gtInfoAttr?.holders?.distribution_percentage?.top_10;
  const top10HoldersPct = top10Str ? Number(top10Str) : existingAsset?.top10HoldersPct ?? null;
  const isHoneypot = gtInfoAttr?.is_honeypot ?? existingAsset?.isHoneypot ?? null;
  const gtScore = gtInfoAttr?.gt_score ?? existingAsset?.gtScore ?? null;

  const health = evaluateAssetHealth({
    symbol,
    name,
    category,
    priceUsd,
    priceChange24hPct: ch24,
    volume24hUsd,
    liquidityUsd,
    marketCapUsd,
    poolAgeDays,
    buys24h,
    sells24h,
    top10HoldersPct,
    isHoneypot,
    gtScore,
    mintSafety,
  });

  const story = buildPlainEnglishStory(
    {
      symbol,
      name,
      category,
      priceUsd,
      priceChange1hPct: existingAsset?.priceChange1hPct ?? null,
      priceChange24hPct: ch24,
      priceChange7dPct: existingAsset?.priceChange7dPct ?? null,
      volume24hUsd,
      liquidityUsd,
      marketCapUsd,
      poolAgeDays,
      buySharePct: health.buySharePct,
      dexName,
      mintSafety,
    },
    health
  );

  return {
    id: existingAsset?.id ?? `mint_${mintAddress}`,
    coingeckoId: existingAsset?.coingeckoId ?? gtInfoAttr?.coingecko_coin_id ?? null,
    solanaMint: mintAddress,
    poolAddress: existingAsset?.poolAddress ?? topPool?.attributes?.address ?? null,
    dexName,
    poolObservedAt:
      existingAsset?.poolObservedAt ?? (liquidityUsd !== null ? nowIso : null),
    symbol,
    name,
    imageUrl: existingAsset?.imageUrl ?? gtInfoAttr?.image_url ?? gtTokenAttr?.image_url ?? null,
    category,
    priceUsd,
    priceChange1hPct: existingAsset?.priceChange1hPct ?? null,
    priceChange24hPct: ch24,
    priceChange7dPct: existingAsset?.priceChange7dPct ?? null,
    volume24hUsd,
    liquidityUsd,
    marketCapUsd,
    poolAgeDays,
    buys24h,
    sells24h,
    top10HoldersPct,
    isHoneypot,
    gtScore,
    sparkline7d: existingAsset?.sparkline7d ?? [],
    mintSafety,
    health,
    story,
    sourceLabel: mintSafety ? 'Solana RPC + GeckoTerminal' : 'GeckoTerminal Onchain',
    updatedAt: nowIso,
  };
}
