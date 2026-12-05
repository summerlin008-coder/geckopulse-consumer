import { formatAgeAgo, formatCompactUsd, formatSignedPct, formatUsd } from './formatters';
import type { HealthCheckResult, PlainEnglishStory, PulseAsset, SolanaMintSafety } from './types';

export interface StoryInput {
  symbol: string;
  name: string;
  category: PulseAsset['category'];
  priceUsd: number;
  priceChange1hPct: number | null;
  priceChange24hPct: number;
  priceChange7dPct?: number | null;
  volume24hUsd: number;
  liquidityUsd: number | null;
  marketCapUsd: number | null;
  poolAgeDays: number | null;
  buySharePct: number | null;
  dexName: string | null;
  mintSafety?: SolanaMintSafety | null;
}

const STABLE_OR_WRAPPED_SYMBOLS = new Set([
  'USDT',
  'USDC',
  'USD1',
  'USDP',
  'USDD',
  'TUSD',
  'GUSD',
  'BUSD',
  'EURC',
  'EURCV',
  'RLUSD',
  'PYUSD',
  'DAI',
  'FDUSD',
  'USDS',
  'USDG',
  'USDE',
  'SOFID',
  'CBBTC',
  'WBTC',
  'WETH',
  'WSOL',
  'BBSOL',
  'SOLVBTC',
]);

// Verified CoinGecko IDs that represent wrapped/derivative duplicates of SOL
export const WRAPPED_SOL_COINGECKO_IDS = new Set([
  'wrapped-solana',
  'bybit-staked-sol',
  'wrapped-staked-sol',
  'binance-staked-sol',
  'jito-staked-sol',
  'marinade-staked-sol',
]);

export function isDuplicateSolVariant(coingeckoId: string | null | undefined): boolean {
  return Boolean(coingeckoId && WRAPPED_SOL_COINGECKO_IDS.has(coingeckoId));
}

export function isStableOrWrappedSymbol(
  symbol: string,
  priceUsd?: number,
  priceChange24hPct?: number
): boolean {
  const upper = symbol.trim().toUpperCase();
  if (STABLE_OR_WRAPPED_SYMBOLS.has(upper)) return true;
  if (
    priceUsd !== undefined &&
    priceChange24hPct !== undefined &&
    /USD|EUR|CASH/.test(upper) &&
    priceUsd >= 0.96 &&
    priceUsd <= 1.04 &&
    Math.abs(priceChange24hPct) < 0.8
  ) {
    return true;
  }
  return false;
}

const UNSAFE_CONSUMER_TOKEN_RE =
  /(p=nis|penis|cock|dick|porn|nsfw|fuck|shit|bitch|cunt|nigga|whore|slut|retard|boob|tits|asshole|cum)/i;

export function isConsumerSafeAssetName(name: string, symbol: string): boolean {
  return !UNSAFE_CONSUMER_TOKEN_RE.test(name) && !UNSAFE_CONSUMER_TOKEN_RE.test(symbol);
}

/**
 * Single plain-English directional phrase formatter used across both feed cards and posters.
 * Avoids awkward double negatives like "drops -21.04%" — produces "fell 21.04%", "rose 3.21%", or "was unchanged".
 */
export function formatPlainMovePhrase(change24hPct: number): string {
  const rounded = Math.abs(change24hPct) < 0.05 ? 0 : change24hPct;
  const absStr = `${Math.abs(rounded).toFixed(2)}%`;
  if (rounded >= 8) return `rallied ${absStr}`;
  if (rounded >= 1.5) return `rose ${absStr}`;
  if (rounded > 0) return `edged up ${absStr}`;
  if (rounded <= -8) return `fell ${absStr}`;
  if (rounded <= -1.5) return `dipped ${absStr}`;
  if (rounded < 0) return `edged down ${absStr}`;
  return 'was unchanged';
}

