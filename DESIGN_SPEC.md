# GeckoPulse Design Specification (V1–V3)

**Product:** GeckoPulse — Plain-English Solana & Tokenized Asset Daily Pulse  
**Track:** Superteam Earn × CoinGecko API Long Tail Hackathon — Track 3: Consumer Apps  
**Visual Benchmarks:** Morning Brew (editorial hierarchy, concise 2-sentence daily news briefs) × Robinhood Crypto (high-clarity light canvas, emerald/coral directional numerals, zero clutter) × Mobbin Consumer Fintech Showcases (calm pill navigation, 1px hairline separation, sticky action rail).

---

## 1. Color Tokens

| Token | Hex | Role | Contrast Notes |
| --- | --- | --- | --- |
| `--bg-canvas` | `#FAF9F5` | Primary editorial paper canvas | Warm off-white, zero glare |
| `--bg-surface` | `#FFFFFF` | Elevated cards, drawers, sticky rail | Crisp contrast over `#FAF9F5` |
| `--bg-well` | `#F2EFE9` | Search inputs, inactive pills, micro-badges | Warm stone well |
| `--border-hairline` | `#E5E0D8` | 1px card/row hairlines and rail dividers | Replaces heavy drop shadows |
| `--text-ink` | `#0F172A` | Primary headings, numbers, body headlines | >15:1 contrast on `#FFFFFF` |
| `--text-muted` | `#525866` | Plain-English subcopy, timestamps, captions | >5.8:1 contrast on `#FFFFFF` |
| `--accent-emerald` | `#00A86B` | Positive gains, "Steady & Liquid" badge, primary CTAs | High-legibility fintech emerald |
| `--accent-amber` | `#D97706` | "Watch Closely" health light & caution notes | Paired with `#FEF3C7` soft tint |
| `--accent-coral` | `#D92D20` | Negative price moves & "Thin or High Risk" light | Paired with `#FEE4E2` soft tint |

---

## 2. Typography

- **UI Display & Editorial Sans:** `'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif`
- **Tabular Numerals & Mint Identifiers:** `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace`
- **Mandatory Rule:** Every price, percentage change, liquidity figure, volume, holder share, and timestamp uses `font-variant-numeric: tabular-nums`.
- **Line Lengths & Copy:** Plain-English stories max 72ch width. Zero trading-terminal jargon (`orderbook`, `slippage`, `TVL skew`, `alpha`, `degen`).

---

## 3. Layout & Wireframe

### Desktop (`1280×800` / `1440×900`)
```
+-----------------------------------------------------------------------------+
| [32x32] GeckoPulse  Plain-English Solana Pulse  | [LIVE CG + SOL] [Share]   |  <= 56px
+-----------------------------------------------------------------------------+
| [Today's Pulse] [Tokenized Stocks & RWA] [Fresh Pools] [Pre-Check Token]    |
+---------------------------------------------------+-------------------------+
| LEFT MAIN STREAM (minmax(0, 1fr))                 | STICKY RAIL (356px)     |
| +-----------------------------------------------+ | +---------------------+ |
| | Morning Lead Briefing Card + Hero Spot Art    | | | [Watchlist][Health] | |
| +-----------------------------------------------+ | | Triggered Alerts    | |
| | Token Row 1: NVDAx   $131.05 (-9.0%) [Green]  | | | Saved Assets (1-tap)| |
| |   "Why it's moving..." + Watch + Check        | | | + Add Pulse Rule    | |
| +-----------------------------------------------+ | |                     | |
| | Token Row 2: JUP     $0.54 (+4.2%) [Green]    | | | Active Health Card  | |
| +-----------------------------------------------+ | | - Liquidity Cushion | |
|                                                   | | - Pool Age          | |
|                                                   | | - Buy/Sell Mood     | |
|                                                   | | - Solana Mint Check | |
+---------------------------------------------------+-------------------------+
| Footer: Data powered by CoinGecko API • GeckoTerminal • Solana Mainnet RPC  |
+-----------------------------------------------------------------------------+
```

### Mobile (`390×844`)
- Single stacked column (`grid-template-columns: 1fr`), horizontal scrollable pill filter strip (`overflow-x: auto` clipped safely inside viewport), sticky bottom quick-switcher bar for `Pulse` / `Health` / `Watchlist` (`0px` horizontal overflow: `scrollWidth <= innerWidth`).

---

## 4. Primary Focal Point & Anti-Slop Rules

1. **Primary Focal Point:** The **Morning Lead & Plain-English Pulse Feed** paired side-by-side with the **Traffic-Light Health Card**. Each item answers two consumer questions immediately: *"Why is this moving today?"* and *"Is it safe & liquid enough to look at?"*
2. **Anti-AI-Slop Guardrails:**
   - No uniform shadowed SaaS card grids; use crisp 1px `#E5E0D8` hairlines and subtle `#FFFFFF` surfaces.
   - No decorative purple/cyan gradients anywhere.
   - No ALL-CAPS eyebrow labels above every heading.
   - No `→` suffixes inside buttons or links.
   - No literal backticks rendered in visible UI strings.
   - Explicit data provenance badge at top (`LIVE PUBLIC API` / `LIVE COINGECKO + SOLANA RPC` with exact sync time, or honest error banner with Retry CTA — never silent fake fallback).
