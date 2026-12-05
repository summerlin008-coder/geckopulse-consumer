import { describe, expect, it } from 'vitest';
import {
  calculatePoolAgeDays,
  computeSeriesReturnPct,
  formatAgeAgo,
  formatAgeLabel,
  formatCompactUsd,
  formatSignedPct,
  formatUsd,
  isValidSolanaAddress,
  shortenAddress,
} from '../formatters';
import { evaluateAssetHealth } from '../healthScore';
import {
  buildDailyLeadBrief,
  buildPlainEnglishStory,
  formatPlainMovePhrase,
  isConsumerSafeAssetName,
  isDuplicateSolVariant,
  isStableOrWrappedSymbol,
  selectLeadConsumerAsset,
} from '../storyBrief';
import {
  describeRulePlainEnglish,
  evaluatePulseRules,
  safeParseRules,
  safeParseSavedIds,
} from '../watchlistRules';
import type { PulseAsset, PulseRule } from '../types';

describe('formatters', () => {
  it('formats negative USD amounts without $- placement errors', () => {
    expect(formatUsd(-12.5)).toBe('-$12.50');
    expect(formatCompactUsd(-4_200_000)).toBe('-$4.20M');
    expect(formatSignedPct(-9.014)).toBe('-9.01%');
    expect(formatSignedPct(8.75)).toBe('+8.75%');
  });

  it('formats micro-cap prices cleanly and handles null/NaN', () => {
    expect(formatUsd(0.00041234)).toBe('$0.0004123');
    expect(formatUsd(NaN)).toBe('N/A');
    expect(formatCompactUsd(null)).toBe('N/A');
  });

  it('formats pool age labels grammatically and computes 7d series return', () => {
    expect(formatAgeLabel(0.25)).toBe('6 hours old');
    expect(formatAgeLabel(5)).toBe('5 days old');
    expect(formatAgeAgo(1)).toBe('1 day ago');
    expect(formatAgeAgo(420)).toBe('14 months ago');
    expect(formatAgeLabel(800)).toBe('2.2 years old');
    expect(computeSeriesReturnPct([100, 110, 120])).toBeCloseTo(20, 4);
    expect(computeSeriesReturnPct([100])).toBeNull();
    expect(shortenAddress('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN')).toBe('JUPyi...DvCN');
    expect(isValidSolanaAddress('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN')).toBe(true);
    expect(isValidSolanaAddress('not-a-solana-address')).toBe(false);
    expect(calculatePoolAgeDays('2026-12-04T00:00:00Z', Date.parse('2026-12-05T00:00:00Z'))).toBeCloseTo(1, 5);
  });
});

