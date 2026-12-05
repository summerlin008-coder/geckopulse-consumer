import { useEffect, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { formatSignedPct, formatUsd } from '../engine/formatters';
import type { PulseAsset, TriggeredPulseAlert } from '../engine/types';
import { renderMorningPulseCardDataUrl } from '../services/shareCard';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  leadAsset: PulseAsset | null;
  watchlistAssets: PulseAsset[];
  alerts: TriggeredPulseAlert[];
  isSandbox: boolean;
}

export function ShareModal({
  open,
  onClose,
  leadAsset,
  watchlistAssets,
  alerts,
  isSandbox,
}: ShareModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    if (!open || !leadAsset) return;
    let cancelled = false;
    setError(null);
    setCopiedText(false);
    renderMorningPulseCardDataUrl({
      leadAsset,
      watchlistAssets,
      alerts,
      isSandbox,
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to generate image');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, leadAsset, watchlistAssets, alerts, isSandbox]);

  if (!open) return null;

  async function handleCopyTextBrief() {
    if (!leadAsset) return;
    const watchLines = watchlistAssets
      .slice(0, 3)
      .map(
        (a) =>
          `• ${a.symbol.toUpperCase()}: ${formatUsd(a.priceUsd)} (${formatSignedPct(a.priceChange24hPct)}) — ${a.health.tierLabel}`
      )
      .join('\n');

    const text = [
      `GeckoPulse Daily Brief (${new Date().toLocaleDateString('en-US')})`,
      `${leadAsset.story.headline}`,
      `${leadAsset.story.whyMoving} ${leadAsset.story.safetyTakeaway}`,
      watchLines ? `\nWatchlist:\n${watchLines}` : '',
      `\nData powered by CoinGecko API & Solana Mainnet RPC`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // clipboard denied in headless context
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Share Morning Brief Card"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-[#FFFFFF] p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              Shareable Morning Pulse Card
            </h2>
            <p className="text-xs text-[#525866]">
              Exports a PNG card or plain-English digest with CoinGecko API attribution.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-lg p-1.5 text-[#525866] hover:bg-[#F2EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          {error ? (
            <p className="rounded-lg bg-[#FEE4E2] p-3 text-xs text-[#B42318]">{error}</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt="GeckoPulse shareable daily briefing card"
              className="mx-auto max-h-[52vh] w-auto rounded-xl border border-[#E5E0D8]"
            />
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl bg-[#FAF9F5] text-xs font-medium text-[#525866]">
              Rendering high-resolution briefing card...
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5E0D8] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCopyTextBrief}
            disabled={!leadAsset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            {copiedText ? <Check className="h-3.5 w-3.5 text-[#00A86B]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedText ? 'Copied Brief' : 'Copy Text Brief'}</span>
          </button>
          {dataUrl && (
            <a
              href={dataUrl}
              download={`geckopulse-brief-${new Date().toISOString().slice(0, 10)}.png`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A86B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008F5B]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PNG Card</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
