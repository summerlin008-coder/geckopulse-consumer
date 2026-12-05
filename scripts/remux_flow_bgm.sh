#!/usr/bin/env bash
set -euo pipefail

# One-click remux script to replace GeckoPulse's ambient BGM and demo video
# background track with an exported Google Flow Music track (.mp3 or .wav).
#
# Usage:
#   ./scripts/remux_flow_bgm.sh <flow_bgm.mp3|wav> [demo_mp4_path] [voiceover_wav_path]

if [ $# -lt 1 ]; then
  echo "Usage: $0 <flow_bgm.mp3|wav> [demo_mp4_path] [voiceover_wav_path]"
  exit 1
fi

FLOW_BGM="$1"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEMO_MP4="${2:-${REPO_ROOT}/../geckopulse_demo.mp4}"
VOICEOVER_WAV="${3:-}"

if [ ! -f "$FLOW_BGM" ]; then
  echo "ERROR: Flow BGM file not found: $FLOW_BGM"
  exit 1
fi

FFMPEG_BIN="${FFMPEG_BIN:-$(command -v ffmpeg || true)}"
if [ -z "$FFMPEG_BIN" ]; then
  FFMPEG_BIN="$(node -e "try{console.log(require('ffmpeg-static'))}catch{}" 2>/dev/null || true)"
fi
if [ -z "$FFMPEG_BIN" ]; then
  CANDIDATE="$(find "$HOME/.gemini/antigravity/brain" -name ffmpeg -type f 2>/dev/null | head -n 1 || true)"
  if [ -n "$CANDIDATE" ] && [ -x "$CANDIDATE" ]; then
    FFMPEG_BIN="$CANDIDATE"
  fi
fi

if [ -z "$FFMPEG_BIN" ]; then
  echo "ERROR: ffmpeg binary not found in PATH or FFMPEG_BIN."
  exit 1
fi

echo "1/2 Updating web app ambient audio loop -> public/assets/geckopulse-bgm.mp3..."
"$FFMPEG_BIN" -y -i "$FLOW_BGM" \
  -vn \
  -af "loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=in:st=0:d=1.0" \
  -c:a libmp3lame -b:a 128k -ar 48000 -ac 2 \
  "$REPO_ROOT/public/assets/geckopulse-bgm.mp3"

if [ ! -f "$DEMO_MP4" ]; then
  echo "2/2 Demo MP4 not found at $DEMO_MP4 (skipping video remux)."
  exit 0
fi

TMP_OUT="${DEMO_MP4%.mp4}.remux.mp4"
DUR_SECS="$({ "$FFMPEG_BIN" -i "$DEMO_MP4" 2>&1 || true; } | sed -n 's/.*Duration: \([0-9]*\):\([0-9]*\):\([0-9.]*\).*/\1 \2 \3/p' | head -n 1 | awk '{printf "%.2f", ($1*3600)+($2*60)+$3}')"
FADE_START="$(awk -v d="$DUR_SECS" 'BEGIN{s=d-3.2; if(s<0)s=0; printf "%.2f", s}')"
echo "2/2 Remuxing demo soundtrack -> $DEMO_MP4 (duration ~${DUR_SECS}s)..."

if [ -n "$VOICEOVER_WAV" ] && [ -f "$VOICEOVER_WAV" ]; then
  # Clean sidechain ducking using explicit voiceover stem
  "$FFMPEG_BIN" -y -i "$DEMO_MP4" -i "$VOICEOVER_WAV" -stream_loop -1 -i "$FLOW_BGM" \
    -filter_complex "[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.0,asplit=2[vo_sc][vo_mix];[2:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${DUR_SECS},afade=t=in:st=0:d=1.2,afade=t=out:st=${FADE_START}:d=3.0,volume=0.14[bgm];[bgm][vo_sc]sidechaincompress=threshold=0.025:ratio=3.5:attack=40:release=350[ducked];[vo_mix][ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]" \
    -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
    "$TMP_OUT"
else
  # Gentle background bed blend with existing demo audio (preserves narration)
  "$FFMPEG_BIN" -y -i "$DEMO_MP4" -stream_loop -1 -i "$FLOW_BGM" \
    -filter_complex "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.9,asplit=2[vo_sc][vo_mix];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${DUR_SECS},afade=t=in:st=0:d=1.2,afade=t=out:st=${FADE_START}:d=3.0,volume=0.14[bgm];[bgm][vo_sc]sidechaincompress=threshold=0.025:ratio=3.5:attack=40:release=350[ducked];[vo_mix][ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]" \
    -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
    "$TMP_OUT"
fi

mv "$TMP_OUT" "$DEMO_MP4"
echo "Done! Updated web BGM and remuxed $DEMO_MP4 cleanly."
