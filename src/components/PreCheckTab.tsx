import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  formatCompactUsd,
  formatSignedPct,
  formatUsd,
  isValidSolanaAddress,
  shortenAddress,
} from '../engine/formatters';
import type { PulseAsset } from '../engine/types';
import { HealthBadge } from './HealthBadge';

interface PreCheckTabProps {
  onLookupMint: (mintAddress: string) => Promise<PulseAsset>;
  onAddToFeedAndWatch: (asset: PulseAsset) => void;
  onOpenShareAsset: (asset: PulseAsset) => void;
}

const PRESET_MINTS = [
  { label: 'Jupiter (JUP)', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { label: 'NVIDIA xStock (NVDAx)', mint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh' },
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'Raydium (RAY)', mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R' },
];

export function PreCheckTab({
  onLookupMint,
  onAddToFeedAndWatch,
  onOpenShareAsset,
}: PreCheckTabProps) {
  const [mintInput, setMintInput] = useState(PRESET_MINTS[0].mint);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PulseAsset | null>(null);

  async function runCheck(targetMint?: string) {
    const clean = (targetMint ?? mintInput).trim();
    if (!isValidSolanaAddress(clean)) {
      setError('Enter a valid Solana token mint address (32–44 base58 characters).');
      return;
    }
    setMintInput(clean);
    setLoading(true);
    setError(null);
    try {
      const asset = await onLookupMint(clean);
      setResult(asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Token check failed.');
    } finally {
      setLoading(false);
    }
  }

  const observedTime = result?.poolObservedAt
    ? new Date(result.poolObservedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] p-4 sm:p-5">
        <h2 className="text-lg font-extrabold text-[#0F172A]">
          Pre-Check Any Solana Token Before You Trade
        </h2>
        <p className="mt-1 max-w-[68ch] text-sm text-[#525866]">
          Paste any Solana mint address to inspect observed DEX pool reserves, pool age, buyer vs. seller balance, and live Solana Mint and Freeze Authorities in plain English.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runCheck();
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#525866]" />
            <input
              type="text"
              value={mintInput}
              onChange={(e) => setMintInput(e.target.value)}
              placeholder="Paste Solana token mint address"
              aria-label="Solana token mint address"
              className="font-mono-num h-11 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] pr-3 pl-9 text-xs text-[#0F172A] focus:border-[#00A86B] focus:bg-[#FFFFFF] focus:outline-none sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#00A86B] px-5 text-sm font-semibold text-white hover:bg-[#008F5B] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{loading ? 'Checking Solana...' : 'Run Health Check'}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#525866]">Quick examples:</span>
          {PRESET_MINTS.map((preset) => (
            <button
              key={preset.mint}
              type="button"
              onClick={() => runCheck(preset.mint)}
              className="h-9 rounded-full border border-[#E5E0D8] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEE4E2]/70 p-3 text-sm text-[#B42318]">
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E0D8] pb-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-extrabold text-[#0F172A]">
                  {result.name} ({result.symbol.toUpperCase()})
                </h3>
                <HealthBadge
                  tier={result.health.tier}
                  label={result.health.tierLabel}
                  score={result.health.score}
                />
              </div>
              <p className="mt-1 font-mono-num text-xs text-[#525866]">
                Mint: {shortenAddress(result.solanaMint)}
                {result.mintSafety?.isToken2022 ? ' · Token-2022 Program' : ' · SPL Token Program'}
                {result.mintSafety?.rpcSlot
                  ? ` · RPC Slot ${result.mintSafety.rpcSlot.toLocaleString()}`
                  : ''}
              </p>
              {result.poolAddress && (
                <p className="mt-1 text-xs text-[#525866]">
                  Pool:{' '}
                  <a
                    href={`https://www.geckoterminal.com/solana/pools/${result.poolAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-num font-semibold text-[#047857] hover:underline"
                  >
                    {result.dexName ?? 'Solana DEX'} ({shortenAddress(result.poolAddress)})
                  </a>
                  {observedTime ? ` · Observed ${observedTime}` : ''}
                </p>
              )}
            </div>

            <div className="text-right">
              <div className="font-mono-num text-xl font-extrabold text-[#0F172A]">
                {formatUsd(result.priceUsd)}
              </div>
              <div
                className={`font-mono-num text-xs font-semibold ${
                  result.priceChange24hPct >= 0 ? 'text-[#00A86B]' : 'text-[#D92D20]'
                }`}
              >
                {formatSignedPct(result.priceChange24hPct)} (24h) ·{' '}
                {result.liquidityUsd !== null
                  ? `Reserves ${formatCompactUsd(result.liquidityUsd)}`
                  : 'Liquidity not measured'}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-lg bg-[#FAF9F5] p-3">
            <p className="text-sm font-medium text-[#0F172A]">
              {result.health.consumerSummary}
            </p>
            <p className="mt-1 text-xs text-[#525866]">{result.health.scopeNote}</p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {result.health.checks.map((check) => {
              const Icon =
                check.status === 'pass'
                  ? CheckCircle2
                  : check.status === 'caution'
                    ? AlertTriangle
                    : check.status === 'warn'
                      ? ShieldAlert
                      : Info;
              const tone =
                check.status === 'pass'
                  ? 'border-[#BBF7D0] bg-[#DCFCE7]/30'
                  : check.status === 'caution'
                    ? 'border-[#FDE68A] bg-[#FEF3C7]/40'
                    : check.status === 'warn'
                      ? 'border-[#FECACA] bg-[#FEE4E2]/40'
                      : 'border-[#E5E0D8] bg-[#FAF9F5]';
              const iconColor =
                check.status === 'pass'
                  ? 'text-[#00A86B]'
                  : check.status === 'caution'
                    ? 'text-[#D97706]'
                    : check.status === 'warn'
                      ? 'text-[#D92D20]'
                      : 'text-[#525866]';

              return (
                <div key={check.id} className={`rounded-lg border p-3 ${tone}`}>
                  <div className="flex items-start gap-2">
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#0F172A]">{check.label}</div>
                      <div className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                        {check.summary}
                      </div>
                      <p className="mt-1 text-xs text-[#525866]">{check.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E5E0D8] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onAddToFeedAndWatch(result)}
                className="h-10 rounded-lg bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B]"
              >
                Add to Watchlist &amp; Inspect
              </button>
              <button
                type="button"
                onClick={() => onOpenShareAsset(result)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
              >
                <Share2 className="h-3.5 w-3.5 text-[#00A86B]" />
                <span>Share Asset Card</span>
              </button>
            </div>
            {result.solanaMint && (
              <a
                href={`https://explorer.solana.com/address/${result.solanaMint}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00A86B] hover:underline"
              >
                <span>Open on Solana Explorer</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