describe('evaluateAssetHealth', () => {
  it('scores an established liquid Solana token with observed pool and locked mint as Pool: Strong (green)', () => {
    const res = evaluateAssetHealth({
      symbol: 'JUP',
      name: 'Jupiter',
      category: 'solana-movers',
      priceUsd: 0.54,
      priceChange24hPct: 4.2,
      volume24hUsd: 42_000_000,
      liquidityUsd: 12_000_000,
      marketCapUsd: 900_000_000,
      poolAgeDays: 450,
      buys24h: 12500,
      sells24h: 10500,
      top10HoldersPct: 42.5,
      isHoneypot: false,
      gtScore: 90,
      mintSafety: {
        mintAddress: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
        tokenProgram: 'spl-token',
        isToken2022: false,
        mintAuthority: null,
        freezeAuthority: null,
        supplyRaw: '1000000000',
        decimals: 6,
        extensions: [],
        rpcSlot: 477789418,
        verifiedOnChain: true,
        isRegulatedIssuerAsset: false,
      },
    });
    expect(res.tier).toBe('green');
    expect(res.tierLabel).toBe('Pool: Strong');
    expect(res.scopeNote).toContain('not price stability');
    expect(res.score).toBeGreaterThanOrEqual(85);
    expect(res.hasMeasuredPoolLiquidity).toBe(true);
    expect(res.buySharePct).toBe(54);
  });

  it('recognizes Token-2022 regulated tokenized stocks without false scam warnings', () => {
    const res = evaluateAssetHealth({
      symbol: 'NVDAx',
      name: 'NVIDIA xStock',
      category: 'tokenized-stocks',
      priceUsd: 131.05,
      priceChange24hPct: -9.01,
      volume24hUsd: 1_900_000,
      liquidityUsd: 3_319_608,
      marketCapUsd: 6_900_000,
      poolAgeDays: 180,
      buys24h: 820,
      sells24h: 740,
      top10HoldersPct: 80.2,
      isHoneypot: false,
      gtScore: 84,
      mintSafety: {
        mintAddress: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
        tokenProgram: 'token-2022',
        isToken2022: true,
        mintAuthority: '7pt9tkctJPK7PPNQJ77GKg8ZffSF6QxoMiCFYHxrtaCj',
        freezeAuthority: 'JDq14BWvqCRFNu1krb12bcRpbGtJZ1FLEakMw6FdxJNs',
        supplyRaw: '52892560091111',
        decimals: 8,
        extensions: ['scaledUiAmountConfig', 'pausableConfig'],
        rpcSlot: 477789500,
        verifiedOnChain: true,
        isRegulatedIssuerAsset: true,
      },
    });
    expect(res.tier).toBe('green');
    const mintCheck = res.checks.find((c) => c.id === 'mint');
    expect(mintCheck?.summary).toContain('Regulated Issuer');
  });

  it('flags thin brand-new pools with open mint authority as Pool: Thin / Risk (red)', () => {
    const res = evaluateAssetHealth({
      symbol: 'TINY',
      name: 'Tiny Meme',
      category: 'fresh-pools',
      priceUsd: 0.0002,
      priceChange24hPct: 120,
      volume24hUsd: 40_000,
      liquidityUsd: 8_500,
      marketCapUsd: 45_000,
      poolAgeDays: 0.4,
      buys24h: 20,
      sells24h: 180,
      top10HoldersPct: 88,
      isHoneypot: false,
      gtScore: 22,
      mintSafety: {
        mintAddress: '11111111111111111111111111111111',
        tokenProgram: 'spl-token',
        isToken2022: false,
        mintAuthority: 'CreatorCanPrint1111111111111111111111111111',
        freezeAuthority: null,
        supplyRaw: '1000000',
        decimals: 6,
        extensions: [],
        rpcSlot: 477789500,
        verifiedOnChain: true,
        isRegulatedIssuerAsset: false,
      },
    });
    expect(res.tier).toBe('red');
    expect(res.tierLabel).toBe('Pool: Thin / Risk');
    expect(res.score).not.toBeNull();
    expect(res.score!).toBeLessThan(46);
  });

  it('keeps tokens without observed pool depth unrated across market-only and RPC-only states', () => {
    const marketOnly = evaluateAssetHealth({
      symbol: 'LINK',
      name: 'Chainlink',
      category: 'solana-movers',
      priceUsd: 7.04,
      priceChange24hPct: -17.22,
      volume24hUsd: 687_110_000,
      liquidityUsd: null,
      marketCapUsd: 5_390_000_000,
      poolAgeDays: null,
      buys24h: null,
      sells24h: null,
      top10HoldersPct: null,
      isHoneypot: null,
      gtScore: null,
      mintSafety: null,
    });
    expect(marketOnly.checks.find((c) => c.id === 'liquidity')?.summary).toBe('Liquidity not measured');
    expect(marketOnly.hasMeasuredPoolLiquidity).toBe(false);
    expect(marketOnly.score).toBeNull();
    expect(marketOnly.tier).toBe('unverified');
    expect(marketOnly.tierLabel).toBe('Liquidity Not Measured');

    const rpcOnly = evaluateAssetHealth({
      symbol: 'MINTX',
      name: 'Unpooled Mint',
      category: 'solana-movers',
      priceUsd: 1.25,
      priceChange24hPct: 2.1,
      volume24hUsd: 100_000,
      liquidityUsd: null,
      marketCapUsd: null,
      poolAgeDays: null,
      buys24h: null,
      sells24h: null,
      top10HoldersPct: null,
      isHoneypot: false,
      gtScore: null,
      mintSafety: {
        mintAddress: '11111111111111111111111111111111',
        tokenProgram: 'spl-token',
        isToken2022: false,
        mintAuthority: null,
        freezeAuthority: null,
        supplyRaw: '1000000',
        decimals: 6,
        extensions: [],
        rpcSlot: 477812000,
        verifiedOnChain: true,
        isRegulatedIssuerAsset: false,
      },
    });
    expect(rpcOnly.score).toBeNull();
    expect(rpcOnly.tier).toBe('unverified');
    expect(rpcOnly.tierLabel).toBe('RPC Checked • Unmeasured Pool');
    expect(rpcOnly.checks.find((c) => c.id === 'mint')?.summary).toBe('Supply locked on Solana');
  });

  it('caps honeypots immediately into red risk tier', () => {
    const res = evaluateAssetHealth({
      symbol: 'TRAP',
      name: 'Trap Coin',
      category: 'fresh-pools',
      priceUsd: 1,
      priceChange24hPct: 5,
      volume24hUsd: 500_000,
      liquidityUsd: 350_000,
      marketCapUsd: 1_000_000,
      poolAgeDays: 10,
      buys24h: 200,
      sells24h: 200,
      top10HoldersPct: 20,
      isHoneypot: true,
      gtScore: 10,
      mintSafety: null,
    });
    expect(res.tier).toBe('red');
    expect(res.score!).toBeLessThanOrEqual(20);
  });
});

