import { calculatePoolAgeDays } from '../engine/formatters';
import { evaluateAssetHealth } from '../engine/healthScore';
import { buildPlainEnglishStory } from '../engine/storyBrief';
import type { AssetCategory, PulseAsset, SolanaMintSafety } from '../engine/types';
import { DEFAULT_SOLANA_RPC_URL, fetchSolanaMintSafety } from './solanaRpc';

const CG_BASE =
  import.meta.env.VITE_COINGECKO_API_BASE || 'https://api.coingecko.com/api/v3';
const GT_BASE =
  import.meta.env.VITE_GECKOTERMINAL_API_BASE || 'https://api.geckoterminal.com/api/v2';

// Well-known Solana mints mapped cleanly for instant 1-tap on-chain verification
export const KNOWN_SOLANA_MINTS: Record<string, string> = {
  solana: 'So11111111111111111111111111111111111111112',
  'jupiter-exchange-solana': 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  bonk: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  'raydium': '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  'jito-governance-token': 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
  'pyth-network': 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  'render-token': 'rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof',
  'pudgy-penguins': '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv',
  'dogwifcoin': 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  'official-trump': '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN',
  'nvidia-xstock': 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
  'tesla-xstock': 'XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB',
  'coinbase-xstock': 'Xs7ZdzSHLU9ftNJsii5fCeJhoRWSC32SQGzGQtePxNu',
  'circle-xstock': 'XsueG8BtpquVJX9LVLLEGuViXUungE6WmK5YZ3p3bd1',
  'anthropic-xstock': 'Xsu8L4h7p8H2c7tW4A4aN2XJm8jV1L4c3G2kJ4zH8nQx',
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

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const memCache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 90_000;

async function fetchJson<T>(url: string, settings?: ApiSettings): Promise<T> {
  const cacheKey = `${url}:${settings?.coingeckoTier ?? 'public'}`;
  const cached = memCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const headers: Record<string, string> = { accept: 'application/json' };
  let finalUrl = url;

  if (settings?.coingeckoApiKey && url.includes('coingecko.com')) {
    if (settings.coingeckoTier === 'pro') {
      finalUrl = url.replace('https://api.coingecko.com/api/v3', 'https://pro-api.coingecko.com/api/v3');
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
  memCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data });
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

interface CgTrendingResponse {
  rwas?: Array<{
    id: string;
    name: string;
    symbol: string;
    thumb?: string;
    data?: {
      spot_price?: number;
      benchmark_price?: number;
      price_change_percentage_24h?: number;
    };
  }>;
}

interface GtPoolItem {
  id: string;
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
  };
}

interface GtPoolsResponse {
  data: GtPoolItem[];
  included?: GtIncludedItem[];
}

function buildAssetFromCgMarket(
  coin: CgMarketCoin,
  category: AssetCategory,
  nowIso: string
): PulseAsset {
  const priceUsd = coin.current_price ?? 0;
  const ch24 = coin.price_change_percentage_24h ?? 0;
  const ch1h = coin.price_change_percentage_1h_in_currency ?? null;
  const ch7d = coin.price_change_percentage_7d_in_currency ?? null;
  const vol24 = coin.total_volume ?? 0;
  const mcap = coin.market_cap ?? null;
  const solanaMint = KNOWN_SOLANA_MINTS[coin.id] ?? null;

  const health = evaluateAssetHealth({
    symbol: coin.symbol,
    name: coin.name,
    category,
    priceUsd,
    priceChange24hPct: ch24,
    volume24hUsd: vol24,
    liquidityUsd: null,
    marketCapUsd: mcap,
    poolAgeDays: category === 'tokenized-stocks' ? 180 : 365,
    buys24h: null,
    sells24h: null,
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
      volume24hUsd: vol24,
      liquidityUsd: null,
      marketCapUsd: mcap,
      poolAgeDays: null,
      buySharePct: health.buySharePct,
      dexName: null,
    },
    health
  );

  return {
    id: coin.id,
    coingeckoId: coin.id,
    solanaMint,
    poolAddress: null,
    dexName: null,
    symbol: coin.symbol,
    name: coin.name,
    imageUrl: coin.image ?? null,
    category,
    priceUsd,
    priceChange1hPct: ch1h,
    priceChange24hPct: ch24,
    priceChange7dPct: ch7d,
    volume24hUsd: vol24,
    liquidityUsd: null,
    marketCapUsd: mcap,
    poolAgeDays: null,
    buys24h: null,
    sells24h: null,
    top10HoldersPct: null,
    isHoneypot: false,
    gtScore: null,
    sparkline7d: (coin.sparkline_in_7d?.price ?? []).slice(-32),
    mintSafety: null,
    health,
    story,
    sourceLabel: 'CoinGecko Markets',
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

  return (payload.data ?? []).slice(0, 12).map((pool) => {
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

    const priceUsd = Number(attr.base_token_price_usd ?? 0) || 0;
    const liquidityUsd = Number(attr.reserve_in_usd ?? 0) || 0;
    const volume24hUsd = Number(attr.volume_usd?.h24 ?? 0) || 0;
    const marketCapUsd = Number(attr.market_cap_usd ?? attr.fdv_usd ?? 0) || null;
    const ch24 = Number(attr.price_change_percentage?.h24 ?? 0) || 0;
    const ch1h = Number(attr.price_change_percentage?.h1 ?? 0) || null;
    const buys24h = attr.transactions?.h24?.buys ?? null;
    const sells24h = attr.transactions?.h24?.sells ?? null;
    const poolAgeDays = calculatePoolAgeDays(attr.pool_created_at);
    const dexName = dexItem?.attributes?.name ?? (dexId ? dexId.replace(/-/g, ' ') : 'Solana DEX');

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
        volume24hUsd,
        liquidityUsd,
        marketCapUsd,
        poolAgeDays,
        buySharePct: health.buySharePct,
        dexName,
      },
      health
    );

    return {
      id: `gt_${pool.attributes.address}`,
      coingeckoId: tokenItem?.attributes?.coingecko_coin_id ?? null,
      solanaMint: mintAddress,
      poolAddress: attr.address,
      dexName,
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
    };
  });
}

