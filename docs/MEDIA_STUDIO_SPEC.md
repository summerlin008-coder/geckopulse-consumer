# GeckoPulse Media Studio Specification (Flow Music & Google AI Studio)

Use this specification when the macOS desktop GUI is idle to generate or refine custom studio media via **Google Flow Music.app** and **Google AI Studio.app** without touching repository code, then run `scripts/remux_flow_bgm.sh` to remux the updated soundtrack cleanly.

---

## 1. Google Flow Music.app — Background Music Prompt

- **Target Output Filename:** `geckopulse-flow-bgm.wav` (or `.mp3`)
- **Duration:** `110s` (seamless loopable instrumental for `geckopulse_demo.mp4` and in-app `Settings -> Ambient Morning Audio`)
- **Tempo & Key:** `106 BPM`, Major key (`F major` / `D minor 9` warm resolving chords)
- **Mood:** Calm morning coffee editorial newsroom meets modern consumer fintech optimism—never aggressive club/synthwave.

### Ready-to-Paste Flow Music Prompt
> Warm, clean, minimalist morning instrumental for a consumer fintech daily briefing app. Soft muted marimba pulse, gentle Rhodes electric piano chords, subtle brushed percussion groove at 106 BPM, and airy acoustic pluck accents. Optimistic, grounded, zero vocals, clean headroom for spoken English voiceover narration, seamless loopable phrasing.

### Mixing Target for `scripts/remux_flow_bgm.sh`
- **In-app Web Audio (`public/assets/geckopulse-bgm.mp3`):** Normalized to `-18 LUFS` stereo MP3 (`128 kbps`), played at `0.28` volume when toggled on.
- **Demo Video Mix (`../geckopulse_demo.mp4`):** BGM attenuated (`volume=0.12` + `sidechaincompress` ducked beneath English voiceover) with 1.5s fade-in and 2.5s fade-out across the closing End Card.

---

## 2. Google AI Studio.app — Image & Illustration Prompts

### A. Demo Video Cover Thumbnail (`../geckopulse_thumbnail.png`, `16:9`)
- **Model:** `gemini-nano-banana-2.1` (`aspect_ratio: 16:9`, `2K` or `1280×720`)
- **Prompt:**
> Crisp editorial fintech cover backdrop in Morning Brew meets Robinhood light-paper aesthetic. Warm ivory paper background #FAF9F5 on the left fading smoothly into deep midnight slate #0F172A on the right, clean emerald #00A86B pulse-line waves, subtle floating translucent white UI card silhouettes with 1px #E5E0D8 hairline borders, crisp geometric daylight lighting, zero embedded text, zero watermarks.

### B. Morning Brief Spot Art (`public/assets/geckopulse-brief-hero.jpg`, `3:2`)
- **Model:** `gemini-nano-banana-2.1` (`aspect_ratio: 3:2`)
- **Prompt:**
> Minimalist flat editorial spot illustration in Morning Brew newspaper style on warm cream #FAF9F5 paper background. A calm everyday investor holding a morning coffee cup looking at a sleek emerald green #00A86B pulse line chart and a verified shield checkmark badge, clean crisp black ink linework, flat emerald and warm amber spot colors, zero text, spacious composition.

### C. Closing Brand End Card (`../geckopulse_endcard.png`, `16:9`)
- **Model:** `gemini-nano-banana-2.1` (`aspect_ratio: 16:9`, `1280×720`)
- **Prompt:**
> Minimalist editorial brand closing card backdrop on warm ivory #FAF9F5 paper with a crisp #00A86B emerald top accent bar and ultra-subtle faint pulse-wave watermark along the bottom edge. Spacious clean center area reserved for centered logo lockup and CoinGecko attribution badges, zero embedded text, high-contrast clean paper texture.

---

## 3. One-Command Audio Remux After Flow Music Export

Once you save the exported Flow Music track (for example `~/Downloads/geckopulse-flow-bgm.mp3`), run:

```bash
./scripts/remux_flow_bgm.sh ~/Downloads/geckopulse-flow-bgm.mp3
```

This script updates `public/assets/geckopulse-bgm.mp3` (normalized for the web toggle) and, if a recorded voiceover/silent-video pair is staged in scratch or an existing `../geckopulse_demo.mp4` is passed, remuxes the demo soundtrack cleanly with `-movflags +faststart`.