export function buildPlainEnglishStory(
  input: StoryInput,
  health: HealthCheckResult
): PlainEnglishStory {
  const ticker = input.symbol.toUpperCase();
  const abs24 = Math.abs(input.priceChange24hPct);
  const movePhrase = formatPlainMovePhrase(input.priceChange24hPct);

  let badgeText = 'Solana Ecosystem';
  if (input.category === 'tokenized-stocks') badgeText = 'Tokenized Stock';
  if (input.category === 'rwa-trending') badgeText = 'Real-World Asset';
  if (input.category === 'fresh-pools') badgeText = 'Fresh Pool';

  const headline =
    input.category === 'tokenized-stocks'
      ? `${input.name} (${ticker}) ${movePhrase} to ${formatUsd(input.priceUsd)}`
      : `${ticker} ${movePhrase} on ${formatCompactUsd(input.volume24hUsd)} 24h volume`;

  const sentences: string[] = [];

  if (input.category === 'tokenized-stocks') {
    const venueNote =
      input.liquidityUsd !== null
        ? `with ${formatCompactUsd(input.liquidityUsd)} in Solana pool reserves`
        : 'on CoinGecko Markets';
    sentences.push(
      `This 24/7 tokenized equity sits at ${formatUsd(input.priceUsd)}, ${
        abs24 >= 5 ? 'moving briskly' : 'trading calmly'
      } ${venueNote}.`
    );
  } else if (input.category === 'rwa-trending') {
    sentences.push(
      `Real-world commodity and treasury demand moved ${input.name} (${formatSignedPct(input.priceChange24hPct)}) over the past day.`
    );
  } else if (input.category === 'fresh-pools') {
    const ago = formatAgeAgo(input.poolAgeDays);
    const venue = input.dexName ? ` on ${input.dexName}` : ' on Solana';
    sentences.push(
      `Launched ${ago}${venue}, recording ${formatCompactUsd(input.volume24hUsd)} in 24h swaps against ${formatCompactUsd(input.liquidityUsd)} pool reserves.`
    );
  } else {
    const turnover =
      input.marketCapUsd && input.marketCapUsd > 0
        ? (input.volume24hUsd / input.marketCapUsd) * 100
        : null;
    if (turnover !== null && turnover > 25) {
      sentences.push(
        `Heavy global turnover: ${formatCompactUsd(input.volume24hUsd)} traded over 24h on CoinGecko—about ${turnover.toFixed(0)}% of market size.`
      );
    } else {
      sentences.push(
        `Trading at ${formatUsd(input.priceUsd)} with ${formatCompactUsd(input.volume24hUsd)} in global 24h CoinGecko volume.`
      );
    }
  }

  if (input.buySharePct !== null) {
    if (input.buySharePct >= 56) {
      sentences.push(`Buyers outpace sellers on-chain (${input.buySharePct}% buy orders).`);
    } else if (input.buySharePct <= 44) {
      sentences.push(`Sellers outnumber buyers on-chain (${100 - input.buySharePct}% sell orders).`);
    } else {
      sentences.push(`Two-way DEX flow is balanced (${input.buySharePct}% buys).`);
    }
  } else if (input.priceChange1hPct !== null && Math.abs(input.priceChange1hPct) >= 2) {
    const reversing =
      (input.priceChange24hPct < 0 && input.priceChange1hPct > 0) ||
      (input.priceChange24hPct > 0 && input.priceChange1hPct < 0);
    sentences.push(
      reversing
        ? `Reversing slightly in the last hour (${formatSignedPct(input.priceChange1hPct)}).`
        : `Last-hour momentum sits at ${formatSignedPct(input.priceChange1hPct)}.`
    );
  }

  let safetyTakeaway = '';
  if (health.tier === 'red') {
    const warn = health.checks.find((c) => c.status === 'warn');
    safetyTakeaway = `Heads up: ${warn?.summary ?? 'thin reserves or open mint controls'}.`;
  } else if (health.tier === 'amber') {
    const caution = health.checks.find((c) => c.status === 'caution');
    safetyTakeaway = `Watch closely: ${caution?.summary ?? 'moderate risk flags present'}.`;
  } else if (input.mintSafety?.verifiedOnChain) {
    safetyTakeaway = input.mintSafety.isRegulatedIssuerAsset
      ? 'Token-2022 regulated issuer controls verified on Solana RPC.'
      : 'Mint and freeze authorities verified disabled on Solana RPC.';
  } else if (input.liquidityUsd !== null && input.category !== 'fresh-pools') {
    const venue = input.dexName ? `${input.dexName} pool` : 'Top Solana pool';
    safetyTakeaway = `${venue} holds ${formatCompactUsd(input.liquidityUsd)} in observed reserves.`;
  } else if (
    input.priceChange7dPct !== null &&
    input.priceChange7dPct !== undefined &&
    Math.abs(input.priceChange7dPct - input.priceChange24hPct) >= 5
  ) {
    safetyTakeaway =
      input.priceChange7dPct > 0 && input.priceChange24hPct < 0
        ? `Still ${formatSignedPct(input.priceChange7dPct)} over 7 days despite today’s pullback.`
        : `Extends a ${formatSignedPct(input.priceChange7dPct)} 7-day trend.`;
  }

  return {
    headline,
    whyMoving: sentences.join(' '),
    safetyTakeaway,
    badgeText,
  };
}

export interface DailyLeadBrief {
  title: string;
  deck: string;
  moodLabel: 'Broad Rally' | 'Broad Pullback' | 'Mixed Session';
  moodTone: 'green' | 'coral' | 'amber';
  moverCount: number;
  measuredCount: number;
  greenCount: number;
  topMoverSymbol: string | null;
  leadAsset: PulseAsset | null;
}

