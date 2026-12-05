import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Bookmark,
  Check,
  CheckCircle2,
  ExternalLink,
  Info,
  Plus,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  formatCompactUsd,
  formatSignedPct,
  formatUsd,
  shortenAddress,
} from '../engine/formatters';
import type {
  HealthTier,
  PulseAsset,
  PulseRule,
  PulseRuleType,
  TriggeredPulseAlert,
} from '../engine/types';
import { describeRulePlainEnglish } from '../engine/watchlistRules';
import { fetchSolanaBalanceSol } from '../services/solanaRpc';
import { HealthBadge } from './HealthBadge';

interface HealthInspectorRailProps {
  selectedAsset: PulseAsset | null;
  watchlistAssets: PulseAsset[];
  watchedIds: string[];
  rules: PulseRule[];
  alerts: TriggeredPulseAlert[];
  solPriceUsd: number | null;
  solanaRpcUrl: string;
  activeTab: 'watchlist' | 'health';
  onTabChange: (tab: 'watchlist' | 'health') => void;
  onSelectAsset: (asset: PulseAsset) => void;
  onToggleWatch: (asset: PulseAsset) => void;
  onRemoveWatch: (assetId: string) => void;
  onAddRule: (rule: Omit<PulseRule, 'id' | 'createdAt'>) => void;
  onDeleteRule: (ruleId: string) => void;
  onRunDeepCheck: (asset: PulseAsset) => void;
  onOpenShareAsset: (asset: PulseAsset) => void;
  isCheckingOnChain: boolean;
}

function ScoreRing({ score, tier }: { score: number | null; tier: HealthTier }) {
  const size = 46;
  const stroke = 4.5;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const dashOffset = circ - (pct / 100) * circ;
  const strokeColor =
    tier === 'green'
      ? '#00A86B'
      : tier === 'amber'
        ? '#D97706'
        : tier === 'red'
          ? '#D92D20'
          : '#94A3B8';

  return (
    <div className="relative flex h-[46px] w-[46px] shrink-0 items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#F2EFE9"
          strokeWidth={stroke}
        />
        {score !== null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        )}
      </svg>
      <span className="font-mono-num absolute text-xs font-extrabold text-[#0F172A]">
        {score !== null ? score : '—'}
      </span>
    </div>
  );
}

