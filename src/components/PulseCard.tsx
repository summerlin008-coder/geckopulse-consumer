import { useState } from 'react';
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
  featuredLabel?: string;
  onSelect: (asset: PulseAsset) => void;
  onToggleWatch: (asset: PulseAsset) => void;
  onRunDeepCheck: (asset: PulseAsset) => void;
}

export function PulseCard({
  asset,
  isSelected,
  isWatched,
  isCheckingOnChain,
  featuredLabel,
  onSelect,
  onToggleWatch,
  onRunDeepCheck,
}: PulseCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const positive = asset.priceChange24hPct >= 0;
  const hasSparkline = asset.sparkline7d.filter((n) => Number.isFinite(n)).length >= 2;
  const canCheckSafety = Boolean(asset.solanaMint || asset.coingeckoId);

  return (
    <article
      onClick={() => onSelect(asset)}
      className={`cursor-pointer rounded-xl border bg-[#FFFFFF] p-4 transition-colors sm:p-5 ${
        isSelected
          ? 'border-[#00A86B] ring-1 ring-[#00A86B]/25'
          : 'border-[#E5E0D8] hover:border-[#CFC8BC]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative h-10 w-10 shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#BBF7D0] bg-[#DCFCE7] text-xs font-extrabold text-[#047857]">
              {asset.symbol.slice(0, 3).toUpperCase()}
            </div>
            {asset.imageUrl && !imgFailed && (
              <img
                src={asset.imageUrl}
                alt={`${asset.name} icon`}
                loading="lazy"
                onLoad={(e) => {
                  if (e.currentTarget.naturalWidth > 2) setImgLoaded(true);
                  else setImgFailed(true);
                }}
                onError={() => setImgFailed(true)}
                className={`absolute inset-0 h-10 w-10 rounded-full border border-[#E5E0D8] bg-[#FFFFFF] object-cover transition-opacity ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-bold text-[#0F172A] sm:text-base">
                {asset.name}
              </h3>
              <span className="font-mono-num shrink-0 rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[11px] font-semibold text-[#525866]">
                {asset.symbol.toUpperCase()}
              </span>
              {featuredLabel ? (
                <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                  {featuredLabel}
                </span>
              ) : (
                <span className="hidden rounded-full bg-[#F2EFE9] px-2 py-0.5 text-[11px] font-medium text-[#525866] sm:inline">
                  {asset.story.badgeText}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {hasSparkline ? (
            <div className="hidden sm:block">
              <Sparkline
                points={asset.sparkline7d}
                positive24h={positive}
                width={108}
                height={30}
              />
            </div>
          ) : asset.health.buySharePct !== null ? (
            <div className="hidden w-24 sm:block" title="24h Observed Buyers vs Sellers">
              <div className="flex justify-between text-[10px] font-semibold text-[#525866]">
                <span>{asset.health.buySharePct}% buys</span>
                <span>{100 - asset.health.buySharePct}%</span>
              </div>
              <div className="mt-1 flex h-1.5 w-full overflow-hidden rounded-full bg-[#FEE4E2]">
                <div
                  className="bg-[#00A86B]"
                  style={{ width: `${asset.health.buySharePct}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="text-right">
            <div className="font-mono-num text-sm font-bold text-[#0F172A] sm:text-base">
              {formatUsd(asset.priceUsd)}
            </div>
            <div
              className={`font-mono-num text-xs font-semibold ${
                positive ? 'text-[#00A86B]' : 'text-[#D92D20]'
              }`}
            >
              {formatSignedPct(asset.priceChange24hPct)} 24h
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated wrapping metadata + mobile chart row so values never truncate at 390px */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs text-[#525866]">
        <div className="font-mono-num flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>24h vol {formatCompactUsd(asset.volume24hUsd)}</span>
          {asset.liquidityUsd !== null ? (
            <span>· Pool {formatCompactUsd(asset.liquidityUsd)}</span>
          ) : asset.marketCapUsd ? (
            <span>· Cap {formatCompactUsd(asset.marketCapUsd)}</span>
          ) : null}
        </div>

        {hasSparkline ? (
          <div className="sm:hidden">
            <Sparkline
              points={asset.sparkline7d}
              positive24h={positive}
              width={88}
              height={24}
            />
          </div>
        ) : asset.health.buySharePct !== null ? (
          <div className="flex items-center gap-2 sm:hidden">
            <span className="font-mono-num text-[11px] font-semibold text-[#525866]">
              {asset.health.buySharePct}% buys
            </span>
            <div className="flex h-1.5 w-16 overflow-hidden rounded-full bg-[#FEE4E2]">
              <div
                className="bg-[#00A86B]"
                style={{ width: `${asset.health.buySharePct}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-3 border-t border-[#F2EFE9] pt-3">
        <p className="text-sm font-semibold leading-snug text-[#0F172A]">
          {asset.story.headline}
        </p>
        <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-[#525866]">
          {asset.story.whyMoving}
          {asset.story.safetyTakeaway ? ` ${asset.story.safetyTakeaway}` : ''}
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
              RPC checked
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {canCheckSafety && (
            <button
              type="button"
              disabled={isCheckingOnChain}
              onClick={() => onRunDeepCheck(asset)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9] disabled:opacity-60 sm:h-8 sm:px-2.5"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#00A86B]" />
              <span>{isCheckingOnChain ? 'Checking...' : 'Check safety'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleWatch(asset)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition sm:h-8 ${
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
