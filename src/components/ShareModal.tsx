import { useEffect, useState } from 'react';
import { Check, Copy, Download, Image as ImageIcon, X } from 'lucide-react';
import { formatSignedPct, formatUsd } from '../engine/formatters';
import type { PulseAsset, TriggeredPulseAlert } from '../engine/types';
import {
  renderMorningPulseCardDataUrl,
  type ShareCardFormat,
} from '../services/shareCard';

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
  const [format, setFormat] = useState<ShareCardFormat>('story');
  const [includeWatchlist, setIncludeWatchlist] = useState(false);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);

  const supportsImageCopy =
    typeof navigator !== 'undefined' &&
    typeof ClipboardItem !== 'undefined' &&
    Boolean(navigator.clipboard?.write);

  useEffect(() => {
    if (!open || !leadAsset) return;
    let cancelled = false;
    setError(null);
    setCopiedText(false);
    setCopiedImage(false);
    renderMorningPulseCardDataUrl({
      leadAsset,
      watchlistAssets,
      alerts,
      isSandbox,
      format,
      includeWatchlist,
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
  }, [open, leadAsset, watchlistAssets, alerts, isSandbox, format, includeWatchlist]);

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
      `${leadAsset.story.whyMoving}${leadAsset.story.safetyTakeaway ? ` ${leadAsset.story.safetyTakeaway}` : ''}`,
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

  async function handleCopyImage() {
    if (!dataUrl || !supportsImageCopy) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 2000);
    } catch {
      // ignore clipboard permission blocks; Download PNG always works
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Share Morning Brief Card"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-[#FFFFFF] p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E0D8] pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              Shareable Morning Pulse Card
            </h2>
            <p className="text-xs text-[#525866]">
              Export a clean social poster or plain-English digest with CoinGecko attribution.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#525866] hover:bg-[#F2EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-[#F2EFE9] p-1">
            <button
              type="button"
              onClick={() => setFormat('story')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                format === 'story'
                  ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                  : 'text-[#525866] hover:text-[#0F172A]'
              }`}
            >
              Story (4:5)
            </button>
            <button
              type="button"
              onClick={() => setFormat('wide')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                format === 'wide'
                  ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                  : 'text-[#525866] hover:text-[#0F172A]'
              }`}
            >
              Social Wide (16:9)
            </button>
          </div>

          {format === 'story' && watchlistAssets.length > 0 && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
              <input
                type="checkbox"
                checked={includeWatchlist}
                onChange={(e) => setIncludeWatchlist(e.target.checked)}
                className="accent-[#00A86B]"
              />
              <span>Include Watchlist ({Math.min(3, watchlistAssets.length)})</span>
            </label>
          )}
        </div>

        <div className="mt-4">
          {error ? (
            <p className="rounded-lg bg-[#FEE4E2] p-3 text-xs text-[#B42318]">{error}</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt="GeckoPulse shareable daily briefing card"
              className="mx-auto max-h-[50vh] w-auto rounded-xl border border-[#E5E0D8]"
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
            className="h-10 rounded-lg border border-[#E5E0D8] px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCopyTextBrief}
            disabled={!leadAsset}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            {copiedText ? <Check className="h-3.5 w-3.5 text-[#00A86B]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedText ? 'Copied Brief' : 'Copy Text Brief'}</span>
          </button>
          {supportsImageCopy && dataUrl && (
            <button
              type="button"
              onClick={handleCopyImage}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
            >
              {copiedImage ? (
                <Check className="h-3.5 w-3.5 text-[#00A86B]" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
              <span>{copiedImage ? 'Image Copied' : 'Copy Image'}</span>
            </button>
          )}
          {dataUrl && (
            <a
              href={dataUrl}
              download={`geckopulse-${format}-${new Date().toISOString().slice(0, 10)}.png`}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#00A86B] px-4 text-xs font-semibold text-white hover:bg-[#008F5B]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PNG</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
