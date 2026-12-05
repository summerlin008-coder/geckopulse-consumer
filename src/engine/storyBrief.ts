import { formatAgeLabel, formatCompactUsd, formatSignedPct, formatUsd } from './formatters';
import type { HealthCheckResult, PlainEnglishStory, PulseAsset } from './types';

export interface StoryInput {
  symbol: string;
  name: string;
  category: PulseAsset['category'];
  priceUsd: number;
  priceChange1hPct: number | null;
  priceChange24hPct: number;
  volume24hUsd: number;
  liquidityUsd: number | null;
  marketCapUsd: number | null;
  poolAgeDays: number | null;
  buySharePct: number | null;
  dexName: string | null;
}

export function buildPlainEnglishStory(
  input: StoryInput,
  health: HealthCheckResult
): PlainEnglishStory {
  const ticker = input.symbol.toUpperCase();
  const abs24 = Math.abs(input.priceChange24hPct);
  const directionVerb =
    input.priceChange24hPct >= 8
      ? 'jumps'
      : input.priceChange24hPct >= 1.5
        ? 'climbs'
        : input.priceChange24hPct <= -8
          ? 'slides'
          : input.priceChange24hPct <= -1.5
            ? 'dips'
            : 'holds steady';

  let badgeText = 'Solana Mover';
  if (input.category === 'tokenized-stocks') badgeText = 'Tokenized Stock';
  if (input.category === 'rwa-trending') badgeText = 'Real-World Asset';
  if (input.category === 'fresh-pools') badgeText = 'Fresh Pool';

  const headline =
    input.category === 'tokenized-stocks'
      ? `${input.name} (${ticker}) ${directionVerb} ${formatSignedPct(input.priceChange24hPct)} to ${formatUsd(input.priceUsd)}`
      : `${ticker} ${directionVerb} ${formatSignedPct(input.priceChange24hPct)} on ${formatCompactUsd(input.volume24hUsd)} daily activity`;

  const sentences: string[] = [];

  if (input.category === 'tokenized-stocks') {
    sentences.push(
      `This on-chain stock tracker is priced at ${formatUsd(input.priceUsd)} today, ${
        abs24 >= 5 ? 'making a noticeable move' : 'trading calmly'
      } with ${formatCompactUsd(input.volume24hUsd)} in 24-hour volume.`
    );
  } else if (input.category === 'rwa-trending') {
    sentences.push(
      `Real-world commodity and treasury demand pushed ${input.name} ${formatSignedPct(input.priceChange24hPct)} over the past day.`
    );
  } else if (input.category === 'fresh-pools') {
    const age = formatAgeLabel(input.poolAgeDays);
    const venue = input.dexName ? ` on ${input.dexName}` : ' on Solana';
    sentences.push(
      `Launched ${age}${venue}, attracting ${formatCompactUsd(input.volume24hUsd)} in trading activity with ${formatCompactUsd(input.liquidityUsd)} in the pool.`
    );
  } else {
    const turnover =
      input.marketCapUsd && input.marketCapUsd > 0
        ? (input.volume24hUsd / input.marketCapUsd) * 100
        : null;
    if (turnover !== null && turnover > 25) {
      sentences.push(
        `Heavy interest today: ${formatCompactUsd(input.volume24hUsd)} changed hands—about ${turnover.toFixed(0)}% of its market size.`
      );
    } else {
      sentences.push(
        `Trading at ${formatUsd(input.priceUsd)} with ${formatCompactUsd(input.volume24hUsd)} in 24-hour volume across Solana markets.`
      );
    }
  }

  if (input.buySharePct !== null) {
    if (input.buySharePct >= 56) {
      sentences.push(`Buyers are leading sellers (${input.buySharePct}% buy orders today).`);
    } else if (input.buySharePct <= 44) {
      sentences.push(`More sellers than buyers right now (${100 - input.buySharePct}% sell orders).`);
    } else {
      sentences.push(`Buyers and sellers are fairly balanced (${input.buySharePct}% buy orders).`);
    }
  } else if (input.priceChange1hPct !== null && Math.abs(input.priceChange1hPct) >= 2) {
    sentences.push(
      `Momentum in the last hour is ${formatSignedPct(input.priceChange1hPct)}, signaling fresh short-term activity.`
    );
  }

  const safetyTakeaway =
    health.tier === 'green'
      ? 'Health check looks solid: deep liquidity and clean safety signals.'
      : health.tier === 'amber'
        ? `Watch closely: ${health.checks.find((c) => c.status !== 'pass')?.summary ?? 'moderate risk flags present'}.`
        : `Heads up: ${health.checks.find((c) => c.status === 'warn')?.summary ?? 'thin pool or open mint controls'}.`;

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
  moverCount: number;
  greenCount: number;
  topMoverSymbol: string | null;
}

export function buildDailyLeadBrief(assets: PulseAsset[]): DailyLeadBrief {
  if (assets.length === 0) {
    return {
      title: 'Waiting for today’s live Solana market snapshot',
      deck: 'Refresh to pull live CoinGecko prices, tokenized stocks, and on-chain safety checks.',
      moverCount: 0,
      greenCount: 0,
      topMoverSymbol: null,
    };
  }

  const sortedByMove = [...assets].sort(
    (a, b) => Math.abs(b.priceChange24hPct) - Math.abs(a.priceChange24hPct)
  );
  const top = sortedByMove[0];
  const greenCount = assets.filter((a) => a.health.tier === 'green').length;
  const stockAsset = assets.find((a) => a.category === 'tokenized-stocks');

  const stockClause = stockAsset
    ? ` Meanwhile, tokenized stock ${stockAsset.symbol.toUpperCase()} sits at ${formatUsd(stockAsset.priceUsd)} (${formatSignedPct(stockAsset.priceChange24hPct)}).`
    : '';

  return {
    title: `${top.name} (${top.symbol.toUpperCase()}) leads today’s Solana pulse at ${formatSignedPct(top.priceChange24hPct)}`,
    deck: `${greenCount} of ${assets.length} tracked assets pass our steady-liquidity health bar today.${stockClause}`,
    moverCount: assets.length,
    greenCount,
    topMoverSymbol: top.symbol.toUpperCase(),
  };
}