export function HealthInspectorRail({
  selectedAsset,
  watchlistAssets,
  watchedIds,
  rules,
  alerts,
  solPriceUsd,
  solanaRpcUrl,
  activeTab,
  onTabChange,
  onSelectAsset,
  onToggleWatch,
  onRemoveWatch,
  onAddRule,
  onDeleteRule,
  onRunDeepCheck,
  onOpenShareAsset,
  isCheckingOnChain,
}: HealthInspectorRailProps) {
  const [ruleAssetId, setRuleAssetId] = useState<string>('');
  const [ruleType, setRuleType] = useState<PulseRuleType>('daily_jump_pct');
  const [ruleThreshold, setRuleThreshold] = useState<string>('8');

  const [walletInput, setWalletInput] = useState('');
  const [walletState, setWalletState] = useState<{
    loading: boolean;
    address: string | null;
    sol: number | null;
    slot: number | null;
    error: string | null;
  }>({ loading: false, address: null, sol: null, slot: null, error: null });

  const targetRuleAsset =
    watchlistAssets.find((a) => a.id === ruleAssetId) ??
    selectedAsset ??
    watchlistAssets[0] ??
    null;

  async function handleInspectWallet(addressOverride?: string) {
    const addr = (addressOverride ?? walletInput).trim();
    if (!addr) return;
    setWalletInput(addr);
    setWalletState({ loading: true, address: addr, sol: null, slot: null, error: null });
    try {
      const res = await fetchSolanaBalanceSol(addr, solanaRpcUrl);
      setWalletState({
        loading: false,
        address: addr,
        sol: res.sol,
        slot: res.slot,
        error: null,
      });
    } catch (err) {
      setWalletState({
        loading: false,
        address: addr,
        sol: null,
        slot: null,
        error: err instanceof Error ? err.message : 'Unable to reach Solana RPC',
      });
    }
  }

  function handleSubmitRule(e: React.FormEvent) {
    e.preventDefault();
    if (!targetRuleAsset) return;
    const numeric = Number(ruleThreshold);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    onAddRule({
      assetId: targetRuleAsset.id,
      symbol: targetRuleAsset.symbol,
      type: ruleType,
      threshold: numeric,
      enabled: true,
    });
  }

  const isSelectedWatched = selectedAsset ? watchedIds.includes(selectedAsset.id) : false;
  const observedClock = selectedAsset?.poolObservedAt
    ? new Date(selectedAsset.poolObservedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <aside className="rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] p-4 lg:sticky lg:top-[72px]">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F2EFE9] p-1">
        <button
          type="button"
          onClick={() => onTabChange('watchlist')}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
            activeTab === 'watchlist'
              ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
              : 'text-[#525866] hover:text-[#0F172A]'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>Watchlist ({watchlistAssets.length})</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('health')}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
            activeTab === 'health'
              ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
              : 'text-[#525866] hover:text-[#0F172A]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Health Card</span>
        </button>
      </div>

      {activeTab === 'watchlist' ? (
        <div className="mt-3.5 space-y-3.5">
          {alerts.length > 0 && (
            <div className="rounded-lg border border-[#BBF7D0] bg-[#DCFCE7]/50 p-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#047857]">
                <BellRing className="h-3.5 w-3.5 shrink-0" />
                <span>Triggered Pulse Alerts ({alerts.length})</span>
              </div>
              <ul className="mt-1.5 space-y-1">
                {alerts.map((alert) => (
                  <li
                    key={alert.ruleId}
                    className="text-xs leading-snug text-[#0F172A]"
                  >
                    {alert.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">Saved Watchlist</h3>
              <span className="text-xs text-[#525866]">1-tap inspect</span>
            </div>

            {watchlistAssets.length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-[#E5E0D8] p-3 text-xs text-[#525866]">
                Tap Watch on any coin or tokenized stock to track it here.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-[#F2EFE9] rounded-lg border border-[#E5E0D8]">
                {watchlistAssets.map((item) => {
                  const pos = item.priceChange24hPct >= 0;
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        onSelectAsset(item);
                        onTabChange('health');
                      }}
                      className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 hover:bg-[#FAF9F5]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-xs font-bold text-[#0F172A]">
                            {item.symbol.toUpperCase()}
                          </span>
                          <span className="truncate text-xs text-[#525866]">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#525866]">
                          {item.health.tierLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="text-right">
                          <div className="font-mono-num text-xs font-bold text-[#0F172A]">
                            {formatUsd(item.priceUsd)}
                          </div>
                          <div
                            className={`font-mono-num text-[11px] font-semibold ${
                              pos ? 'text-[#00A86B]' : 'text-[#D92D20]'
                            }`}
                          >
                            {formatSignedPct(item.priceChange24hPct)}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.symbol} from watchlist`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveWatch(item.id);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-[#525866] hover:bg-[#F2EFE9] hover:text-[#D92D20]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmitRule}
            className="rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] p-3"
          >
            <h4 className="text-xs font-bold text-[#0F172A]">
              Add a Plain-English Pulse Trigger
            </h4>
            <div className="mt-2 space-y-2">
              <select
                value={targetRuleAsset?.id ?? ''}
                onChange={(e) => setRuleAssetId(e.target.value)}
                aria-label="Select asset for trigger"
                className="h-9 w-full rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#0F172A]"
              >
                {(watchlistAssets.length > 0
                  ? watchlistAssets
                  : selectedAsset
                    ? [selectedAsset]
                    : []
                ).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.symbol.toUpperCase()} — {a.name}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value as PulseRuleType)}
                  aria-label="Trigger condition"
                  className="h-9 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-2 text-xs font-medium text-[#0F172A]"
                >
                  <option value="daily_jump_pct">24h jump %</option>
                  <option value="daily_drop_pct">24h drop %</option>
                  <option value="price_above">Price above $</option>
                  <option value="price_below">Price below $</option>
                  <option value="volume_above_usd">Volume above $</option>
                </select>
                <input
                  type="number"
                  step="any"
                  min="0.000001"
                  value={ruleThreshold}
                  onChange={(e) => setRuleThreshold(e.target.value)}
                  aria-label="Threshold number"
                  className="font-mono-num h-9 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#0F172A]"
                />
              </div>

              <button
                type="submit"
                disabled={!targetRuleAsset}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Save Pulse Trigger</span>
              </button>
            </div>

            {rules.length > 0 && (
              <ul className="mt-2.5 space-y-1 border-t border-[#E5E0D8] pt-2">
                {rules.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2 text-xs text-[#525866]"
                  >
                    <span className="truncate">
                      <strong className="text-[#0F172A]">{r.symbol.toUpperCase()}</strong>:{' '}
                      {describeRulePlainEnglish(r.type, r.threshold)}
                    </span>
                    <button
                      type="button"
                      aria-label="Delete rule"
                      onClick={() => onDeleteRule(r.id)}
                      className="shrink-0 p-1 text-[#525866] hover:text-[#D92D20]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <div className="rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Wallet className="h-3.5 w-3.5 text-[#00A86B]" />
                <span>Solana Wallet Quick Digest</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleInspectWallet('86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY')
                }
                className="text-[11px] font-semibold text-[#00A86B] hover:underline"
              >
                Try sample
              </button>
            </div>
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={walletInput}
                onChange={(e) => setWalletInput(e.target.value)}
                placeholder="Paste public Solana address"
                className="font-mono-num h-9 min-w-0 flex-1 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A] placeholder:font-sans placeholder:text-[#525866]"
              />
              <button
                type="button"
                disabled={walletState.loading}
                onClick={() => handleInspectWallet()}
                className="h-9 shrink-0 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
              >
                {walletState.loading ? '...' : 'Check'}
              </button>
            </div>
            {walletState.error && (
              <p className="mt-2 text-xs text-[#D92D20]">{walletState.error}</p>
            )}
            {walletState.sol !== null && (
              <div className="mt-2 rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[#525866]">
                    {shortenAddress(walletState.address)}
                  </span>
                  <span className="font-mono-num font-bold text-[#0F172A]">
                    {walletState.sol.toFixed(3)} SOL
                  </span>
                </div>
                {solPriceUsd && (
                  <p className="mt-1 text-[#525866]">
                    Live value:{' '}
                    <strong className="font-mono-num text-[#0F172A]">
                      {formatUsd(walletState.sol * solPriceUsd)}
                    </strong>{' '}
                    at slot{' '}
                    <span className="font-mono-num">
                      {walletState.slot?.toLocaleString()}
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : selectedAsset ? (
        <div className="mt-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <ScoreRing score={selectedAsset.health.score} tier={selectedAsset.health.tier} />
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-[#0F172A]">
                  {selectedAsset.name}
                </h3>
                <p className="font-mono-num text-xs text-[#525866]">
                  {selectedAsset.symbol.toUpperCase()} · {formatUsd(selectedAsset.priceUsd)} (
                  {formatSignedPct(selectedAsset.priceChange24hPct)})
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <HealthBadge
              tier={selectedAsset.health.tier}
              label={selectedAsset.health.tierLabel}
              score={selectedAsset.health.score}
            />
            <button
              type="button"
              onClick={() => onToggleWatch(selectedAsset)}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                isSelectedWatched
                  ? 'border-[#00A86B] bg-[#DCFCE7]/60 text-[#047857]'
                  : 'border-[#E5E0D8] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F2EFE9]'
              }`}
            >
              {isSelectedWatched ? (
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
            <button
              type="button"
              onClick={() => onOpenShareAsset(selectedAsset)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
            >
              <Share2 className="h-3.5 w-3.5 text-[#00A86B]" />
              <span>Share Asset Card</span>
            </button>
          </div>

          <div className="rounded-lg bg-[#FAF9F5] p-2.5 text-xs leading-relaxed text-[#0F172A]">
            <p>{selectedAsset.health.consumerSummary}</p>
            <p className="mt-1 text-[11px] text-[#525866]">
              {selectedAsset.health.scopeNote}
            </p>
          </div>

          {selectedAsset.poolAddress && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E0D8] px-3 py-2 text-[11px] text-[#525866]">
              <span>
                Pool:{' '}
                <strong className="text-[#0F172A]">
                  {selectedAsset.dexName ?? 'Solana DEX'}
                </strong>{' '}
                {observedClock ? `· Observed ${observedClock}` : ''}
              </span>
              <a
                href={`https://www.geckoterminal.com/solana/pools/${selectedAsset.poolAddress}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono-num inline-flex items-center gap-1 font-semibold text-[#047857] hover:underline"
              >
                <span>{shortenAddress(selectedAsset.poolAddress)}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {selectedAsset.health.buySharePct !== null && (
            <div className="rounded-lg border border-[#E5E0D8] p-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A]">
                <span>Buyers vs. Sellers (24h)</span>
                <span className="font-mono-num text-[#525866]">
                  {selectedAsset.health.buySharePct}% / {100 - selectedAsset.health.buySharePct}%
                </span>
              </div>
              <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-[#FEE4E2]">
                <div
                  className="bg-[#00A86B] transition-all"
                  style={{ width: `${selectedAsset.health.buySharePct}%` }}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            {selectedAsset.health.checks.map((check) => {
              const Icon =
                check.status === 'pass'
                  ? CheckCircle2
                  : check.status === 'caution'
                    ? AlertTriangle
                    : check.status === 'warn'
                      ? ShieldAlert
                      : Info;
              const iconColor =
                check.status === 'pass'
                  ? 'text-[#00A86B]'
                  : check.status === 'caution'
                    ? 'text-[#D97706]'
                    : check.status === 'warn'
                      ? 'text-[#D92D20]'
                      : 'text-[#525866]';

              const sourceBadge =
                check.sourceKind === 'rpc'
                  ? 'RPC'
                  : check.sourceKind === 'pool'
                    ? 'DEX Pool'
                    : 'Market';

              return (
                <div
                  key={check.id}
                  className="rounded-lg border border-[#E5E0D8] p-2.5"
                >
                  <div className="flex items-start gap-2">
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#0F172A]">
                          {check.label}:{' '}
                          <span className="font-semibold">{check.summary}</span>
                        </div>
                        <span className="shrink-0 rounded bg-[#F2EFE9] px-1.5 py-0.5 text-[10px] font-semibold text-[#525866]">
                          {sourceBadge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-[#525866]">
                        {check.detail}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-3">
            {selectedAsset.solanaMint || selectedAsset.coingeckoId ? (
              <>
                <button
                  type="button"
                  disabled={isCheckingOnChain}
                  onClick={() => onRunDeepCheck(selectedAsset)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#00A86B] px-3 text-xs font-semibold text-white hover:bg-[#008F5B] disabled:opacity-60"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {isCheckingOnChain
                      ? 'Verifying RPC...'
                      : selectedAsset.mintSafety?.verifiedOnChain
                        ? 'Re-verify on Solana'
                        : 'Verify on Solana RPC'}
                  </span>
                </button>
                {selectedAsset.solanaMint && (
                  <a
                    href={`https://explorer.solana.com/address/${selectedAsset.solanaMint}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#525866] hover:text-[#0F172A]"
                  >
                    <span>Solana Explorer</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </>
            ) : (
              <span className="text-xs text-[#525866]">
                24h vol {formatCompactUsd(selectedAsset.volume24hUsd)} · {selectedAsset.sourceLabel}
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-xs text-[#525866]">
          Select any asset card to inspect its plain-English safety breakdown.
        </p>
      )}
    </aside>
  );
}
