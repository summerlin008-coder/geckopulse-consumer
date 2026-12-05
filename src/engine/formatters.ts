export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs === 0) return '$0.00';
  if (abs >= 1000) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (abs >= 1) {
    return `${sign}$${abs.toFixed(2)}`;
  }
  if (abs >= 0.01) {
    return `${sign}$${abs.toFixed(4)}`;
  }
  const fixed = abs.toPrecision(4);
  return `${sign}$${fixed}`;
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '0.00%';
  }
  const rounded = Math.abs(value) < 0.005 ? 0 : value;
  if (rounded > 0) return `+${rounded.toFixed(2)}%`;
  if (rounded < 0) return `-${Math.abs(rounded).toFixed(2)}%`;
  return '0.00%';
}

function formatAgeDuration(poolAgeDays: number): string {
  if (poolAgeDays < 1) {
    const hours = Math.max(1, Math.round(poolAgeDays * 24));
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  }
  if (poolAgeDays < 45) {
    const days = Math.round(poolAgeDays);
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  const months = Math.round(poolAgeDays / 30);
  if (months < 24) {
    return `${months} ${months === 1 ? 'month' : 'months'}`;
  }
  const years = (poolAgeDays / 365).toFixed(1);
  return `${years} years`;
}

export function formatAgeLabel(poolAgeDays: number | null): string {
  if (poolAgeDays === null || !Number.isFinite(poolAgeDays) || poolAgeDays < 0) {
    return 'Established market';
  }
  return `${formatAgeDuration(poolAgeDays)} old`;
}

export function formatAgeAgo(poolAgeDays: number | null): string {
  if (poolAgeDays === null || !Number.isFinite(poolAgeDays) || poolAgeDays < 0) {
    return 'earlier';
  }
  return `${formatAgeDuration(poolAgeDays)} ago`;
}

export function computeSeriesReturnPct(points: number[]): number | null {
  const clean = points.filter((n) => Number.isFinite(n));
  if (clean.length < 2) return null;
  const first = clean[0];
  const last = clean[clean.length - 1];
  if (!Number.isFinite(first) || first <= 0) return null;
  return ((last - first) / first) * 100;
}

export function shortenAddress(address: string | null | undefined): string {
  if (!address) return '';
  if (address.length <= 12) return address;
  return `${address.slice(0, 5)}...${address.slice(-4)}`;
}

const SOLANA_BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaAddress(input: string): boolean {
  return SOLANA_BASE58_RE.test(input.trim());
}

export function calculatePoolAgeDays(
  createdAtIso: string | null | undefined,
  nowMs = Date.now()
): number | null {
  if (!createdAtIso) return null;
  const parsed = Date.parse(createdAtIso);
  if (!Number.isFinite(parsed)) return null;
  const diffDays = (nowMs - parsed) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 ? diffDays : 0;
}
