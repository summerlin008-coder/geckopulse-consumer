# GeckoPulse

**Plain-English Solana Daily Pulse, Tokenized Stock Tracker & Pre-Swap Safety Companion**  
Built for **Superteam Earn × CoinGecko API — Long Tail: Consumer Apps (Track 3)**.

GeckoPulse turns complex on-chain Solana DEX data, Token-2022 tokenized equities (`xStocks`), and SPL mint permissions into a calm, Morning Brew × Robinhood style daily consumer briefing—zero trading-terminal jargon, zero hidden mock fallbacks, and instant shareable cards.

---

## Key Consumer Features

1. **Plain-English Daily Pulse Cards**: Translates live CoinGecko market volume, 1h/24h/7d momentum, and GeckoTerminal pool activity into scannable 2-sentence consumer stories ("Why it's moving" + "What to check").
2. **24/7 Tokenized Stocks & RWA Tracker**: Brings real-world assets and BackedFi `xStocks` (`NVDAx`, `COINx`, `CRCLx`, `TSLAx`, `ANTx`) right beside native Solana assets with Token-2022 awareness.
3. **Traffic-Light Consumer Health Check (`Pre-Check Token`)**: Paste any Solana mint address (or click any asset card) to get an instant **Steady & Liquid (Green)** / **Watch Closely (Amber)** / **Thin or High Risk (Red)** breakdown across pool cash cushion, pool age, buyer vs. seller balance, holder concentration, and live Solana Mint/Freeze Authorities.
4. **1-Tap Watchlist, Pulse Triggers & Wallet Quick Digest**: Save tokens locally, configure plain-English alerts (`+8% 24h jump`, `-5% drop`, or price targets), and check any public Solana wallet balance in live USD.
5. **1-Click Shareable Morning Card**: Renders a crisp `1080×1350` PNG briefing card in-browser (`Canvas`) or copies a formatted plain-English text brief with mandatory **CoinGecko API** attribution.

---

## Screenshots

| Daily Pulse & Watchlist | Tokenized Stocks & RWA |
| --- | --- |
| ![Daily Pulse](./docs/screenshots/desktop-daily-pulse.png) | ![Tokenized Stocks](./docs/screenshots/tokenized-stocks-rwa.png) |

| Pre-Check Any Solana Mint | Mobile Responsive (`390×844`) |
| --- | --- |
| ![Pre-Check Token](./docs/screenshots/precheck-solana-mint.png) | ![Mobile Pulse](./docs/screenshots/mobile-responsive.png) |

---

## How CoinGecko API Is Used

- **Solana Ecosystem Markets** (`/api/v3/coins/markets?category=solana-ecosystem&sparkline=true&price_change_percentage=1h,24h,7d`): Powers live pricing, 7-day sparklines, turnover context, and USD wallet valuation.
- **Tokenized Stocks & Equities** (`/api/v3/coins/markets?category=xstocks-ecosystem`): Surfaces 24/7 on-chain tracked equities (`NVDAx`, `COINx`, `TSLAx`, `CRCLx`, `ANTx`) alongside native Solana assets.
- **Coin Platform Resolution** (`/api/v3/coins/{id}`): Resolves canonical `platforms.solana` mint addresses on demand when running a deep safety check on any listed token.
- **GeckoTerminal On-Chain DEX API** (`/api/v2/networks/solana/trending_pools`, `/tokens/{mint}/info`, `/tokens/{mint}?include=top_pools`): Supplies pool cash depth (`reserve_in_usd`), exact `pool_created_at` age, 24h buyer vs. seller transaction counts, honeypot flags, and top-10 holder spread.
- **Mandatory Attribution & Honest Error Handling**: Every screen and exported Share Card explicitly credits **Data powered by CoinGecko API** linking to [coingecko.com/en/api](https://www.coingecko.com/en/api). If rate-limited (`HTTP 429`), the UI surfaces the exact reason with a Retry action and never silently fakes live data.

---

## How Solana Is Used

- **Live Solana Mainnet RPC (`getSlot`, `getAccountInfo` `jsonParsed`, `getBalance`)**:
  - Reads live SPL Token (`Tokenkeg...`) and **Token-2022 (`TokenzQd...`)** mint accounts directly from Solana Mainnet (`https://solana-rpc.publicnode.com` or user-configured RPC).
  - Verifies real `mintAuthority`, `freezeAuthority`, and Token-2022 issuer extensions (`scaledUiAmountConfig`, `pausableConfig`, `permanentDelegate`) so regulated tokenized equities are accurately distinguished from unverified tokens with open mint authority.
  - Supports read-only **Solana Wallet Quick Digest** via live `getBalance` valued with CoinGecko SOL/USD spot prices and direct links to `explorer.solana.com`.

---

## Setup & Verification

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Copy environment template for custom RPC or Demo/Pro proxy endpoints
cp .env.example .env

# 3. Run unit tests (domain engines, health scoring, plain-English rules)
npm run test

# 4. Run truthfulness & secret-leak guard
npm run verify:truth

# 5. Start development server or build static production bundle
npm run dev
npm run build
npm run preview
```

> **Security Note:** Never commit `.env` files or API keys. Keyless public endpoints work out of the box, and users can optionally supply a session-only CoinGecko Demo/Analyst key via the in-app **Settings** modal.

---

## Attribution

Data powered by [CoinGecko API](https://www.coingecko.com/en/api) & [GeckoTerminal](https://www.geckoterminal.com/solana/pools). On-chain mint and balance verification via Solana Mainnet RPC.
