import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Bookmark,
  Filter,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { HeaderBar } from './components/HeaderBar';
import { HealthInspectorRail } from './components/HealthInspectorRail';
import { PreCheckTab } from './components/PreCheckTab';
import { PulseCard } from './components/PulseCard';
import { SettingsModal } from './components/SettingsModal';
import { ShareModal } from './components/ShareModal';
import { formatSignedPct } from './engine/formatters';
import { buildDailyLeadBrief } from './engine/storyBrief';
import type {
  DataProvenanceState,
  HealthTier,
  PulseAsset,
  PulseRule,
} from './engine/types';
import {
  evaluatePulseRules,
  safeParseRules,
  safeParseSavedIds,
} from './engine/watchlistRules';
import {
  ApiRateLimitError,
  fetchAllLivePulseFeeds,
  runLiveSolanaTokenCheck,
  type ApiSettings,
} from './services/coingecko';
import { buildDeterministicSandboxAssets } from './services/sandboxData';
import { DEFAULT_SOLANA_RPC_URL, fetchSolanaSlot } from './services/solanaRpc';

type FeedTab = 'pulse' | 'stocks' | 'pools' | 'precheck';
type FeedSort = 'volume' | 'movers' | 'health';

const WATCHLIST_KEY = 'geckopulse.watchlist.v1';
const RULES_KEY = 'geckopulse.rules.v1';

