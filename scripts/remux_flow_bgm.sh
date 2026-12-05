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
  CANDIDATE="$(find "$HOME/.gemini/antigravity/brain" -path "*/demo-recorder/node_modules/ffmpeg-static/ffmpeg" -type f 2>/dev/null | head -n 1 || true)"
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
  -af "loudnorm=I=-18:TP=-1.5:LRA=11,afade=t=in:st=0:d=1.0" \
  -c:a libmp3lame -b:a 128k -ar 48000 -ac 2 \
  "$REPO_ROOT/public/assets/geckopulse-bgm.mp3"

if [ ! -f "$DEMO_MP4" ]; then
  echo "2/2 Demo MP4 not found at $DEMO_MP4 (skipping video remux)."
  exit 0
fi

TMP_OUT="${DEMO_MP4%.mp4}.remux.mp4"
echo "2/2 Remuxing demo soundtrack -> $DEMO_MP4..."

if [ -n "$VOICEOVER_WAV" ] && [ -f "$VOICEOVER_WAV" ]; then
  # Clean sidechain ducking using explicit voiceover stem
  "$FFMPEG_BIN" -y -i "$DEMO_MP4" -i "$VOICEOVER_WAV" -stream_loop -1 -i "$FLOW_BGM" \
    -filter_complex "[2:a]volume=0.14[bgm];[bgm][1:a]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=350[ducked];[1:a][ducked]amix=inputs=2:duration=first:dropout_transition=2,aresample=48000[aout]" \
    -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest \
    "$TMP_OUT"
else
  # Gentle background bed blend with existing demo audio (preserves narration)
  "$FFMPEG_BIN" -y -i "$DEMO_MP4" -stream_loop -1 -i "$FLOW_BGM" \
    -filter_complex "[1:a]volume=0.10,afade=t=in:st=0:d=1.5[bgm];[0:a][bgm]amix=inputs=2:duration=first:weights=1.0 0.35,aresample=48000[aout]" \
    -map 0:v:0 -map "[aout]" -c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest \
    "$TMP_OUT"
fi

mv "$TMP_OUT" "$DEMO_MP4"
echo "Done! Updated web BGM and remuxed $DEMO_MP4 cleanly."
