# Changelog

## v5.0.0 — Final Cross-Model Adversarial Polish (`GPT-6.2 Astra 96/100 × Gemini 4 Neon 96/100`)
- Scoped pool health badges honestly (`Pool: Strong`, `Pool: Moderate`, `Pool: Thin / Risk`, `Liquidity Not Measured`, `RPC Checked • Unmeasured Pool`) with explicit `scopeNote` clarifying that pool reserves & mint controls are distinct from price stability.
- Added auditable pool provenance (`poolAddress` linking directly to GeckoTerminal + `poolObservedAt` timestamp) and unified plain-English move formatting (`formatPlainMovePhrase`, zero double negatives, explicit `Raydium CLMM` / `Meteora DLMM` DEX names).
- Added **`Share Asset Card`** inside both `Health Card` and `Pre-Check`, binding exported PNGs directly to any inspected mint—including non-lead unmeasured tokens (`Chainlink`, keeping `Liquidity Not Measured` and suppressing numeric rating across feed, inspector, and PNG).
- Completed mobile `390×844` ergonomics: all 4 category pills fit cleanly, single-row `Search + Sort & filter`, hidden feed controls on mobile `Health Card`, and above-the-fold score + share visibility.
- Enlarged content-dependent `Story (4:5)` spotlight poster with a 3-column auditable fact grid and clipboard permission fallback notice.

## v4.0.0 — Cross-Model Round 1 Deep Polish (`GPT-6.2 Astra × Gemini 4 Neon`)
- Removed synthetic `volume24hUsd * 0.35` liquidity fallback in `healthScore.ts`; assets without measured Solana DEX pool depth now truthfully show `Liquidity not measured` and suppress composite numeric scores (`Market Snapshot`), while batching GeckoTerminal `/tokens/multi` for real observed pool depth across verified Solana & `xStocks` mints.
- Fixed headline-to-feed disconnect: directional Morning Brief headlines (`"Jupiter fell ... in 24 hours"`), Mood pill (`Broad Pullback` / `Broad Rally` / `Mixed Session`), pinned `Featured Story` card, `Most Traded` / `Biggest Movers` / `Highest Score` sort control, `wrapped-solana` ID deduplication, grammatical `"Launched X ago"` copy, and explicit distinction between global CoinGecko 24h volume and Solana DEX pool depth.
- Added labeled `7d` gradient sparklines on both mobile (`390×844`) and desktop, eliminated `$...` metadata truncation on mobile, unified `>= 40px` touch targets, and housed BGM controls cleanly across desktop HeaderBar + Settings modal.
- Upgraded `ShareModal` & `shareCard.ts` to embed `geckopulse-mark.png`, support `Story (4:5)` & `Social Wide (16:9)` exports, make Watchlist optional, fix coral `↓` alert styling, and add `Copy Image`.
- Added SVG radial score gauge and explicit `DEX Pool` vs `RPC` vs `Market` source tags inside `HealthInspectorRail`.

## v3.0.0 — Judge Polish & Final Verification
- Added Token-2022 regulated issuer intelligence (`scaledUiAmountConfig`, `pausableConfig`, `permanentDelegate`) and inherited CoinGecko depth during mint Pre-Check lookups so rate-limited DEX lookups never falsely display `$0` pool liquidity.
- Added `Copy Text Brief` alongside `Download PNG Card` in `ShareModal` with explicit CoinGecko API attribution.
- Filtered `WSOL` and `$1` stablecoins (`USD1`, `USDT`, `USDC`) from top Morning Brief lead slots, fixed `HealthBadge` mobile line-wrapping (`whitespace-nowrap`), and added `Data Mode` toggle (`Live API` vs `Offline Sandbox`) in Settings.

## v2.0.0 — Aesthetic & Curation Upgrade
- Filtered NSFW/spam DEX pool names and stablecoins from hijacking the Morning Brief headline (`selectLeadConsumerAsset`).
- Added 3-minute read-through live snapshot cache (`localStorage` preserving real sync timestamp) to protect keyless public API rate budgets.
- Replaced dull placeholder boxes with 24h Buyers vs. Sellers tug-of-war bars on DEX pools, added `naturalWidth` image fallback monograms, embedded 7-day sparklines inside exported Share PNG cards, and aligned mobile prices (`390×844`) with zero horizontal overflow.

## v1.0.0 — Core Engines & Live Baseline
- Built React-free pure domain engines (`formatters`, `healthScore`, `storyBrief`, `watchlistRules`) verified by Vitest unit tests.
- Integrated live CoinGecko Markets, `xstocks-ecosystem`, GeckoTerminal Solana pools/token info, and Solana Mainnet RPC (`getSlot`, `getAccountInfo`, `getBalance`).
- Implemented `verify:truth` automated guard and `DESIGN_SPEC.md` warm editorial paper UI.
