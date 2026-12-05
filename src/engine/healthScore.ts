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

const SCOPE_NOTE =
  'Pool health reflects observed DEX reserves, pool age, order balance, and mint controls—not price stability.';

export function evaluateAssetHealth(input: HealthCheckInput): HealthCheckResult {
  const hasMeasuredPoolLiquidity =
    input.liquidityUsd !== null && Number.isFinite(input.liquidityUsd);
  const hasRpcCheck = Boolean(input.mintSafety?.verifiedOnChain);
  const hasScoreableInputs =
    hasMeasuredPoolLiquidity || input.isHoneypot === true;

  let score = 100;
  let forceRed = false;
  const checks: HealthCheckItem[] = [];

  // 1. Observed DEX Pool Reserves (never inferred from trading volume)
  if (!hasMeasuredPoolLiquidity) {
    checks.push({
      id: 'liquidity',
      label: 'Observed pool reserves',
      sourceKind: 'market',
      status: 'info',
      summary: 'Liquidity not measured',
      detail:
        input.volume24hUsd > 0
          ? `CoinGecko global 24h turnover is ${formatCompactUsd(input.volume24hUsd)}. Run Check safety to query Solana DEX reserves.`
          : 'No Solana DEX pool reserve sample available for this token yet.',
    });
  } else {
    const reserves = input.liquidityUsd as number;
    if (reserves < 25_000) {
      score -= 38;
      forceRed = true;
      checks.push({
        id: 'liquidity',
        label: 'Observed pool reserves',
        sourceKind: 'pool',
        status: 'warn',
        summary: `Thin reserves (${formatCompactUsd(reserves)})`,
        detail: 'Low pool reserves; even modest swaps can shift price sharply.',
      });
    } else if (reserves < 200_000) {
      score -= 16;
      checks.push({
        id: 'liquidity',
        label: 'Observed pool reserves',
        sourceKind: 'pool',
        status: 'caution',
        summary: `Moderate reserves (${formatCompactUsd(reserves)})`,
        detail: 'Supports small everyday swaps; larger trades can still move pool price.',
      });
    } else {
      checks.push({
        id: 'liquidity',
        label: 'Observed pool reserves',
        sourceKind: 'pool',
        status: 'pass',
        summary: `Strong reserves (${formatCompactUsd(reserves)})`,
        detail: 'Observed GeckoTerminal pool reserves (not a guarantee of zero slippage on oversized orders).',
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
      detail: 'Tracked via CoinGecko Markets; pool creation date not yet sampled.',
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

  // 4. Daily Price Swing (separate from pool reserves)
  const absChange = Math.abs(input.priceChange24hPct);
  if (absChange > 35) {
    score -= 22;
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      sourceKind: 'market',
      status: 'warn',
      summary: `Sharp move (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Swinging over 35% in 24 hours — expect fast, unpredictable price moves.',
    });
  } else if (absChange > 15) {
    score -= 10;
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      sourceKind: 'market',
      status: 'caution',
      summary: `Active swing (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Price is moving faster than usual today even if pool reserves are deep.',
    });
  } else {
    checks.push({
      id: 'volatility',
      label: 'Daily price swing',
      sourceKind: 'market',
      status: 'pass',
      summary: `Measured pace (${formatSignedPct(input.priceChange24hPct)})`,
      detail: 'Today’s price movement sits within a calm everyday range.',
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
  } else if (hasRpcCheck && input.mintSafety) {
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

  // Suppress composite score whenever observed pool liquidity is absent (unless honeypot flagged)
  if (!hasScoreableInputs) {
    return {
      score: null,
      tier: 'unverified',
      tierLabel: hasRpcCheck ? 'RPC Checked • Unmeasured Pool' : 'Liquidity Not Measured',
      scopeNote: SCOPE_NOTE,
      consumerSummary: hasRpcCheck
        ? `Solana RPC inspected ${input.symbol.toUpperCase()} mint controls, while DEX pool reserves could not be measured—so no composite score is assigned.`
        : `${input.symbol.toUpperCase()} has live CoinGecko market quotes, while Solana pool reserves are unmeasured—no rating assigned.`,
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
      ? 'Pool: Strong'
      : tier === 'amber'
        ? 'Pool: Moderate'
        : 'Pool: Thin / Risk';

  const consumerSummary =
    tier === 'green'
      ? `${input.symbol.toUpperCase()} shows strong observed pool reserves and healthy trading balance (independent of 24h price swings).`
      : tier === 'amber'
        ? `${input.symbol.toUpperCase()} has moderate pool reserves or a caution signal to review before swapping.`
        : `${input.symbol.toUpperCase()} shows thin observed pool reserves, new-pool risk, or open mint controls.`;

  return {
    score: finalScore,
    tier,
    tierLabel,
    scopeNote: SCOPE_NOTE,
    consumerSummary,
    buySharePct,
    hasMeasuredPoolLiquidity,
    checks,
  };
}
