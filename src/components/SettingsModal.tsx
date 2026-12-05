import { useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import type { ApiSettings } from '../services/coingecko';

interface SettingsModalProps {
  open: boolean;
  settings: ApiSettings;
  isSandbox: boolean;
  isBgmPlaying: boolean;
  onSave: (next: ApiSettings) => void;
  onToggleSandbox: (enable: boolean) => void;
  onToggleBgm: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  isSandbox,
  isBgmPlaying,
  onSave,
  onToggleSandbox,
  onToggleBgm,
  onClose,
}: SettingsModalProps) {
  const [apiKey, setApiKey] = useState(settings.coingeckoApiKey);
  const [tier, setTier] = useState<ApiSettings['coingeckoTier']>(settings.coingeckoTier);
  const [rpcUrl, setRpcUrl] = useState(settings.solanaRpcUrl);

  if (!open) return null;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      coingeckoApiKey: apiKey.trim(),
      coingeckoTier: apiKey.trim() ? (tier === 'public' ? 'demo' : tier) : 'public',
      solanaRpcUrl: rpcUrl.trim() || 'https://solana-rpc.publicnode.com',
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Data, Audio & API Settings"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#E5E0D8] bg-[#FFFFFF] p-5">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
          <h2 className="text-base font-extrabold text-[#0F172A]">
            Settings &amp; Audio
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#525866] hover:bg-[#F2EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div className="rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#0F172A]">
                  Ambient Morning Audio
                </div>
                <p className="text-[11px] text-[#525866]">
                  Optional calm instrumental loop while reading today’s brief.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleBgm}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                  isBgmPlaying
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#047857]'
                    : 'border-[#E5E0D8] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F2EFE9]'
                }`}
              >
                {isBgmPlaying ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span>{isBgmPlaying ? 'Playing' : 'Play BGM'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A]">
              CoinGecko API Tier (Optional)
            </label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as ApiSettings['coingeckoTier'])}
              className="mt-1 h-10 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 text-xs font-medium text-[#0F172A]"
            >
              <option value="public">Keyless Public API (Default)</option>
              <option value="demo">Demo Key (x-cg-demo-api-key)</option>
              <option value="pro">Analyst / Pro Key (x-cg-pro-api-key)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A]">
              Optional Session CoinGecko Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Leave blank for free public endpoints"
              className="font-mono-num mt-1 h-10 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 text-xs text-[#0F172A]"
            />
            <p className="mt-1 text-[11px] text-[#525866]">
              Stored only in browser session memory. Never committed or bundled.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A]">
              Solana Mainnet RPC Endpoint
            </label>
            <input
              type="url"
              value={rpcUrl}
              onChange={(e) => setRpcUrl(e.target.value)}
              className="font-mono-num mt-1 h-10 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 text-xs text-[#0F172A]"
            />
          </div>

          <div className="rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#0F172A]">
                  Data Mode
                </div>
                <p className="text-[11px] text-[#525866]">
                  {isSandbox
                    ? 'Currently in Offline Sandbox mode.'
                    : 'Currently reading live CoinGecko & Solana RPC.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onToggleSandbox(!isSandbox);
                  onClose();
                }}
                className="h-10 shrink-0 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
              >
                {isSandbox ? 'Use Live API' : 'Open Offline Sandbox'}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-[#E5E0D8] px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#00A86B] px-4 text-xs font-semibold text-white hover:bg-[#008F5B]"
            >
              Save &amp; Refresh
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
