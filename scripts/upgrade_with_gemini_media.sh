#!/usr/bin/env bash
set -euo pipefail

# One-click upgrade script to swap fallback narration/audio/intro clips
# with Google Gemini Media models once GEMINI_API_KEY is configured.
# Requirements:
#   - /Users/summerlin/.local/bin/gemini-api (logged in via GEMINI_API_KEY or gemini-api configure)
#   - ffmpeg binary (via system PATH or FFMPEG_BIN env var)

GEMINI_CLI="${GEMINI_CLI:-/Users/summerlin/.local/bin/gemini-api}"
OUT_DIR="${1:-./media-upgrade}"
mkdir -p "$OUT_DIR"

if ! "$GEMINI_CLI" whoami | grep -qv "not set"; then
  echo "ERROR: GEMINI_API_KEY is not configured in gemini-api CLI."
  echo "Run: export GEMINI_API_KEY=\"your_key\"  (or: $GEMINI_CLI configure --api-key \"your_key\")"
  exit 1
fi

echo "1/4 Generating original upbeat fintech background music with Lyria 3.5..."
"$GEMINI_CLI" music "Clean modern upbeat minimalist marimba and warm synth pulse background music for a consumer fintech demo video, optimistic morning coffee vibe, no vocals, 110 BPM" \
  -m lyria-3.5 --out "$OUT_DIR/bg_music"

echo "2/4 Generating crisp studio English voiceover with Gemini 3.8 Flash TTS..."
"$GEMINI_CLI" tts "Every morning, crypto headlines throw jargon and unverified token tickers at everyday users. GeckoPulse turns live CoinGecko markets, twenty-four-seven tokenized stocks, and real-time Solana mint safety checks into a clear Morning Brew style briefing. Check liquidity, buyer balance, and Token-2022 permissions in plain English, set one-tap watchlist alerts, and export a shareable briefing card in seconds." \
  -m gemini-3.8-flash-tts --voice Kore --out "$OUT_DIR/voiceover"

echo "3/4 Generating 16:9 Gemini Omni 1.2 Flash opening brand sting..."
"$GEMINI_CLI" video "Minimalist editorial fintech animation on warm ivory paper background #FAF9F5, a crisp emerald green geometric gecko symbol tracing an upward heartbeat chart line alongside clean floating stock and token cards, warm morning sunlight, 2D vector motion graphics" \
  -m gemini-omni-1.2-flash --aspect-ratio 16:9 --resolution 1080p --out "$OUT_DIR/intro_sting"

echo "4/4 Generating upgraded 16:9 Nano Banana 2.1 cover artwork..."
"$GEMINI_CLI" image "Editorial fintech YouTube thumbnail background in Morning Brew meets Robinhood style, warm paper #FAF9F5 and crisp emerald green #00A86B geometric accent lines, subtle clean pulse wave, zero text" \
  -m gemini-nano-banana-2.1 --aspect-ratio 16:9 --image-size 2K --out "$OUT_DIR/cover_bg"

echo "Done! Upgraded Gemini media assets saved in $OUT_DIR."
