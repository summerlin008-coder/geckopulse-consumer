import { formatCompactUsd, formatSignedPct, formatUsd } from './formatters';
import type { PulseAsset, PulseRule, PulseRuleType, TriggeredPulseAlert } from './types';

export function evaluatePulseRules(
  rules: PulseRule[],
  assetsById: Record<string, PulseAsset>
): TriggeredPulseAlert[] {
  const alerts: TriggeredPulseAlert[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const asset = assetsById[rule.assetId];
    if (!asset) continue;

    const ticker = asset.symbol.toUpperCase();

    switch (rule.type) {
      case 'price_above':
        if (asset.priceUsd >= rule.threshold) {
          alerts.push({
            ruleId: rule.id,
            assetId: asset.id,
            symbol: ticker,
            message: `${ticker} reached ${formatUsd(asset.priceUsd)} (above your ${formatUsd(rule.threshold)} target)`,
            severity: 'positive',
          });
        }
        break;
      case 'price_below':
        if (asset.priceUsd <= rule.threshold) {
          alerts.push({
            ruleId: rule.id,
            assetId: asset.id,
            symbol: ticker,
            message: `${ticker} dipped to ${formatUsd(asset.priceUsd)} (below your ${formatUsd(rule.threshold)} alert)`,
            severity: 'negative',
          });
        }
        break;
      case 'daily_jump_pct':
        if (asset.priceChange24hPct >= Math.abs(rule.threshold)) {
          alerts.push({
            ruleId: rule.id,
            assetId: asset.id,
            symbol: ticker,
            message: `${ticker} surged ${formatSignedPct(asset.priceChange24hPct)} today (past your +${Math.abs(rule.threshold)}% trigger)`,
            severity: 'positive',
          });
        }
        break;
      case 'daily_drop_pct':
        if (asset.priceChange24hPct <= -Math.abs(rule.threshold)) {
          alerts.push({
            ruleId: rule.id,
            assetId: asset.id,
            symbol: ticker,
            message: `${ticker} fell ${formatSignedPct(asset.priceChange24hPct)} today (past your -${Math.abs(rule.threshold)}% trigger)`,
            severity: 'negative',
          });
        }
        break;
      case 'volume_above_usd':
        if (asset.volume24hUsd >= rule.threshold) {
          alerts.push({
            ruleId: rule.id,
            assetId: asset.id,
            symbol: ticker,
            message: `${ticker} 24h activity hit ${formatCompactUsd(asset.volume24hUsd)} (above ${formatCompactUsd(rule.threshold)})`,
            severity: 'info',
          });
        }
        break;
    }
  }

  return alerts;
}

export function describeRulePlainEnglish(type: PulseRuleType, threshold: number): string {
  switch (type) {
    case 'price_above':
      return `Notify when price rises to ${formatUsd(threshold)}`;
    case 'price_below':
      return `Notify when price drops to ${formatUsd(threshold)}`;
    case 'daily_jump_pct':
      return `Notify on a +${Math.abs(threshold)}% 24h jump`;
    case 'daily_drop_pct':
      return `Notify on a -${Math.abs(threshold)}% 24h drop`;
    case 'volume_above_usd':
      return `Notify if 24h volume tops ${formatCompactUsd(threshold)}`;
  }
}

export function safeParseSavedIds(raw: string | null, fallback: string[]): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return fallback;
}

export function safeParseRules(raw: string | null, fallback: PulseRule[]): PulseRule[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.every(
        (r) =>
          r &&
          typeof r.id === 'string' &&
          typeof r.assetId === 'string' &&
          typeof r.symbol === 'string' &&
          typeof r.type === 'string' &&
          typeof r.threshold === 'number' &&
          Number.isFinite(r.threshold) &&
          typeof r.enabled === 'boolean'
      )
    ) {
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return fallback;
}
