import { formatAgeLabel, formatCompactUsd, formatSignedPct } from './formatters';
import type { HealthCheckInput, HealthCheckItem, HealthCheckResult, HealthTier } from './types';

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function evaluateAssetHealth(input: HealthCheckInput): HealthCheckResult {
  let score = 100;
  let forceRed = false;
  const checks: HealthCheckItem[] = [];

  // 1. Liquidity / Cash Cushion Check
  const hasMarketActivity =
    (input.liquidityUsd !== null && Number.isFinite(input.liquidityUsd)) ||
    (Number.isFinite(input.volume24hUsd) && input.volume24hUsd > 0);
  const effectiveLiquidity =
    input.liquidityUsd !== null && Number.isFinite(input.liquidityUsd)
      ? input.liquidityUsd
      : Number.isFinite(input.volume24hUsd)
        ? input.volume24hUsd * 0.35
        : 0;
  const usingEstimatedLiquidity = input.liquidityUsd === null;

  if (!hasMarketActivity) {
    score -= 18;
    checks.push({
      id: 'liquidity',
      label: 'Cash cushion to exit',
      status: 'caution',
      summary: 'Pool depth unavailable',
      detail: 'Live pool reserves could not be loaded right now; verify pool size before swapping.',
    });
  } else if (effectiveLiquidity < 25_000) {
    score -= 38;
    forceRed = true;
    checks.push({
      id: 'liquidity',
      label: 'Cash cushion to exit',
      status: 'warn',
      summary: `Thin pool (${formatCompactUsd(effectiveLiquidity)})`,
      detail: 'Even a $500 trade could noticeably swing the price here.',
    });
  } else if (effectiveLiquidity < 200_000) {
    score -= 16;
    checks.push({
      id: 'liquidity',
      label: 'Cash cushion to exit',
      status: 'caution',
      summary: `Moderate depth (${formatCompactUsd(effectiveLiquidity)})`,
      detail: usingEstimatedLiquidity
        ? 'Estimated from 24h volume; stick to modest trade sizes.'
        : 'Enough for small consumer trades, but large orders can move price.',
    });
  } else {
    checks.push({
      id: 'liquidity',
      label: 'Cash cushion to exit',
      status: 'pass',
      summary: `Healthy depth (${formatCompactUsd(effectiveLiquidity)})`,
      detail: usingEstimatedLiquidity
        ? 'Strong daily trading volume supports everyday entry and exit.'
        : 'Deep pool available for smooth everyday swaps without big price jumps.',
    });
  }

  // 2. Age & Track Record Check
  if (input.poolAgeDays !== null) {
    const ageLabel = formatAgeLabel(input.poolAgeDays);
    if (input.poolAgeDays < 3) {
      score -= 26;
      checks.push({
        id: 'age',
        label: 'Track record',
        status: 'warn',
        summary: `Brand new (${ageLabel})`,
        detail: 'Newly created pools carry higher failure and sharp reversal risk.',
      });
    } else if (input.poolAgeDays < 30) {
      score -= 12;
      checks.push({
        id: 'age',
        label: 'Track record',
        status: 'caution',
        summary: `Young market (${ageLabel})`,
        detail: 'Still building history; watch liquidity stability over the coming weeks.',
      });
    } else {
      checks.push({
        id: 'age',
        label: 'Track record',
        status: 'pass',
        summary: `Established (${ageLabel})`,
        detail: 'Active long enough to show real ongoing market participation.',
      });
    }
  } else {
    checks.push({
      id: 'age',
      label: 'Track record',
      status: 'pass',
      summary: 'Listed market asset',
      detail: 'Tracked across major CoinGecko exchange & market venues.',
    });
  }

  // 3. Buyer vs. Seller Mood (24h Transaction Balance)
  let buySharePct: number | null = null;
  if (
    input.buys24h !== null &&
    input.sells24h !== null &&
    input.buys24h + input.sells24h > 0
  ) {
    const totalTx = input.buys24h + input.sells24h;
    buySharePct = Math.round((input.buys24h / totalTx) * 100);
    if (buySharePct < 32) {
      score -= 16;
      checks.push({
        id: 'flow',
        label: 'Buyer vs. seller mood',
        status: 'warn',
        summary: `${buySharePct}% buyers / ${100 - buySharePct}% sellers`,
        detail: 'Heavy selling compared with buying over the past 24 hours.',
      });
    } else if (buySharePct > 84 || buySharePct < 40) {
      score -= 7;
      checks.push({
        id: 'flow',
        label: 'Buyer vs. seller mood',
        status: 'caution',
        summary: `${buySharePct}% buyers / ${100 - buySharePct}% sellers`,
        detail:
          buySharePct > 84
            ? 'One-sided buying surge — watch for sudden profit-taking.'
            : 'Sellers currently outnumber buyers today.',
      });
    } else {
      checks.push({
        id: 'flow',
        label: 'Buyer vs. seller mood',
        status: 'pass',
        summary: `${buySharePct}% buyers / ${100 - buySharePct}% sellers`,
        detail: 'Healthy two-way trading activity across buyers and sellers.',
      });
    }
  }

  // 4. Daily Volatility Check
  const absChange = Math.abs(input.priceChange24hPct);
  if (absChange > 35) {
    score -= 22;
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      status: 'warn',
      summary: `Sharp move (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Swinging over 35% in one day — expect fast, unpredictable price changes.',
    });
  } else if (absChange > 15) {
    score -= 10;
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      status: 'caution',
      summary: `Active swing (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Moving faster than usual today; double-check before acting on impulse.',
    });
  } else {
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      status: 'pass',
      summary: `Measured pace (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Today’s movement sits within a calm everyday range.',
    });
  }

  // 5. On-Chain Solana Mint & Holder Safety
  if (input.isHoneypot === true) {
    score = Math.min(score, 20);
    forceRed = true;
    checks.push({
      id: 'mint',
      label: 'Solana token controls',
      status: 'warn',
      summary: 'Sell restriction flagged',
      detail: 'On-chain token checks indicate buyers may not be able to sell freely.',
    });
  } else if (input.mintSafety?.verifiedOnChain) {
    const isRegulated =
      input.mintSafety.isRegulatedIssuerAsset || input.category === 'tokenized-stocks';
    if (isRegulated) {
      checks.push({
        id: 'mint',
        label: 'Solana token controls',
        status: 'pass',
        summary: input.mintSafety.isToken2022
          ? 'Regulated Issuer (Token-2022)'
          : 'Regulated Issuer Asset',
        detail:
          'Issuer mint & compliance controls are expected on tokenized stocks/RWAs to process shares and splits.',
      });
    } else if (input.mintSafety.mintAuthority !== null) {
      score -= 34;
      forceRed = true;
      checks.push({
        id: 'mint',
        label: 'Solana token controls',
        status: 'warn',
        summary: 'Creator can print new tokens',
        detail: 'Live Solana RPC shows Mint Authority is still enabled on this token.',
      });
    } else if (input.mintSafety.freezeAuthority !== null) {
      score -= 16;
      checks.push({
        id: 'mint',
        label: 'Solana token controls',
        status: 'caution',
        summary: 'Freeze authority active',
        detail: 'Supply is capped, but the creator retains power to freeze wallet transfers.',
      });
    } else {
      checks.push({
        id: 'mint',
        label: 'Solana token controls',
        status: 'pass',
        summary: 'Supply locked on Solana',
        detail: 'Verified live via Solana RPC: both mint and freeze authorities are disabled.',
      });
    }
  }

  if (input.top10HoldersPct !== null && Number.isFinite(input.top10HoldersPct)) {
    if (input.top10HoldersPct > 72 && input.category !== 'tokenized-stocks') {
      score -= 10;
      checks.push({
        id: 'holders',
        label: 'Ownership spread',
        status: 'caution',
        summary: `Top 10 hold ${input.top10HoldersPct.toFixed(1)}%`,
        detail: 'A small group of wallets controls most of the supply.',
      });
    } else {
      checks.push({
        id: 'holders',
        label: 'Ownership spread',
        status: 'pass',
        summary: `Top 10 hold ${input.top10HoldersPct.toFixed(1)}%`,
        detail: 'Tracked holder distribution from GeckoTerminal on-chain records.',
      });
    }
  }

  const finalScore = clampScore(score);
  let tier: HealthTier;
  if (forceRed || finalScore < 46) {
    tier = 'red';
  } else if (finalScore < 74) {
    tier = 'amber';
  } else {
    tier = 'green';
  }

  const tierLabel =
    tier === 'green'
      ? 'Steady & Liquid'
      : tier === 'amber'
        ? 'Watch Closely'
        : 'Thin or High Risk';

  const consumerSummary =
    tier === 'green'
      ? `${input.symbol.toUpperCase()} clears core liquidity and on-chain safety checks for everyday tracking.`
      : tier === 'amber'
        ? `${input.symbol.toUpperCase()} is active today, with at least one caution area to review first.`
        : `${input.symbol.toUpperCase()} has thin pool depth, fresh launch risk, or open token controls.`;

  return {
    score: finalScore,
    tier,
    tierLabel,
    consumerSummary,
    buySharePct,
    checks,
  };
}