const DEFAULT_WATCHLIST = ['solana', 'nvidia-xstock', 'coinbase-xstock'];
const DEFAULT_RULES: PulseRule[] = [
  {
    id: 'default-nvdax-drop',
    assetId: 'nvidia-xstock',
    symbol: 'NVDAx',
    type: 'daily_drop_pct',
    threshold: 5,
    enabled: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
  {
    id: 'default-sol-jump',
    assetId: 'solana',
    symbol: 'SOL',
    type: 'daily_jump_pct',
    threshold: 5,
    enabled: true,
    createdAt: '2026-12-05T00:00:00Z',
  },
];

export function App() {
  const [assets, setAssets] = useState<PulseAsset[]>([]);
  const [poolsWarning, setPoolsWarning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FeedTab>('pulse');
  const [healthFilter, setHealthFilter] = useState<'all' | HealthTier>('all');
  const [sortBy, setSortBy] = useState<FeedSort>('volume');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [railTab, setRailTab] = useState<'watchlist' | 'health'>('watchlist');
  const [mobileView, setMobileView] = useState<'feed' | 'rail'>('feed');

  const [watchedIds, setWatchedIds] = useState<string[]>(() =>
    safeParseSavedIds(localStorage.getItem(WATCHLIST_KEY), DEFAULT_WATCHLIST)
  );
  const [rules, setRules] = useState<PulseRule[]>(() =>
    safeParseRules(localStorage.getItem(RULES_KEY), DEFAULT_RULES)
  );

  const [settings, setSettings] = useState<ApiSettings>({
    coingeckoApiKey: '',
    coingeckoTier: 'public',
    solanaRpcUrl: DEFAULT_SOLANA_RPC_URL,
  });

  const [provenance, setProvenance] = useState<DataProvenanceState>({
    mode: 'LIVE_API',
    lastSyncedAt: null,
    solanaSlot: null,
    sourceSummary: 'Connecting to CoinGecko API and Solana Mainnet...',
    errorMessage: null,
  });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [checkingMintId, setCheckingMintId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareAssetTarget, setShareAssetTarget] = useState<PulseAsset | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isBgmPlaying, setIsBgmPlaying] = useState(false);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (bgmAudioRef.current) {
        bgmAudioRef.current.pause();
        bgmAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchedIds));
  }, [watchedIds]);

  useEffect(() => {
    localStorage.setItem(RULES_KEY, JSON.stringify(rules));
  }, [rules]);

  const loadLiveFeeds = useCallback(
    async (overrideSettings?: ApiSettings, forceFresh = false) => {
      const activeSettings = overrideSettings ?? settings;
      setIsRefreshing(true);
      try {
        const [feedResult, slotResult] = await Promise.all([
          fetchAllLivePulseFeeds(activeSettings, forceFresh),
          fetchSolanaSlot(activeSettings.solanaRpcUrl).catch(() => null),
        ]);

        const lead = buildDailyLeadBrief(feedResult.assets).leadAsset;
        setAssets(feedResult.assets);
        setPoolsWarning(feedResult.poolsWarning);
        setSelectedAssetId((prev) => prev ?? lead?.id ?? feedResult.assets[0]?.id ?? null);
        setProvenance({
          mode: 'LIVE_API',
          lastSyncedAt: feedResult.syncedAt,
          solanaSlot: slotResult,
          sourceSummary: 'Live CoinGecko Markets, xStocks, GeckoTerminal & Solana RPC',
          errorMessage: null,
        });
      } catch (err) {
        const isRateLimit = err instanceof ApiRateLimitError;
        setProvenance((prev) => ({
          mode: isRateLimit ? 'RATE_LIMITED' : 'ERROR',
          lastSyncedAt: prev.lastSyncedAt,
          solanaSlot: prev.solanaSlot,
          sourceSummary: isRateLimit
            ? 'CoinGecko public API rate limit reached'
            : 'Unable to reach live market APIs',
          errorMessage:
            err instanceof Error ? err.message : 'Live market fetch failed.',
        }));
      } finally {
        setIsRefreshing(false);
      }
    },
    [settings]
  );

  useEffect(() => {
    loadLiveFeeds();
  }, [loadLiveFeeds]);

  function handleEnableSandbox() {
    const sandboxAssets = buildDeterministicSandboxAssets();
    const lead = buildDailyLeadBrief(sandboxAssets).leadAsset;
    setAssets(sandboxAssets);
    setPoolsWarning(null);
    setSelectedAssetId(lead?.id ?? sandboxAssets[0].id);
    setProvenance({
      mode: 'OFFLINE_SANDBOX',
      lastSyncedAt: new Date().toISOString(),
      solanaSlot: null,
      sourceSummary: 'Offline deterministic sandbox enabled by user',
      errorMessage: null,
    });
  }

  const assetsById = useMemo(() => {
    const map: Record<string, PulseAsset> = {};
    for (const a of assets) {
      map[a.id] = a;
    }
    return map;
  }, [assets]);

  const leadBrief = useMemo(() => buildDailyLeadBrief(assets), [assets]);

  const selectedAsset = useMemo(
    () =>
      selectedAssetId
        ? assetsById[selectedAssetId] ?? leadBrief.leadAsset ?? assets[0] ?? null
        : leadBrief.leadAsset ?? assets[0] ?? null,
    [selectedAssetId, assetsById, leadBrief.leadAsset, assets]
  );

  const watchlistAssets = useMemo(
    () => watchedIds.map((id) => assetsById[id]).filter((x): x is PulseAsset => Boolean(x)),
    [watchedIds, assetsById]
  );

  const triggeredAlerts = useMemo(
    () => evaluatePulseRules(rules, assetsById),
    [rules, assetsById]
  );

  const solAsset = assetsById['solana'];
  const solPriceUsd = solAsset?.priceUsd ?? null;

  const tokenizedStockAssets = useMemo(
    () =>
      assets.filter(
        (a) => a.category === 'tokenized-stocks' || a.category === 'rwa-trending'
      ),
    [assets]
  );

  const stockAvgMove = useMemo(() => {
    if (tokenizedStockAssets.length === 0) return 0;
    const sum = tokenizedStockAssets.reduce((acc, a) => acc + a.priceChange24hPct, 0);
    return sum / tokenizedStockAssets.length;
  }, [tokenizedStockAssets]);

  const shouldPinLead =
    activeTab === 'pulse' &&
    searchQuery.trim() === '' &&
    healthFilter === 'all' &&
    sortBy === 'volume' &&
    Boolean(leadBrief.leadAsset);

  const filteredAssets = useMemo(() => {
    let base = assets;
    if (activeTab === 'pulse') {
      base = assets.filter(
        (a) => a.category === 'solana-movers' || a.category === 'tokenized-stocks'
      );
    } else if (activeTab === 'stocks') {
      base = tokenizedStockAssets;
    } else if (activeTab === 'pools') {
      base = assets.filter((a) => a.category === 'fresh-pools');
    }

    if (healthFilter !== 'all') {
      base = base.filter((a) => a.health.tier === healthFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.symbol.toLowerCase().includes(q) ||
          (a.solanaMint && a.solanaMint.toLowerCase().includes(q))
      );
    }

    if (shouldPinLead && leadBrief.leadAsset) {
      base = base.filter((a) => a.id !== leadBrief.leadAsset!.id);
    }

    if (sortBy === 'movers') {
      return [...base].sort(
        (a, b) => Math.abs(b.priceChange24hPct) - Math.abs(a.priceChange24hPct)
      );
    }
    if (sortBy === 'health') {
      return [...base].sort((a, b) => (b.health.score ?? -1) - (a.health.score ?? -1));
    }
    return base;
  }, [
    assets,
    tokenizedStockAssets,
    activeTab,
    healthFilter,
    searchQuery,
    shouldPinLead,
    leadBrief.leadAsset,
    sortBy,
  ]);

  function handleToggleWatch(asset: PulseAsset) {
    setWatchedIds((prev) =>
      prev.includes(asset.id)
        ? prev.filter((id) => id !== asset.id)
        : [asset.id, ...prev]
    );
  }

  async function handleRunDeepCheck(asset: PulseAsset) {
    setCheckingMintId(asset.id);
    setSelectedAssetId(asset.id);
    setRailTab('health');
    if (window.innerWidth < 1024) {
      setMobileView('rail');
    }
    try {
      const enriched = await runLiveSolanaTokenCheck(asset, settings);
      setAssets((prev) =>
        prev.map((item) => (item.id === asset.id ? enriched : item))
      );
    } catch {
      // keep existing asset metrics visible while surfacing health tab
    } finally {
      setCheckingMintId(null);
    }
  }

  function handleAddRule(newRule: Omit<PulseRule, 'id' | 'createdAt'>) {
    const created: PulseRule = {
      ...newRule,
      id: `rule_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setRules((prev) => [created, ...prev]);
  }

  function handleDeleteRule(ruleId: string) {
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
  }

  async function handlePreCheckMint(mintAddress: string): Promise<PulseAsset> {
    const existing = assets.find(
      (a) => a.solanaMint && a.solanaMint.toLowerCase() === mintAddress.trim().toLowerCase()
    );
    return runLiveSolanaTokenCheck(existing ?? mintAddress, settings);
  }

  function handleAddPreCheckToWatch(asset: PulseAsset) {
    setAssets((prev) => {
      const exists = prev.some((p) => p.id === asset.id);
      return exists
        ? prev.map((p) => (p.id === asset.id ? asset : p))
        : [asset, ...prev];
    });
    setWatchedIds((prev) => (prev.includes(asset.id) ? prev : [asset.id, ...prev]));
    setSelectedAssetId(asset.id);
    setRailTab('health');
  }

  async function handleToggleBgm() {
    if (!bgmAudioRef.current) {
      const audio = new Audio('./assets/geckopulse-bgm.mp3');
      audio.loop = true;
      audio.volume = 0.28;
      audio.addEventListener('pause', () => setIsBgmPlaying(false));
      audio.addEventListener('play', () => setIsBgmPlaying(true));
      audio.addEventListener('ended', () => setIsBgmPlaying(false));
      bgmAudioRef.current = audio;
    }

    const audio = bgmAudioRef.current;
    if (!audio.paused) {
      audio.pause();
      setIsBgmPlaying(false);
      return;
    }

    try {
      await audio.play();
      setIsBgmPlaying(true);
    } catch {
      setIsBgmPlaying(false);
    }
  }

  function handleOpenMorningBriefShare() {
    setShareAssetTarget(null);
    setShareOpen(true);
  }

  function handleOpenAssetShare(asset: PulseAsset) {
    setShareAssetTarget(asset);
    setShareOpen(true);
  }

  const moodPillClass =
    leadBrief.moodTone === 'green'
      ? 'bg-[#DCFCE7] text-[#047857]'
      : leadBrief.moodTone === 'coral'
        ? 'bg-[#FEE4E2] text-[#B42318]'
        : 'bg-[#FEF3C7] text-[#B45309]';

  const activeFilterCount =
    (sortBy !== 'volume' ? 1 : 0) + (healthFilter !== 'all' ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#0F172A]">
      <HeaderBar
        provenance={provenance}
        isRefreshing={isRefreshing}
        isBgmPlaying={isBgmPlaying}
        onRefresh={() => loadLiveFeeds(undefined, true)}
        onToggleBgm={() => {
          void handleToggleBgm();
        }}
        onOpenShare={handleOpenMorningBriefShare}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-4 pb-24 sm:px-6 sm:py-5 lg:pb-10">
        {provenance.errorMessage && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEE4E2]/70 p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D92D20]" />
              <div>
                <div className="font-bold text-[#B42318]">
                  Live data connection interrupted
                </div>
                <p className="mt-0.5 text-xs text-[#7A271A]">
                  {provenance.errorMessage}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => loadLiveFeeds(undefined, true)}
                className="h-9 rounded-lg bg-[#0F172A] px-3 text-xs font-semibold text-white hover:bg-[#1E293B]"
              >
                Retry Live Sync
              </button>
              <button
                type="button"
                onClick={handleEnableSandbox}
                className="h-9 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F2EFE9]"
              >
                Open Offline Demo Sandbox
              </button>
            </div>
          </div>
        )}

        {provenance.mode === 'OFFLINE_SANDBOX' && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/70 px-4 py-2.5 text-xs">
            <span className="font-bold text-[#B45309]">
              DETERMINISTIC SIMULATION ONLY — Showing offline sample data instead of live CoinGecko quotes.
            </span>
            <button
              type="button"
              onClick={() => loadLiveFeeds(undefined, true)}
              className="h-8 rounded-md bg-[#0F172A] px-3 font-semibold text-white"
            >
              Reconnect Live API
            </button>
          </div>
        )}

        <div className="mb-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <nav
            aria-label="Primary categories"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto sm:gap-2"
          >
            {(
              [
                ['pulse', "Today's Pulse"],
                ['stocks', 'xStocks'],
                ['pools', 'Fresh Pools'],
                ['precheck', 'Pre-Check'],
              ] as Array<[FeedTab, string]>
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  setActiveTab(tabKey);
                  setMobileView('feed');
                }}
                className={`h-10 shrink-0 rounded-full border px-2.5 text-[11px] font-semibold transition sm:h-9 sm:px-4 sm:text-sm ${
                  activeTab === tabKey
                    ? 'border-[#0F172A] bg-[#0F172A] text-white'
                    : 'border-[#E5E0D8] bg-[#FFFFFF] text-[#525866] hover:bg-[#F2EFE9] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Feed-only search, sort & filter: hidden on mobile rail view so Health Card sits high above the fold */}
          {activeTab !== 'precheck' && (
            <div
              className={`${
                mobileView === 'rail' ? 'hidden lg:flex' : 'flex'
              } flex-col gap-2 sm:flex-row sm:items-center`}
            >
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1 sm:w-48 sm:flex-none">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#525866]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search ticker"
                    className="h-10 w-full rounded-full border border-[#E5E0D8] bg-[#FFFFFF] pr-3 pl-8 text-xs text-[#0F172A] focus:border-[#00A86B] focus:outline-none sm:h-9"
                  />
                </div>

                {/* Single compact Sort & Filter trigger on mobile (<640px) */}
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen((v) => !v)}
                  aria-expanded={mobileFilterOpen}
                  className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold sm:hidden ${
                    activeFilterCount > 0 || mobileFilterOpen
                      ? 'border-[#00A86B] bg-[#DCFCE7]/50 text-[#047857]'
                      : 'border-[#E5E0D8] bg-[#FFFFFF] text-[#0F172A]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>
                    Sort &amp; filter
                    {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </span>
                </button>
              </div>

              <div
                className={`${
                  mobileFilterOpen ? 'grid grid-cols-2 gap-2' : 'hidden'
                } sm:flex sm:items-center sm:gap-2`}
              >
                <div className="relative flex items-center">
                  <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#525866]" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as FeedSort)}
                    aria-label="Sort feed"
                    className="h-10 w-full rounded-full border border-[#E5E0D8] bg-[#FFFFFF] pr-3 pl-7 text-xs font-semibold text-[#0F172A] sm:h-9 sm:w-auto"
                  >
                    <option value="volume">Most Traded</option>
                    <option value="movers">Biggest Movers</option>
                    <option value="health">Highest Score</option>
                  </select>
                </div>

                <div className="relative flex items-center">
                  <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#525866]" />
                  <select
                    value={healthFilter}
                    onChange={(e) => setHealthFilter(e.target.value as 'all' | HealthTier)}
                    aria-label="Filter by pool tier"
                    className="h-10 w-full rounded-full border border-[#E5E0D8] bg-[#FFFFFF] pr-3 pl-7 text-xs font-semibold text-[#0F172A] sm:h-9 sm:w-auto"
                  >
                    <option value="all">All tiers</option>
                    <option value="green">Pool: Strong</option>
                    <option value="amber">Pool: Moderate</option>
                    <option value="red">Pool: Thin / Risk</option>
                    <option value="unverified">Liquidity Not Measured</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="workspace-grid">
          <section
            className={`min-w-0 space-y-4 ${
              mobileView === 'rail' ? 'hidden lg:block' : 'block'
            }`}
          >
            {activeTab === 'pulse' && (
              <div className="overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#FFFFFF]">
                <div className="grid items-center gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_208px] sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#047857]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Morning Brief</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${moodPillClass}`}
                      >
                        {leadBrief.moodTone === 'coral' ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : (
                          <TrendingUp className="h-3 w-3" />
                        )}
                        <span>{leadBrief.moodLabel}</span>
                      </span>
                      {leadBrief.measuredCount > 0 && (
                        <span className="font-mono-num rounded-full bg-[#F2EFE9] px-2.5 py-0.5 text-[11px] font-semibold text-[#525866]">
                          {leadBrief.greenCount}/{leadBrief.measuredCount} pools strong
                        </span>
                      )}
                    </div>

                    <h1 className="mt-2.5 text-xl font-extrabold leading-tight tracking-tight text-[#0F172A] sm:text-2xl">
                      {leadBrief.title}
                    </h1>
                    <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-[#525866]">
                      {leadBrief.deck}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={handleOpenMorningBriefShare}
                        disabled={assets.length === 0}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#00A86B] px-4 text-xs font-semibold text-white hover:bg-[#008F5B] disabled:opacity-50"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>Export Morning Card</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('precheck')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F172A] underline decoration-[#E5E0D8] underline-offset-4 hover:text-[#00A86B]"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-[#00A86B]" />
                        <span>Pre-check any mint</span>
                      </button>
                    </div>
                  </div>

                  <div className="hidden overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] sm:block">
                    <img
                      src="./assets/geckopulse-brief-hero.jpg"
                      alt="GeckoPulse consumer daily market briefing illustration"
                      className="h-36 w-full object-cover"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'stocks' && (
              <div className="rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047857]">
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span>24/7 Tokenized Equities on Solana</span>
                    </div>
                    <h2 className="mt-1 text-lg font-extrabold text-[#0F172A]">
                      Wall Street stocks tracked on-chain alongside crypto
                    </h2>
                    <p className="mt-1 max-w-[66ch] text-xs leading-relaxed text-[#525866]">
                      BackedFi xStocks use Solana Token-2022 regulated issuer controls for custody and splits. Observed pool reserves come from GeckoTerminal; tap Check safety to inspect live RPC mint state.
                    </p>
                  </div>
                  <div className="flex items-center gap-4 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-2.5">
                    <div>
                      <div className="text-[11px] font-medium text-[#525866]">Tracked</div>
                      <div className="font-mono-num text-sm font-bold text-[#0F172A]">
                        {tokenizedStockAssets.length} assets
                      </div>
                    </div>
                    <div className="h-7 w-px bg-[#E5E0D8]" />
                    <div>
                      <div className="text-[11px] font-medium text-[#525866]">Avg 24h</div>
                      <div
                        className={`font-mono-num text-sm font-bold ${
                          stockAvgMove >= 0 ? 'text-[#00A86B]' : 'text-[#D92D20]'
                        }`}
                      >
                        {formatSignedPct(stockAvgMove)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'pools' && poolsWarning && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/60 px-4 py-3 text-xs text-[#92400E]">
                <span>{poolsWarning}</span>
                <button
                  type="button"
                  onClick={() => loadLiveFeeds(undefined, true)}
                  className="h-8 rounded-md bg-[#0F172A] px-3 font-semibold text-white"
                >
                  Retry Pools
                </button>
              </div>
            )}

            {activeTab === 'precheck' ? (
              <PreCheckTab
                onLookupMint={handlePreCheckMint}
                onAddToFeedAndWatch={handleAddPreCheckToWatch}
                onOpenShareAsset={handleOpenAssetShare}
              />
            ) : isRefreshing && assets.length === 0 ? (
              <div className="space-y-3">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-36 animate-pulse rounded-xl border border-[#E5E0D8] bg-[#FFFFFF]"
                  />
                ))}
              </div>
            ) : filteredAssets.length === 0 && !shouldPinLead ? (
              <div className="rounded-xl border border-[#E5E0D8] bg-[#FFFFFF] p-8 text-center">
                <p className="text-sm font-semibold text-[#0F172A]">
                  No assets match your current filter.
                </p>
                <p className="mt-1 text-xs text-[#525866]">
                  Clear the search query or retry live sync to view Solana feeds.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {shouldPinLead && leadBrief.leadAsset && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="text-xs font-bold tracking-wide text-[#525866]">
                        Featured Story
                      </h2>
                      <span className="text-[11px] font-medium text-[#525866]">
                        Largest verified Solana 24h move
                      </span>
                    </div>
                    <PulseCard
                      asset={leadBrief.leadAsset}
                      isSelected={selectedAsset?.id === leadBrief.leadAsset.id}
                      isWatched={watchedIds.includes(leadBrief.leadAsset.id)}
                      isCheckingOnChain={checkingMintId === leadBrief.leadAsset.id}
                      featuredLabel="Featured Mover"
                      onSelect={(item) => {
                        setSelectedAssetId(item.id);
                        setRailTab('health');
                        if (window.innerWidth < 1024) setMobileView('rail');
                      }}
                      onToggleWatch={handleToggleWatch}
                      onRunDeepCheck={handleRunDeepCheck}
                    />
                  </div>
                )}

                {activeTab === 'pulse' && filteredAssets.length > 0 && (
                  <div className="flex items-center justify-between px-1 pt-1">
                    <h2 className="text-xs font-bold tracking-wide text-[#525866]">
                      {sortBy === 'volume'
                        ? 'Most Traded'
                        : sortBy === 'movers'
                          ? 'Sorted by 24h Move'
                          : 'Sorted by Pool Score'}
                    </h2>
                    <span className="text-[11px] text-[#525866]">
                      SOL + WSOL grouped
                    </span>
                  </div>
                )}

                {filteredAssets.map((asset) => (
                  <PulseCard
                    key={asset.id}
                    asset={asset}
                    isSelected={selectedAsset?.id === asset.id}
                    isWatched={watchedIds.includes(asset.id)}
                    isCheckingOnChain={checkingMintId === asset.id}
                    onSelect={(item) => {
                      setSelectedAssetId(item.id);
                      setRailTab('health');
                      if (window.innerWidth < 1024) setMobileView('rail');
                    }}
                    onToggleWatch={handleToggleWatch}
                    onRunDeepCheck={handleRunDeepCheck}
                  />
                ))}
              </div>
            )}
          </section>

          <div className={`${mobileView === 'feed' ? 'hidden lg:block' : 'block'}`}>
            <HealthInspectorRail
              selectedAsset={selectedAsset}
              watchlistAssets={watchlistAssets}
              watchedIds={watchedIds}
              rules={rules}
              alerts={triggeredAlerts}
              solPriceUsd={solPriceUsd}
              solanaRpcUrl={settings.solanaRpcUrl}
              activeTab={railTab}
              onTabChange={setRailTab}
              onSelectAsset={(asset) => setSelectedAssetId(asset.id)}
              onToggleWatch={handleToggleWatch}
              onRemoveWatch={(id) =>
                setWatchedIds((prev) => prev.filter((item) => item !== id))
              }
              onAddRule={handleAddRule}
              onDeleteRule={handleDeleteRule}
              onRunDeepCheck={handleRunDeepCheck}
              onOpenShareAsset={handleOpenAssetShare}
              isCheckingOnChain={
                Boolean(selectedAsset) && checkingMintId === selectedAsset?.id
              }
            />
          </div>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E0D8] pt-5 text-xs text-[#525866]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="font-semibold text-[#0F172A]">Data powered by</span>
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5E0D8] bg-[#FFFFFF] px-2.5 py-0.5 font-semibold text-[#047857] hover:border-[#00A86B]"
            >
              CoinGecko API
            </a>
            <span>&amp;</span>
            <a
              href="https://www.geckoterminal.com/solana/pools"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#0F172A] hover:underline"
            >
              GeckoTerminal
            </a>
            <span className="text-[#525866]">On-chain checks via Solana Mainnet RPC</span>
          </div>
          <span>Consumer educational digest only — not investment advice.</span>
        </footer>
      </main>

      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#E5E0D8] bg-[#FFFFFF]/95 px-4 py-2 backdrop-blur-sm lg:hidden">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setMobileView('feed')}
            className={`h-11 rounded-lg text-xs font-semibold ${
              mobileView === 'feed'
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#F2EFE9] text-[#0F172A]'
            }`}
          >
            Daily Pulse
          </button>
          <button
            type="button"
            onClick={() => {
              setRailTab('watchlist');
              setMobileView('rail');
            }}
            className={`inline-flex h-11 items-center justify-center gap-1 rounded-lg text-xs font-semibold ${
              mobileView === 'rail' && railTab === 'watchlist'
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#F2EFE9] text-[#0F172A]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>Watch ({watchlistAssets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRailTab('health');
              setMobileView('rail');
            }}
            className={`inline-flex h-11 items-center justify-center gap-1 rounded-lg text-xs font-semibold ${
              mobileView === 'rail' && railTab === 'health'
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#F2EFE9] text-[#0F172A]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Health Card</span>
          </button>
        </div>
      </div>

      <ShareModal
        open={shareOpen}
        onClose={() => {
          setShareOpen(false);
          setShareAssetTarget(null);
        }}
        leadAsset={
          shareAssetTarget ?? leadBrief.leadAsset ?? selectedAsset ?? assets[0] ?? null
        }
        watchlistAssets={watchlistAssets.length > 0 ? watchlistAssets : assets.slice(0, 3)}
        alerts={triggeredAlerts}
        isSandbox={provenance.mode === 'OFFLINE_SANDBOX'}
        mode={shareAssetTarget ? 'asset' : 'brief'}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        isSandbox={provenance.mode === 'OFFLINE_SANDBOX'}
        isBgmPlaying={isBgmPlaying}
        onSave={(next) => {
          setSettings(next);
          loadLiveFeeds(next, true);
        }}
        onToggleSandbox={(enable) => {
          if (enable) handleEnableSandbox();
          else loadLiveFeeds(undefined, true);
        }}
        onToggleBgm={() => {
          void handleToggleBgm();
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default App;
