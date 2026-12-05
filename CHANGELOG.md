# Changelog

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
