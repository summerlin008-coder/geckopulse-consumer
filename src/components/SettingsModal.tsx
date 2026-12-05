import { useState } from 'react';
import { X } from 'lucide-react';
import type { ApiSettings } from '../services/coingecko';

interface SettingsModalProps {
  open: boolean;
  settings: ApiSettings;
  isSandbox: boolean;
  onSave: (next: ApiSettings) => void;
  onToggleSandbox: (enable: boolean) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  isSandbox,
  onSave,
  onToggleSandbox,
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
      aria-label="Data & API Settings"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E0D8] bg-[#FFFFFF] p-5">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
          <h2 className="text-base font-extrabold text-[#0F172A]">
            API & Solana RPC Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#525866] hover:bg-[#F2EFE9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0F172A]">
              CoinGecko API Tier (Optional)
            </label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as ApiSettings['coingeckoTier'])}
              className="mt-1 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2 text-xs font-medium text-[#0F172A]"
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
              className="font-mono-num mt-1 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#0F172A]"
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
              className="font-mono-num mt-1 w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2 text-xs text-[#0F172A]"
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
                className="shrink-0 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
              >
                {isSandbox ? 'Use Live API' : 'Open Offline Sandbox'}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5E0D8] px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#00A86B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008F5B]"
            >
              Save & Refresh
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