describe('storyBrief & watchlistRules', () => {
  it('formats plain directional phrases without double negatives', () => {
    expect(formatPlainMovePhrase(-21.04)).toBe('fell 21.04%');
    expect(formatPlainMovePhrase(-3.4)).toBe('dipped 3.40%');
    expect(formatPlainMovePhrase(3.21)).toBe('rose 3.21%');
    expect(formatPlainMovePhrase(11.4)).toBe('rallied 11.40%');
    expect(formatPlainMovePhrase(0.01)).toBe('was unchanged');
  });

  it('generates plain-English Morning Brew style copy free of pro trading jargon and double negatives', () => {
    const health = evaluateAssetHealth({
      symbol: 'NVDAx',
      name: 'NVIDIA xStock',
      category: 'tokenized-stocks',
      priceUsd: 131.05,
      priceChange24hPct: -9.01,
      volume24hUsd: 2_400_000,
      liquidityUsd: 3_300_000,
      marketCapUsd: 6_900_000,
      poolAgeDays: 180,
      buys24h: 650,
      sells24h: 500,
      top10HoldersPct: null,
      isHoneypot: false,
      gtScore: null,
      mintSafety: null,
    });
    const story = buildPlainEnglishStory(
      {
        symbol: 'NVDAx',
        name: 'NVIDIA xStock',
        category: 'tokenized-stocks',
        priceUsd: 131.05,
        priceChange1hPct: -1.4,
        priceChange24hPct: -9.01,
        volume24hUsd: 2_400_000,
        liquidityUsd: 3_300_000,
        marketCapUsd: 6_900_000,
        poolAgeDays: 180,
        buySharePct: health.buySharePct,
        dexName: 'Raydium CLMM',
      },
      health
    );
    expect(story.headline).toBe('NVIDIA xStock (NVDAX) fell 9.01% to $131.05');
    expect(story.whyMoving).not.toMatch(/slippage|orderbook|TVL|degen|across Solana markets/i);
    expect(story.safetyTakeaway).toContain('$3.30M');
  });

  it('evaluates pulse rules deterministically and guards corrupt localStorage payloads', () => {
    const health = evaluateAssetHealth({
      symbol: 'JUP',
      name: 'Jupiter',
      category: 'solana-movers',
      priceUsd: 0.62,
      priceChange24hPct: 11.4,
      volume24hUsd: 55_000_000,
      liquidityUsd: 10_000_000,
      marketCapUsd: 900_000_000,
      poolAgeDays: 400,
      buys24h: 1000,
      sells24h: 800,
      top10HoldersPct: 40,
      isHoneypot: false,
      gtScore: 90,
      mintSafety: null,
    });
    const asset: PulseAsset = {
      id: 'jupiter-exchange-solana',
      coingeckoId: 'jupiter-exchange-solana',
      solanaMint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
      poolAddress: 'C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg',
      dexName: 'Meteora',
      poolObservedAt: '2026-12-05T12:00:00Z',
      symbol: 'JUP',
      name: 'Jupiter',
      imageUrl: null,
      category: 'solana-movers',
      priceUsd: 0.62,
      priceChange1hPct: 1.5,
      priceChange24hPct: 11.4,
      priceChange7dPct: 18.2,
      volume24hUsd: 55_000_000,
      liquidityUsd: 10_000_000,
      marketCapUsd: 900_000_000,
      poolAgeDays: 400,
      buys24h: 1000,
      sells24h: 800,
      top10HoldersPct: 40,
      isHoneypot: false,
      gtScore: 90,
      sparkline7d: [0.5, 0.55, 0.62],
      mintSafety: null,
      health,
      story: buildPlainEnglishStory(
        {
          symbol: 'JUP',
          name: 'Jupiter',
          category: 'solana-movers',
          priceUsd: 0.62,
          priceChange1hPct: 1.5,
          priceChange24hPct: 11.4,
          volume24hUsd: 55_000_000,
          liquidityUsd: 10_000_000,
          marketCapUsd: 900_000_000,
          poolAgeDays: 400,
          buySharePct: health.buySharePct,
          dexName: 'Meteora',
        },
        health
      ),
      sourceLabel: 'CoinGecko + GeckoTerminal',
      updatedAt: '2026-12-05T12:00:00Z',
    };

    const rules: PulseRule[] = [
      {
        id: 'r1',
        assetId: 'jupiter-exchange-solana',
        symbol: 'JUP',
        type: 'price_above',
        threshold: 0.6,
        enabled: true,
        createdAt: '2026-12-05T10:00:00Z',
      },
      {
        id: 'r2',
        assetId: 'jupiter-exchange-solana',
        symbol: 'JUP',
        type: 'daily_jump_pct',
        threshold: 10,
        enabled: true,
        createdAt: '2026-12-05T10:00:00Z',
      },
    ];
    const alerts = evaluatePulseRules(rules, { [asset.id]: asset });
    expect(alerts).toHaveLength(2);
    expect(alerts[0].message).toContain('$0.6200');
    expect(describeRulePlainEnglish('daily_drop_pct', 8)).toBe('Notify on a -8% 24h drop');

    expect(safeParseSavedIds('{bad', ['solana'])).toEqual(['solana']);
    expect(safeParseRules('null', [])).toEqual([]);
    const brief = buildDailyLeadBrief([asset]);
    expect(brief.moverCount).toBe(1);
    expect(brief.title).toContain('Jupiter rallied 11.40% in 24 hours');
  });

  it('filters stablecoins, wrapped SOL IDs, and unsafe names out of the daily lead spotlight', () => {
    expect(isStableOrWrappedSymbol('usdt')).toBe(true);
    expect(isStableOrWrappedSymbol('USD1', 0.9986, 0.01)).toBe(true);
    expect(isStableOrWrappedSymbol('CBBTC')).toBe(true);
    expect(isDuplicateSolVariant('wrapped-solana')).toBe(true);
    expect(isDuplicateSolVariant('solana')).toBe(false);
    expect(isStableOrWrappedSymbol('NVDAx', 131.05, -9.0)).toBe(false);
    expect(isConsumerSafeAssetName('p=nis', 'P=NIS')).toBe(false);
    expect(isConsumerSafeAssetName('NVIDIA xStock', 'NVDAx')).toBe(true);

    const usdtHealth = evaluateAssetHealth({
      symbol: 'USDT',
      name: 'Tether',
      category: 'solana-movers',
      priceUsd: 1,
      priceChange24hPct: 0.01,
      volume24hUsd: 99_000_000_000,
      liquidityUsd: null,
      marketCapUsd: 100_000_000_000,
      poolAgeDays: 1000,
      buys24h: null,
      sells24h: null,
      top10HoldersPct: null,
      isHoneypot: false,
      gtScore: null,
      mintSafety: null,
    });
    const nvdaHealth = evaluateAssetHealth({
      symbol: 'NVDAx',
      name: 'NVIDIA xStock',
      category: 'tokenized-stocks',
      priceUsd: 131.05,
      priceChange24hPct: -9.01,
      volume24hUsd: 20_000_000,
      liquidityUsd: 3_400_000,
      marketCapUsd: 118_000_000,
      poolAgeDays: 180,
      buys24h: null,
      sells24h: null,
      top10HoldersPct: null,
      isHoneypot: false,
      gtScore: null,
      mintSafety: null,
    });
    const makeAsset = (
      id: string,
      symbol: string,
      name: string,
      category: PulseAsset['category'],
      ch24: number,
      health: typeof usdtHealth
    ): PulseAsset => ({
      id,
      coingeckoId: id,
      solanaMint: null,
      poolAddress: null,
      dexName: null,
      poolObservedAt: null,
      symbol,
      name,
      imageUrl: null,
      category,
      priceUsd: 100,
      priceChange1hPct: null,
      priceChange24hPct: ch24,
      priceChange7dPct: null,
      volume24hUsd: 1_000_000,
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
          symbol,
          name,
          category,
          priceUsd: 100,
          priceChange1hPct: null,
          priceChange24hPct: ch24,
          volume24hUsd: 1_000_000,
          liquidityUsd: null,
          marketCapUsd: null,
          poolAgeDays: null,
          buySharePct: null,
          dexName: null,
        },
        health
      ),
      sourceLabel: 'CoinGecko Markets',
      updatedAt: '2026-12-05T12:00:00Z',
    });

    const lead = selectLeadConsumerAsset([
      makeAsset('tether', 'USDT', 'Tether', 'solana-movers', 0.01, usdtHealth),
      makeAsset('nvidia-xstock', 'NVDAx', 'NVIDIA xStock', 'tokenized-stocks', -9.01, nvdaHealth),
    ]);
    expect(lead?.symbol).toBe('NVDAx');
    const brief = buildDailyLeadBrief([lead!]);
    expect(brief.title).toBe('NVIDIA xStock fell 9.01% in 24 hours');
  });
});
