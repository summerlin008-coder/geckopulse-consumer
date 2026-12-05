import { formatAgeLabel, formatCompactUsd, formatSignedPct } from './formatters';
import type {
  HealthCheckInput,
  HealthCheckItem,
  HealthCheckResult,
  HealthTier,
} from './types';

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function evaluateAssetHealth(input: HealthCheckInput): HealthCheckResult {
  const hasMeasuredPoolLiquidity =
    input.liquidityUsd !== null && Number.isFinite(input.liquidityUsd);
  const hasRpcCheck = Boolean(input.mintSafety?.verifiedOnChain);
  const hasScoreableInputs =
    hasMeasuredPoolLiquidity || input.isHoneypot === true || hasRpcCheck;

  let score = 100;
  let forceRed = false;
  const checks: HealthCheckItem[] = [];

  // 1. Observed DEX Pool Cash Cushion (never inferred from trading volume)
  if (!hasMeasuredPoolLiquidity) {
    checks.push({
      id: 'liquidity',
      label: 'Solana pool depth',
      sourceKind: 'market',
      status: 'info',
      summary: 'Liquidity not measured',
      detail:
        input.volume24hUsd > 0
          ? `CoinGecko global 24h turnover is ${formatCompactUsd(input.volume24hUsd)}. Run Check safety to measure live Solana DEX pool depth.`
          : 'Live Solana DEX pool reserves have not been sampled for this asset yet.',
    });
  } else {
    const poolCash = input.liquidityUsd as number;
    if (poolCash < 25_000) {
      score -= 38;
      forceRed = true;
      checks.push({
        id: 'liquidity',
        label: 'Solana pool depth',
        sourceKind: 'pool',
        status: 'warn',
        summary: `Thin pool (${formatCompactUsd(poolCash)})`,
        detail: 'Even a $500 trade could noticeably move the price in this pool.',
      });
    } else if (poolCash < 200_000) {
      score -= 16;
      checks.push({
        id: 'liquidity',
        label: 'Solana pool depth',
        sourceKind: 'pool',
        status: 'caution',
        summary: `Moderate pool (${formatCompactUsd(poolCash)})`,
        detail: 'Supports small everyday swaps, while large orders can still move price.',
      });
    } else {
      checks.push({
        id: 'liquidity',
        label: 'Solana pool depth',
        sourceKind: 'pool',
        status: 'pass',
        summary: `Healthy pool (${formatCompactUsd(poolCash)})`,
        detail: 'Observed Solana DEX reserves support smooth everyday swaps.',
      });
    }
  }

  // 2. Pool Age & Track Record Check
  if (input.poolAgeDays !== null) {
    const ageLabel = formatAgeLabel(input.poolAgeDays);
    if (input.poolAgeDays < 3) {
      score -= 26;
      checks.push({
        id: 'age',
        label: 'Pool track record',
        sourceKind: 'pool',
        status: 'warn',
        summary: `Brand new (${ageLabel})`,
        detail: 'Newly launched pools carry higher failure and sharp reversal risk.',
      });
    } else if (input.poolAgeDays < 30) {
      score -= 12;
      checks.push({
        id: 'age',
        label: 'Pool track record',
        sourceKind: 'pool',
        status: 'caution',
        summary: `Young pool (${ageLabel})`,
        detail: 'Still building trading history; keep an eye on pool stability.',
      });
    } else {
      checks.push({
        id: 'age',
        label: 'Pool track record',
        sourceKind: 'pool',
        status: 'pass',
        summary: `Established (${ageLabel})`,
        detail: 'Solana pool has operated long enough to show sustained activity.',
      });
    }
  } else {
    checks.push({
      id: 'age',
      label: 'Market listing',
      sourceKind: 'market',
      status: 'info',
      summary: 'Listed market asset',
      detail: 'Tracked via CoinGecko Markets; pool creation timestamp not yet sampled.',
    });
  }

  // 3. Buyer vs. Seller Mood (24h Observed Pool Transactions)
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
        sourceKind: 'pool',
        status: 'warn',
        summary: `${buySharePct}% buyers / ${100 - buySharePct}% sellers`,
        detail: 'Heavy selling compared with buying across observed 24h DEX trades.',
      });
    } else if (buySharePct > 84 || buySharePct < 40) {
      score -= 7;
      checks.push({
        id: 'flow',
        label: 'Buyer vs. seller mood',
        sourceKind: 'pool',
        status: 'caution',
        summary: `${buySharePct}% buyers / ${100 - buySharePct}% sellers`,
        detail:
          buySharePct > 84
            ? 'One-sided buying surge — watch for sudden profit-taking.'
            : 'Sellers currently outnumber buyers on-chain today.',
      });
    } else {
      checks.push({
        id: 'flow',
        label: 'Buyer vs. seller mood',
        sourceKind: 'pool',
        status: 'pass',
        summary: `${buySharePct}% buyers / ${100 - buySharePct}% sellers`,
        detail: 'Balanced two-way order flow on the Solana pool over the past 24 hours.',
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
      sourceKind: 'market',
      status: 'warn',
      summary: `Sharp move (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Swinging over 35% in 24 hours — expect fast, unpredictable moves.',
    });
  } else if (absChange > 15) {
    score -= 10;
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      sourceKind: 'market',
      status: 'caution',
      summary: `Active swing (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Moving faster than usual today; verify depth before acting.',
    });
  } else {
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      sourceKind: 'market',
      status: 'pass',
      summary: `Measured pace (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Today’s movement sits within an everyday range.',
    });
  }

  // 5. On-Chain Solana RPC Mint & Holder Verification
  if (input.isHoneypot === true) {
    score = Math.min(score, 20);
    forceRed = true;
    checks.push({
      id: 'mint',
      label: 'Solana RPC mint controls',
      sourceKind: 'rpc',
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
        label: 'Solana RPC mint controls',
        sourceKind: 'rpc',
        status: 'pass',
        summary: input.mintSafety.isToken2022
          ? 'Regulated Issuer (Token-2022)'
          : 'Regulated Issuer Asset',
        detail:
          'Solana RPC confirms Token-2022 issuer controls required for regulated share custody and splits.',
      });
    } else if (input.mintSafety.mintAuthority !== null) {
      score -= 34;
      forceRed = true;
      checks.push({
        id: 'mint',
        label: 'Solana RPC mint controls',
        sourceKind: 'rpc',
        status: 'warn',
        summary: 'Mint authority enabled',
        detail: 'Live Solana RPC shows the creator can still mint new supply.',
      });
    } else if (input.mintSafety.freezeAuthority !== null) {
      score -= 16;
      checks.push({
        id: 'mint',
        label: 'Solana RPC mint controls',
        sourceKind: 'rpc',
        status: 'caution',
        summary: 'Freeze authority active',
        detail: 'Supply is capped, but live Solana RPC shows freeze authority remains active.',
      });
    } else {
      checks.push({
        id: 'mint',
        label: 'Solana RPC mint controls',
        sourceKind: 'rpc',
        status: 'pass',
        summary: 'Supply locked on Solana',
        detail: 'Verified on Solana Mainnet RPC: mint and freeze authorities are disabled.',
      });
    }
  } else {
    checks.push({
      id: 'mint',
      label: 'Solana RPC mint controls',
      sourceKind: 'rpc',
      status: 'info',
      summary: 'RPC check pending',
      detail: 'Tap Verify on Solana RPC to inspect live Mint and Freeze Authorities.',
    });
  }

  if (input.top10HoldersPct !== null && Number.isFinite(input.top10HoldersPct)) {
    if (input.top10HoldersPct > 72 && input.category !== 'tokenized-stocks') {
      score -= 10;
      checks.push({
        id: 'holders',
        label: 'Ownership spread',
        sourceKind: 'pool',
        status: 'caution',
        summary: `Top 10 hold ${input.top10HoldersPct.toFixed(1)}%`,
        detail: 'A small cluster of wallets holds most of the tracked supply.',
      });
    } else {
      checks.push({
        id: 'holders',
        label: 'Ownership spread',
        sourceKind: 'pool',
        status: 'pass',
        summary: `Top 10 hold ${input.top10HoldersPct.toFixed(1)}%`,
        detail: 'Observed holder distribution from GeckoTerminal on-chain records.',
      });
    }
  }

  // Suppress composite score when required pool/on-chain inputs are absent
  if (!hasScoreableInputs) {
    return {
      score: null,
      tier: 'unverified',
      tierLabel: 'Market Snapshot',
      consumerSummary: `${input.symbol.toUpperCase()} has live CoinGecko market quotes, while Solana DEX pool depth and RPC mint checks have not been measured yet.`,
      buySharePct,
      hasMeasuredPoolLiquidity: false,
      checks,
    };
  }

  if (!hasMeasuredPoolLiquidity && hasRpcCheck && !forceRed) {
    // RPC verified mint, but no DEX pool liquidity figure was found:
    // Surface RPC result transparently while suppressing composite pool-health score.
    return {
      score: null,
      tier: 'unverified',
      tierLabel: 'RPC Checked • Pool Pending',
      consumerSummary: `Solana RPC inspected ${input.symbol.toUpperCase()} mint controls, while DEX pool depth could not be measured right now.`,
      buySharePct,
      hasMeasuredPoolLiquidity: false,
      checks,
    };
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
      ? `${input.symbol.toUpperCase()} shows deep observed pool liquidity and healthy trading balance.`
      : tier === 'amber'
        ? `${input.symbol.toUpperCase()} is active today, with at least one caution factor to review first.`
        : `${input.symbol.toUpperCase()} shows thin observed pool reserves, new-pool risk, or open mint controls.`;

  return {
    score: finalScore,
    tier,
    tierLabel,
    consumerSummary,
    buySharePct,
    hasMeasuredPoolLiquidity,
    checks,
  };
}
