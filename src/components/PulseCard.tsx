import { Bookmark, Check, ShieldCheck } from 'lucide-react';
import { formatCompactUsd, formatSignedPct, formatUsd } from '../engine/formatters';
import type { PulseAsset } from '../engine/types';
import { HealthBadge } from './HealthBadge';
import { Sparkline } from './Sparkline';

interface PulseCardProps {
  asset: PulseAsset;
  isSelected: boolean;
  isWatched: boolean;
  isCheckingOnChain: boolean;
  onSelect: (asset: PulseAsset) => void;
  onToggleWatch: (asset: PulseAsset) => void;
  onRunDeepCheck: (asset: PulseAsset) => void;
}

export function PulseCard({
  asset,
  isSelected,
  isWatched,
  isCheckingOnChain,
  onSelect,
  onToggleWatch,
  onRunDeepCheck,
}: PulseCardProps) {
  const positive = asset.priceChange24hPct >= 0;

  return (
    <article
      onClick={() => onSelect(asset)}
      className={`cursor-pointer rounded-xl border bg-[#FFFFFF] p-4 transition-colors sm:p-5 ${
        isSelected
          ? 'border-[#00A86B] ring-1 ring-[#00A86B]/25'
          : 'border-[#E5E0D8] hover:border-[#CFC8BC]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {asset.imageUrl ? (
            <img
              src={asset.imageUrl}
              alt={`${asset.name} icon`}
              className="h-10 w-10 shrink-0 rounded-full border border-[#E5E0D8] bg-[#F2EFE9] object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5E0D8] bg-[#F2EFE9] text-xs font-bold text-[#0F172A]">
              {asset.symbol.slice(0, 3).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-bold text-[#0F172A]">
                {asset.name}
              </h3>
              <span className="font-mono-num rounded bg-[#F2EFE9] px-1.5 py-0.5 text-xs font-semibold text-[#525866]">
                {asset.symbol.toUpperCase()}
              </span>
              <span className="rounded-full bg-[#F2EFE9] px-2 py-0.5 text-[11px] font-medium text-[#525866]">
                {asset.story.badgeText}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#525866]">
              24h activity {formatCompactUsd(asset.volume24hUsd)}
              {asset.liquidityUsd !== null
                ? ` · Pool cash ${formatCompactUsd(asset.liquidityUsd)}`
                : asset.marketCapUsd
                  ? ` · Market size ${formatCompactUsd(asset.marketCapUsd)}`
                  : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block">
            <Sparkline points={asset.sparkline7d} positive={positive} />
          </div>
          <div className="text-right">
            <div className="font-mono-num text-base font-bold text-[#0F172A]">
              {formatUsd(asset.priceUsd)}
            </div>
            <div
              className={`font-mono-num text-xs font-semibold ${
                positive ? 'text-[#00A86B]' : 'text-[#D92D20]'
              }`}
            >
              {formatSignedPct(asset.priceChange24hPct)} today
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 border-t border-[#F2EFE9] pt-3">
        <p className="text-sm font-semibold leading-snug text-[#0F172A]">
          {asset.story.headline}
        </p>
        <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-[#525866]">
          {asset.story.whyMoving} {asset.story.safetyTakeaway}
        </p>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <HealthBadge
            tier={asset.health.tier}
            label={asset.health.tierLabel}
            score={asset.health.score}
          />
          {asset.mintSafety?.verifiedOnChain && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E5E0D8] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-medium text-[#0F172A]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#00A86B]" />
              On-chain checked
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {asset.solanaMint && (
            <button
              type="button"
              disabled={isCheckingOnChain}
              onClick={() => onRunDeepCheck(asset)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9] disabled:opacity-60"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#00A86B]" />
              <span>{isCheckingOnChain ? 'Checking...' : 'Check safety'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleWatch(asset)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              isWatched
                ? 'border-[#00A86B] bg-[#DCFCE7]/60 text-[#047857]'
                : 'border-[#E5E0D8] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F2EFE9]'
            }`}
          >
            {isWatched ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Watching</span>
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                <span>Watch</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