export function selectLeadConsumerAsset(assets: PulseAsset[]): PulseAsset | null {
  if (assets.length === 0) return null;

  const measuredMintPool = assets.filter(
    (a) =>
      a.solanaMint !== null &&
      !isDuplicateSolVariant(a.coingeckoId) &&
      (a.category === 'solana-movers' || a.category === 'tokenized-stocks') &&
      !isStableOrWrappedSymbol(a.symbol, a.priceUsd, a.priceChange24hPct) &&
      isConsumerSafeAssetName(a.name, a.symbol) &&
      a.health.hasMeasuredPoolLiquidity &&
      a.health.tier !== 'red'
  );

  const verifiedMintPool =
    measuredMintPool.length > 0
      ? measuredMintPool
      : assets.filter(
          (a) =>
            a.solanaMint !== null &&
            !isDuplicateSolVariant(a.coingeckoId) &&
            (a.category === 'solana-movers' || a.category === 'tokenized-stocks') &&
            !isStableOrWrappedSymbol(a.symbol, a.priceUsd, a.priceChange24hPct) &&
            isConsumerSafeAssetName(a.name, a.symbol) &&
            a.health.tier !== 'red'
        );

  const curatedPool =
    verifiedMintPool.length > 0
      ? verifiedMintPool
      : assets.filter(
          (a) =>
            !isDuplicateSolVariant(a.coingeckoId) &&
            (a.category === 'solana-movers' || a.category === 'tokenized-stocks') &&
            !isStableOrWrappedSymbol(a.symbol, a.priceUsd, a.priceChange24hPct) &&
            isConsumerSafeAssetName(a.name, a.symbol) &&
            a.health.tier !== 'red'
        );

  const pool = curatedPool.length > 0 ? curatedPool : assets;
  return [...pool].sort(
    (a, b) => Math.abs(b.priceChange24hPct) - Math.abs(a.priceChange24hPct)
  )[0];
}

export function buildDailyLeadBrief(assets: PulseAsset[]): DailyLeadBrief {
  if (assets.length === 0) {
    return {
      title: 'Waiting for today’s live Solana market snapshot',
      deck: 'Refresh to pull live CoinGecko prices, tokenized stocks, and Solana pool checks.',
      moodLabel: 'Mixed Session',
      moodTone: 'amber',
      moverCount: 0,
      measuredCount: 0,
      greenCount: 0,
      topMoverSymbol: null,
      leadAsset: null,
    };
  }

  const top = selectLeadConsumerAsset(assets) ?? assets[0];
  const measuredAssets = assets.filter((a) => a.health.hasMeasuredPoolLiquidity);
  const greenCount = measuredAssets.filter((a) => a.health.tier === 'green').length;

  const activeCore = assets.filter(
    (a) =>
      !isStableOrWrappedSymbol(a.symbol, a.priceUsd, a.priceChange24hPct) &&
      !isDuplicateSolVariant(a.coingeckoId)
  );
  const gainers = activeCore.filter((a) => a.priceChange24hPct > 0.5).length;
  const decliners = activeCore.filter((a) => a.priceChange24hPct < -0.5).length;

  const moodLabel: DailyLeadBrief['moodLabel'] =
    gainers >= Math.max(3, decliners * 1.4)
      ? 'Broad Rally'
      : decliners >= Math.max(3, gainers * 1.4)
        ? 'Broad Pullback'
        : 'Mixed Session';
  const moodTone: DailyLeadBrief['moodTone'] =
    moodLabel === 'Broad Rally' ? 'green' : moodLabel === 'Broad Pullback' ? 'coral' : 'amber';

  const stockAsset = assets.find(
    (a) => a.category === 'tokenized-stocks' && a.id !== top.id
  );

  const title = `${top.name} ${formatPlainMovePhrase(top.priceChange24hPct)} in 24 hours`;

  const healthClause =
    measuredAssets.length > 0
      ? `${greenCount} of ${measuredAssets.length} pool-checked tokens show strong reserves.`
      : `${assets.length} assets tracked across CoinGecko markets.`;

  const stockClause = stockAsset
    ? ` Tokenized stock ${stockAsset.symbol.toUpperCase()} sits at ${formatUsd(stockAsset.priceUsd)} (${formatSignedPct(stockAsset.priceChange24hPct)}).`
    : '';

  return {
    title,
    deck: `Biggest 24h move among featured Solana assets today (${top.symbol.toUpperCase()} at ${formatUsd(top.priceUsd)}). ${healthClause}${stockClause}`,
    moodLabel,
    moodTone,
    moverCount: assets.length,
    measuredCount: measuredAssets.length,
    greenCount,
    topMoverSymbol: top.symbol.toUpperCase(),
    leadAsset: top,
  };
}
