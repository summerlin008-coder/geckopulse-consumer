import {
  computeSeriesReturnPct,
  formatCompactUsd,
  formatSignedPct,
  formatUsd,
} from '../engine/formatters';
import type { PulseAsset, TriggeredPulseAlert } from '../engine/types';

export type ShareCardFormat = 'story' | 'wide';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        const remaining = [line, ...words.slice(i + 1)].join(' ');
        let clipped = remaining;
        while (ctx.measureText(`${clipped}...`).width > maxWidth && clipped.length > 8) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(clipped === remaining ? clipped : `${clipped}...`, x, currentY);
        return currentY + lineHeight;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function loadBrandMark(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = './assets/geckopulse-mark.png';
  });
}

function drawSparklineOnCanvas(
  ctx: CanvasRenderingContext2D,
  points: number[],
  x: number,
  y: number,
  w: number,
  h: number
) {
  const clean = points.filter((n) => Number.isFinite(n));
  if (clean.length < 2) return;
  const seriesPct = computeSeriesReturnPct(clean);
  const pos = seriesPct !== null ? seriesPct >= 0 : clean[clean.length - 1] >= clean[0];
  const color = pos ? '#00A86B' : '#D92D20';

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;

  const coords = clean.map((val, idx) => ({
    px: x + (idx / (clean.length - 1)) * w,
    py: y + (1 - (val - min) / range) * h,
  }));

  // Gradient area fill under 7d series
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, pos ? 'rgba(0,168,107,0.22)' : 'rgba(217,45,32,0.20)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');

  ctx.beginPath();
  ctx.moveTo(coords[0].px, y + h);
  for (const c of coords) ctx.lineTo(c.px, c.py);
  ctx.lineTo(coords[coords.length - 1].px, y + h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  coords.forEach((c, idx) => {
    if (idx === 0) ctx.moveTo(c.px, c.py);
    else ctx.lineTo(c.px, c.py);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  const last = coords[coords.length - 1];
  ctx.beginPath();
  ctx.arc(last.px, last.py, 7, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  if (seriesPct !== null) {
    const label = `7d chart  ${formatSignedPct(seriesPct)}`;
    ctx.font = '700 17px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = pos ? '#047857' : '#B42318';
    ctx.fillText(label, x + w - tw, y + h + 28);
  }
}

function getTierColors(tier: PulseAsset['health']['tier']) {
  if (tier === 'green') return { bg: '#DCFCE7', fg: '#047857' };
  if (tier === 'amber') return { bg: '#FEF3C7', fg: '#B45309' };
  if (tier === 'red') return { bg: '#FEE4E2', fg: '#B42318' };
  return { bg: '#F2EFE9', fg: '#525866' };
}

function formatMoveBanner(pct: number): { label: string; color: string } {
  const arrow = pct >= 0 ? '↑' : '↓';
  const abs = Math.abs(pct).toFixed(2);
  return {
    label: `${arrow} ${pct >= 0 ? '+' : ''}${abs}% (24h)`,
    color: pct >= 0 ? '#00A86B' : '#D92D20',
  };
}

export async function renderMorningPulseCardDataUrl(options: {
  leadAsset: PulseAsset;
  watchlistAssets: PulseAsset[];
  alerts: TriggeredPulseAlert[];
  isSandbox: boolean;
  format?: ShareCardFormat;
  includeWatchlist?: boolean;
}): Promise<string> {
  const format = options.format ?? 'story';
  const includeWatchlist = Boolean(options.includeWatchlist) && format === 'story';
  const width = format === 'wide' ? 1200 : 1080;
  const height = format === 'wide' ? 675 : 1350;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const brandMark = await loadBrandMark();
  const lead = options.leadAsset;
  const move = formatMoveBanner(lead.priceChange24hPct);
  const tierColor = getTierColors(lead.health.tier);

  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#00A86B';
  ctx.fillRect(0, 0, width, 10);

  // Header with embedded brand mark
  const padX = format === 'wide' ? 60 : 72;
  const headerY = format === 'wide' ? 46 : 60;

  if (brandMark) {
    ctx.save();
    drawRoundedRect(ctx, padX, headerY, 56, 56, 14);
    ctx.clip();
    ctx.drawImage(brandMark, padX, headerY, 56, 56);
    ctx.restore();
  } else {
    ctx.fillStyle = '#DCFCE7';
    drawRoundedRect(ctx, padX, headerY, 56, 56, 14);
    ctx.fill();
    ctx.fillStyle = '#047857';
    ctx.font = '800 26px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText('GP', padX + 10, headerY + 37);
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 32px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('GeckoPulse Daily Brief', padX + 74, headerY + 26);

  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  ctx.fillStyle = '#525866';
  ctx.font = '500 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(`${dateStr}  •  Plain-English Solana Pulse`, padX + 74, headerY + 54);

  const pillLabel = options.isSandbox ? 'SIMULATION SNAPSHOT' : 'LIVE COINGECKO + SOLANA';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  const pillW = ctx.measureText(pillLabel).width + 32;
  ctx.fillStyle = options.isSandbox ? '#FEF3C7' : '#DCFCE7';
  drawRoundedRect(ctx, width - padX - pillW, headerY + 8, pillW, 38, 19);
  ctx.fill();
  ctx.fillStyle = options.isSandbox ? '#B45309' : '#047857';
  ctx.fillText(pillLabel, width - padX - pillW + 16, headerY + 32);

  if (format === 'wide') {
    // Wide 16:9 focal layout (1200x675)
    const cardY = 132;
    const cardH = 468;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, padX, cardY, width - padX * 2, cardH, 24);
    ctx.fill();
    ctx.stroke();

    const innerX = padX + 44;
    ctx.fillStyle = '#F2EFE9';
    ctx.font = '700 17px "Plus Jakarta Sans", Inter, sans-serif';
    const badgeW = ctx.measureText(lead.story.badgeText).width + 30;
    drawRoundedRect(ctx, innerX, cardY + 36, badgeW, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillText(lead.story.badgeText, innerX + 15, cardY + 59);

    const healthLabel =
      lead.health.score !== null
        ? `${lead.health.tierLabel} • ${lead.health.score}/100`
        : lead.health.tierLabel;
    const hw = ctx.measureText(healthLabel).width + 32;
    ctx.fillStyle = tierColor.bg;
    drawRoundedRect(ctx, innerX + badgeW + 14, cardY + 36, hw, 34, 17);
    ctx.fill();
    ctx.fillStyle = tierColor.fg;
    ctx.fillText(healthLabel, innerX + badgeW + 30, cardY + 59);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 44px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(`${lead.name} (${lead.symbol.toUpperCase()})`, innerX, cardY + 130);

    ctx.font = '700 56px "JetBrains Mono", monospace';
    ctx.fillText(formatUsd(lead.priceUsd), innerX, cardY + 206);
    const pw = ctx.measureText(formatUsd(lead.priceUsd)).width;
    ctx.fillStyle = move.color;
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText(move.label, innerX + pw + 24, cardY + 204);

    // Chart panel on right
    const chartX = width - padX - 336;
    const chartY = cardY + 72;
    ctx.fillStyle = '#FAF9F5';
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, chartX, chartY, 292, 168, 18);
    ctx.fill();
    ctx.stroke();
    drawSparklineOnCanvas(ctx, lead.sparkline7d ?? [], chartX + 24, chartY + 28, 244, 88);

    // Editorial summary
    ctx.fillStyle = '#1E293B';
    ctx.font = '500 24px "Plus Jakarta Sans", Inter, sans-serif';
    const storyText = [lead.story.whyMoving, lead.story.safetyTakeaway]
      .filter(Boolean)
      .join(' ');
    wrapText(ctx, storyText, innerX, cardY + 276, width - padX * 2 - 88, 34, 3);

    const metricLabel =
      lead.liquidityUsd !== null
        ? `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   •   Solana Pool: ${formatCompactUsd(lead.liquidityUsd)}`
        : `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   •   Liquidity not measured at pool level`;
    ctx.fillStyle = '#F2EFE9';
    drawRoundedRect(ctx, innerX, cardY + 388, width - padX * 2 - 88, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(metricLabel, innerX + 20, cardY + 420);

    ctx.fillStyle = '#525866';
    ctx.font = '600 18px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(
      'Data powered by CoinGecko API & GeckoTerminal  •  On-chain checks via Solana Mainnet RPC',
      padX,
      height - 30
    );
    return canvas.toDataURL('image/png');
  }

  // Portrait Story 4:5 (1080x1350)
  const cardY = 160;
  const cardH = includeWatchlist ? 518 : 950;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, padX, cardY, width - padX * 2, cardH, 28);
  ctx.fill();
  ctx.stroke();

  const innerX = padX + 44;
  const innerW = width - padX * 2 - 88;

  ctx.fillStyle = '#F2EFE9';
  ctx.font = '700 19px "Plus Jakarta Sans", Inter, sans-serif';
  const badgeW = ctx.measureText(lead.story.badgeText).width + 34;
  drawRoundedRect(ctx, innerX, cardY + 40, badgeW, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.fillText(lead.story.badgeText, innerX + 17, cardY + 66);

  const healthText =
    lead.health.score !== null
      ? `${lead.health.tierLabel} • ${lead.health.score}/100`
      : lead.health.tierLabel;
  ctx.font = '700 19px "Plus Jakarta Sans", Inter, sans-serif';
  const hw = ctx.measureText(healthText).width + 36;
  ctx.fillStyle = tierColor.bg;
  drawRoundedRect(ctx, width - padX - 44 - hw, cardY + 40, hw, 40, 20);
  ctx.fill();
  ctx.fillStyle = tierColor.fg;
  ctx.fillText(healthText, width - padX - 44 - hw + 18, cardY + 66);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 48px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(`${lead.name} (${lead.symbol.toUpperCase()})`, innerX, cardY + 148);

  ctx.font = '700 60px "JetBrains Mono", monospace';
  ctx.fillText(formatUsd(lead.priceUsd), innerX, cardY + 230);

  ctx.fillStyle = move.color;
  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillText(move.label, innerX, cardY + 282);

  if (includeWatchlist) {
    // Compact sparkline on top-right
    drawSparklineOnCanvas(ctx, lead.sparkline7d ?? [], width - padX - 44 - 230, cardY + 176, 230, 84);

    ctx.fillStyle = '#1E293B';
    ctx.font = '500 24px "Plus Jakarta Sans", Inter, sans-serif';
    const nextY = wrapText(ctx, lead.story.whyMoving, innerX, cardY + 344, innerW, 34, 2);
    if (lead.story.safetyTakeaway) {
      ctx.fillStyle = '#525866';
      ctx.font = '600 21px "Plus Jakarta Sans", Inter, sans-serif';
      wrapText(ctx, lead.story.safetyTakeaway, innerX, nextY + 8, innerW, 30, 1);
    }

    const statLine =
      lead.liquidityUsd !== null
        ? `24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Solana Pool: ${formatCompactUsd(lead.liquidityUsd)}`
        : `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Pool Depth: Pending`;
    ctx.fillStyle = '#F2EFE9';
    drawRoundedRect(ctx, innerX, cardY + 436, innerW, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 19px "JetBrains Mono", monospace';
    ctx.fillText(statLine, innerX + 20, cardY + 469);

    // Optional Watchlist block
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 28px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText('Your Watchlist Pulse', padX, 738);

    const rows = options.watchlistAssets.slice(0, 3);
    rows.forEach((asset, idx) => {
      const y = 766 + idx * 140;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, padX, y, width - padX * 2, 118, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 27px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillText(`${asset.name} (${asset.symbol.toUpperCase()})`, padX + 32, y + 48);

      ctx.fillStyle = '#525866';
      ctx.font = '500 20px "Plus Jakarta Sans", Inter, sans-serif';
      const subLabel =
        asset.health.score !== null
          ? `${asset.health.tierLabel} (${asset.health.score}/100)`
          : asset.health.tierLabel;
      ctx.fillText(`${subLabel}  •  ${asset.story.badgeText}`, padX + 32, y + 84);

      const priceLabel = formatUsd(asset.priceUsd);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 27px "JetBrains Mono", monospace';
      const pw = ctx.measureText(priceLabel).width;
      ctx.fillText(priceLabel, width - padX - 32 - pw, y + 48);

      const rowMove = formatMoveBanner(asset.priceChange24hPct);
      const pctStr = `${asset.priceChange24hPct >= 0 ? '↑' : '↓'} ${formatSignedPct(asset.priceChange24hPct)}`;
      ctx.fillStyle = rowMove.color;
      ctx.font = '700 22px "JetBrains Mono", monospace';
      const pctW = ctx.measureText(pctStr).width;
      ctx.fillText(pctStr, width - padX - 32 - pctW, y + 84);
    });
  } else {
    // Editorial Spotlight Poster (clean single-story layout legible at phone-feed width)
    const chartBoxY = cardY + 326;
    ctx.fillStyle = '#FAF9F5';
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, innerX, chartBoxY, innerW, 254, 20);
    ctx.fill();
    ctx.stroke();

    if ((lead.sparkline7d ?? []).filter((n) => Number.isFinite(n)).length >= 2) {
      drawSparklineOnCanvas(ctx, lead.sparkline7d, innerX + 36, chartBoxY + 34, innerW - 72, 152);
    } else {
      ctx.fillStyle = '#525866';
      ctx.font = '600 22px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillText('24h live market & pool telemetry verified via CoinGecko', innerX + 36, chartBoxY + 132);
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "Plus Jakarta Sans", Inter, sans-serif';
    const nextY = wrapText(ctx, lead.story.headline, innerX, cardY + 644, innerW, 38, 2);

    ctx.fillStyle = '#525866';
    ctx.font = '500 25px "Plus Jakarta Sans", Inter, sans-serif';
    const storyFull = [lead.story.whyMoving, lead.story.safetyTakeaway].filter(Boolean).join(' ');
    wrapText(ctx, storyFull, innerX, nextY + 14, innerW, 36, 4);

    const statLine =
      lead.liquidityUsd !== null
        ? `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Solana Pool: ${formatCompactUsd(lead.liquidityUsd)}`
        : `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Pool Depth: Pending RPC Check`;
    ctx.fillStyle = '#F2EFE9';
    drawRoundedRect(ctx, innerX, cardY + cardH - 96, innerW, 60, 14);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(statLine, innerX + 24, cardY + cardH - 59);
  }

  // Properly colored alert pill (coral on negative, emerald on positive)
  if (options.alerts.length > 0) {
    const alert = options.alerts[0];
    const isNeg = alert.severity === 'negative';
    const alertBg = isNeg ? '#FEE4E2' : '#DCFCE7';
    const alertFg = isNeg ? '#B42318' : '#047857';
    const alertPrefix = isNeg ? '↓ Triggered Alert: ' : '↑ Triggered Alert: ';
    const alertY = includeWatchlist ? 1196 : 1146;
    ctx.fillStyle = alertBg;
    drawRoundedRect(ctx, padX, alertY, width - padX * 2, 54, 14);
    ctx.fill();
    ctx.fillStyle = alertFg;
    ctx.font = '700 22px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(`${alertPrefix}${alert.message}`, padX + 22, alertY + 34);
  }

  ctx.strokeStyle = '#E5E0D8';
  ctx.beginPath();
  ctx.moveTo(padX, 1266);
  ctx.lineTo(width - padX, 1266);
  ctx.stroke();

  ctx.fillStyle = '#525866';
  ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(
    'Data powered by CoinGecko API & GeckoTerminal  •  Solana On-Chain Health Checks',
    padX,
    1308
  );

  return canvas.toDataURL('image/png');
}
