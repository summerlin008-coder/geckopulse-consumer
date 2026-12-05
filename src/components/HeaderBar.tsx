import { RefreshCw, Share2, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import type { DataProvenanceState } from '../engine/types';

interface HeaderBarProps {
  provenance: DataProvenanceState;
  isRefreshing: boolean;
  isBgmPlaying: boolean;
  onRefresh: () => void;
  onToggleBgm: () => void;
  onOpenShare: () => void;
  onOpenSettings: () => void;
}

export function HeaderBar({
  provenance,
  isRefreshing,
  isBgmPlaying,
  onRefresh,
  onToggleBgm,
  onOpenShare,
  onOpenSettings,
}: HeaderBarProps) {
  const syncClock = provenance.lastSyncedAt
    ? new Date(provenance.lastSyncedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const badgeClass =
    provenance.mode === 'LIVE_API'
      ? 'bg-[#DCFCE7] text-[#047857] border-[#BBF7D0]'
      : provenance.mode === 'OFFLINE_SANDBOX'
        ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
        : 'bg-[#FEE4E2] text-[#B42318] border-[#FECACA]';

  const badgeText =
    provenance.mode === 'LIVE_API'
      ? `LIVE COINGECKO${provenance.solanaSlot ? ` • SLOT ${provenance.solanaSlot.toLocaleString()}` : ''}${syncClock ? ` • ${syncClock}` : ''}`
      : provenance.mode === 'OFFLINE_SANDBOX'
        ? 'DETERMINISTIC SIMULATION ONLY'
        : provenance.mode === 'RATE_LIMITED'
          ? 'API RATE LIMITED'
          : 'LIVE SYNC ERROR';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E0D8] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="./assets/geckopulse-mark.png"
            alt="GeckoPulse logo"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-lg border border-[#E5E0D8] object-cover"
          />
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-base font-extrabold tracking-tight text-[#0F172A]">
              GeckoPulse
            </span>
            <span className="hidden truncate text-xs font-medium text-[#525866] md:inline">
              Plain-English Solana Daily Pulse
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh live CoinGecko & Solana RPC data"
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold sm:inline-flex ${badgeClass}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                provenance.mode === 'LIVE_API'
                  ? 'bg-[#00A86B]'
                  : provenance.mode === 'OFFLINE_SANDBOX'
                    ? 'bg-[#D97706]'
                    : 'bg-[#D92D20]'
              }`}
            />
            <span className="font-mono-num whitespace-nowrap">{badgeText}</span>
            <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh market feed"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F2EFE9] sm:hidden"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleBgm}
            aria-label={isBgmPlaying ? 'Pause ambient background music' : 'Play ambient background music'}
            aria-pressed={isBgmPlaying}
            title={isBgmPlaying ? 'Pause ambient morning audio' : 'Play ambient morning audio'}
            className={`hidden h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition sm:inline-flex ${
              isBgmPlaying
                ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#047857] hover:bg-[#BBF7D0]/60'
                : 'border-[#E5E0D8] bg-[#FFFFFF] text-[#525866] hover:bg-[#F2EFE9] hover:text-[#0F172A]'
            }`}
          >
            {isBgmPlaying ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden lg:inline">{isBgmPlaying ? 'Audio On' : 'Audio'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="API, Audio & RPC Settings"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] text-[#525866] hover:bg-[#F2EFE9] hover:text-[#0F172A] sm:h-9 sm:w-9"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#00A86B] px-3.5 text-xs font-semibold text-white transition hover:bg-[#008F5B] sm:h-9 sm:px-3"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share Brief</span>
          </button>
        </div>
      </div>
    </header>
  );
}