export async function fetchAllLivePulseFeeds(settings?: ApiSettings): Promise<{
  assets: PulseAsset[];
  syncedAt: string;
}> {
  const nowIso = new Date().toISOString();

  const [solanaMarkets, xstocksMarkets, trendingPools] = await Promise.all([
    fetchJson<CgMarketCoin[]>(
      `${CG_BASE}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=14&page=1&sparkline=true&price_change_percentage=1h,24h,7d`,
      settings
    ),
    fetchJson<CgMarketCoin[]>(
      `${CG_BASE}/coins/markets?vs_currency=usd&category=xstocks-ecosystem&order=volume_desc&per_page=8&page=1&sparkline=true&price_change_percentage=1h,24h,7d`,
      settings
    ).catch(() => [] as CgMarketCoin[]),
    fetchJson<GtPoolsResponse>(
      `${GT_BASE}/networks/solana/trending_pools?include=base_token,quote_token,dex`
    ).catch(() => ({ data: [], included: [] } as GtPoolsResponse)),
  ]);

  // Also fetch trending RWAs and new pools in a lightweight second wave (non-fatal if rate-limited)
  const [trendingRwas, newPools] = await Promise.all([
    fetchJson<CgTrendingResponse>(`${CG_BASE}/search/trending`, settings).catch(
      () => ({ rwas: [] } as CgTrendingResponse)
    ),
    fetchJson<GtPoolsResponse>(
      `${GT_BASE}/networks/solana/new_pools?include=base_token,quote_token,dex`
    ).catch(() => ({ data: [], included: [] } as GtPoolsResponse)),
  ]);

  const assets: PulseAsset[] = [];
  const seenIds = new Set<string>();

  for (const coin of solanaMarkets) {
    if (seenIds.has(coin.id)) continue;
    seenIds.add(coin.id);
    assets.push(buildAssetFromCgMarket(coin, 'solana-movers', nowIso));
  }

  for (const stock of xstocksMarkets) {
    if (seenIds.has(stock.id)) continue;
    seenIds.add(stock.id);
    assets.push(buildAssetFromCgMarket(stock, 'tokenized-stocks', nowIso));
  }

  for (const rwa of (trendingRwas.rwas ?? []).slice(0, 4)) {
    const id = `rwa_${rwa.id}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    const priceUsd = rwa.data?.spot_price ?? rwa.data?.benchmark_price ?? 0;
    const ch24 = rwa.data?.price_change_percentage_24h ?? 0;
    const health = evaluateAssetHealth({
      symbol: rwa.symbol,
      name: rwa.name,
      category: 'rwa-trending',
      priceUsd,
      priceChange24hPct: ch24,
      volume24hUsd: 2_500_000,
      liquidityUsd: null,
      marketCapUsd: null,
      poolAgeDays: 365,
      buys24h: null,
      sells24h: null,
      top10HoldersPct: null,
      isHoneypot: false,
      gtScore: null,
      mintSafety: null,
    });
    assets.push({
      id,
      coingeckoId: rwa.id,
      solanaMint: null,
      poolAddress: null,
      dexName: null,
      symbol: rwa.symbol,
      name: rwa.name,
      imageUrl: rwa.thumb ?? null,
      category: 'rwa-trending',
      priceUsd,
      priceChange1hPct: null,
      priceChange24hPct: ch24,
      priceChange7dPct: null,
      volume24hUsd: 2_500_000,
      liquidityUsd: null,
      marketCapUsd: null,
      poolAgeDays: null,
      buys24h: null,
      sells24h: null,
      top10HoldersPct: null,
      isHoneypot: false,
      gtScore: null,
      sparkline7d: [],
      mintSafety: null,
      health,
      story: buildPlainEnglishStory(
        {
          symbol: rwa.symbol,
          name: rwa.name,
          category: 'rwa-trending',
          priceUsd,
          priceChange1hPct: null,
          priceChange24hPct: ch24,
          volume24hUsd: 2_500_000,
          liquidityUsd: null,
          marketCapUsd: null,
          poolAgeDays: null,
          buySharePct: null,
          dexName: null,
        },
        health
      ),
      sourceLabel: 'CoinGecko RWAs',
      updatedAt: nowIso,
    });
  }

  for (const poolAsset of buildAssetsFromGtPools(trendingPools, 'fresh-pools', nowIso)) {
    if (!seenIds.has(poolAsset.id)) {
      seenIds.add(poolAsset.id);
      assets.push(poolAsset);
    }
  }

  for (const poolAsset of buildAssetsFromGtPools(newPools, 'fresh-pools', nowIso).slice(0, 6)) {
    if (!seenIds.has(poolAsset.id)) {
      seenIds.add(poolAsset.id);
      assets.push(poolAsset);
    }
  }

  return { assets, syncedAt: nowIso };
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

  let mintAddress = typeof mintOrAsset === 'string' ? mintOrAsset.trim() : mintOrAsset.solanaMint ?? '';
  let existingAsset = typeof mintOrAsset === 'string' ? null : mintOrAsset;

  // If asset has a CoinGecko ID but no known Solana mint yet, resolve via CoinGecko /coins/{id}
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
      // ignore optional lookup failure
    }
  }

  if (!mintAddress) {
    throw new Error('This asset does not publish a Solana SPL mint address to verify.');
  }

  const isRegulatedHint = existingAsset?.category === 'tokenized-stocks';

  const [mintSafetyResult, gtInfoResult, gtTokenResult] = await Promise.allSettled([
    fetchSolanaMintSafety(mintAddress, isRegulatedHint, rpcUrl),
    fetchJson<GtTokenInfoResponse>(`${GT_BASE}/networks/solana/tokens/${mintAddress}/info`),
    fetchJson<GtTokenMainResponse>(`${GT_BASE}/networks/solana/tokens/${mintAddress}?include=top_pools`),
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
    existingAsset?.name ?? gtTokenAttr?.name ?? gtInfoAttr?.name ?? `Token ${mintAddress.slice(0, 6)}`;
  const category: AssetCategory =
    existingAsset?.category ??
    (mintSafety?.isRegulatedIssuerAsset ? 'tokenized-stocks' : 'solana-movers');

  const priceUsd =
    existingAsset?.priceUsd ?? (Number(gtTokenAttr?.price_usd ?? 0) || 0);
  const liquidityUsd =
    existingAsset?.liquidityUsd ??
    (Number(gtTokenAttr?.total_reserve_in_usd ?? topPool?.attributes?.reserve_in_usd ?? 0) || null);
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
      volume24hUsd,
      liquidityUsd,
      marketCapUsd,
      poolAgeDays,
      buySharePct: health.buySharePct,
      dexName: existingAsset?.dexName ?? null,
    },
    health
  );

  return {
    id: existingAsset?.id ?? `mint_${mintAddress}`,
    coingeckoId: existingAsset?.coingeckoId ?? gtInfoAttr?.coingecko_coin_id ?? null,
    solanaMint: mintAddress,
    poolAddress: existingAsset?.poolAddress ?? topPool?.attributes?.address ?? null,
    dexName: existingAsset?.dexName ?? null,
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
