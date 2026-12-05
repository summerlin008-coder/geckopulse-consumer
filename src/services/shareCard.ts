import {
  computeSeriesReturnPct,
  formatCompactUsd,
  formatSignedPct,
  formatUsd,
  shortenAddress,
} from '../engine/formatters';
import type { PulseAsset, TriggeredPulseAlert } from '../engine/types';

export type ShareCardFormat = 'story' | 'wide';
export type ShareCardMode = 'brief' | 'asset';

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
    ctx.font = '700 18px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = pos ? '#047857' : '#B42318';
    ctx.fillText(label, x + w - tw, y + h + 30);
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

function getMintStatusLabel(asset: PulseAsset): string {
  if (asset.mintSafety?.verifiedOnChain) {
    if (asset.mintSafety.isRegulatedIssuerAsset) return 'Token-2022 Issuer';
    if (asset.mintSafety.mintAuthority === null && asset.mintSafety.freezeAuthority === null) {
      return 'Supply Locked';
    }
    if (asset.mintSafety.mintAuthority !== null) return 'Mint Auth Open';
    return 'Freeze Auth Open';
  }
  return asset.solanaMint ? `Mint ${shortenAddress(asset.solanaMint)}` : 'Market Ticker';
}

export async function renderMorningPulseCardDataUrl(options: {
  leadAsset: PulseAsset;
  watchlistAssets: PulseAsset[];
  alerts: TriggeredPulseAlert[];
  isSandbox: boolean;
  format?: ShareCardFormat;
  includeWatchlist?: boolean;
  mode?: ShareCardMode;
}): Promise<string> {
  const format = options.format ?? 'story';
  const mode = options.mode ?? 'brief';
  const includeWatchlist =
    mode === 'brief' && Boolean(options.includeWatchlist) && format === 'story';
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

  const padX = format === 'wide' ? 60 : 72;
  const headerY = format === 'wide' ? 44 : 58;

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
  ctx.fillText(
    mode === 'asset' ? 'GeckoPulse Asset Check' : 'GeckoPulse Daily Brief',
    padX + 74,
    headerY + 26
  );

  const observedDate = new Date(lead.updatedAt || Date.now());
  const dateStr = observedDate.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const subParts = [dateStr];
  if (lead.solanaMint) subParts.push(`Mint ${shortenAddress(lead.solanaMint)}`);
  else subParts.push('Plain-English Solana Pulse');

  ctx.fillStyle = '#525866';
  ctx.font = '500 19px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(subParts.join('  •  '), padX + 74, headerY + 54);

  const pillLabel = options.isSandbox ? 'SIMULATION SNAPSHOT' : 'LIVE COINGECKO + SOLANA';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  const pillW = ctx.measureText(pillLabel).width + 32;
  ctx.fillStyle = options.isSandbox ? '#FEF3C7' : '#DCFCE7';
  drawRoundedRect(ctx, width - padX - pillW, headerY + 8, pillW, 38, 19);
  ctx.fill();
  ctx.fillStyle = options.isSandbox ? '#B45309' : '#047857';
  ctx.fillText(pillLabel, width - padX - pillW + 16, headerY + 32);

  const healthBadgeText =
    lead.health.score !== null
      ? `${lead.health.tierLabel} • ${lead.health.score}/100`
      : lead.health.tierLabel;

  if (format === 'wide') {
    const cardY = 128;
    const cardH = 474;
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
    drawRoundedRect(ctx, innerX, cardY + 34, badgeW, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillText(lead.story.badgeText, innerX + 15, cardY + 57);

    const hw = ctx.measureText(healthBadgeText).width + 32;
    ctx.fillStyle = tierColor.bg;
    drawRoundedRect(ctx, innerX + badgeW + 14, cardY + 34, hw, 34, 17);
    ctx.fill();
    ctx.fillStyle = tierColor.fg;
    ctx.fillText(healthBadgeText, innerX + badgeW + 30, cardY + 57);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 44px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(`${lead.name} (${lead.symbol.toUpperCase()})`, innerX, cardY + 128);

    ctx.font = '700 56px "JetBrains Mono", monospace';
    ctx.fillText(formatUsd(lead.priceUsd), innerX, cardY + 204);
    const pw = ctx.measureText(formatUsd(lead.priceUsd)).width;
    ctx.fillStyle = move.color;
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText(move.label, innerX + pw + 24, cardY + 202);

    const chartX = width - padX - 336;
    const chartY = cardY + 70;
    ctx.fillStyle = '#FAF9F5';
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, chartX, chartY, 292, 168, 18);
    ctx.fill();
    ctx.stroke();
    if ((lead.sparkline7d ?? []).filter((n) => Number.isFinite(n)).length >= 2) {
      drawSparklineOnCanvas(ctx, lead.sparkline7d, chartX + 24, chartY + 28, 244, 88);
    } else {
      ctx.fillStyle = '#525866';
      ctx.font = '600 17px "Plus Jakarta Sans", Inter, sans-serif';
      wrapText(
        ctx,
        lead.health.hasMeasuredPoolLiquidity
          ? `Observed pool: ${formatCompactUsd(lead.liquidityUsd)}`
          : 'Liquidity not measured at pool level — no score assigned',
        chartX + 22,
        chartY + 68,
        248,
        26,
        3
      );
    }

    ctx.fillStyle = '#1E293B';
    ctx.font = '500 24px "Plus Jakarta Sans", Inter, sans-serif';
    const storyText =
      mode === 'asset'
        ? lead.health.consumerSummary
        : [lead.story.whyMoving, lead.story.safetyTakeaway].filter(Boolean).join(' ');
    wrapText(ctx, storyText, innerX, cardY + 276, width - padX * 2 - 88, 34, 3);

    const metricLabel =
      lead.liquidityUsd !== null
        ? `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   •   Pool Reserves (${lead.dexName ?? 'DEX'}): ${formatCompactUsd(lead.liquidityUsd)}`
        : `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   •   Pool Reserves: Liquidity not measured`;
    ctx.fillStyle = '#F2EFE9';
    drawRoundedRect(ctx, innerX, cardY + 392, width - padX * 2 - 88, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(metricLabel, innerX + 20, cardY + 424);

    ctx.fillStyle = '#525866';
    ctx.font = '600 18px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(
      'Data powered by CoinGecko API & GeckoTerminal  •  On-chain checks via Solana Mainnet RPC',
      padX,
      height - 28
    );
    return canvas.toDataURL('image/png');
  }

  // Portrait Story 4:5 (1080x1350) — content-dependent sizing
  const hasAlert = options.alerts.length > 0 && mode === 'brief';
  const cardY = 152;
  const cardH = includeWatchlist ? 518 : hasAlert ? 970 : 1044;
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

  ctx.font = '700 19px "Plus Jakarta Sans", Inter, sans-serif';
  const hw = ctx.measureText(healthBadgeText).width + 36;
  ctx.fillStyle = tierColor.bg;
  drawRoundedRect(ctx, width - padX - 44 - hw, cardY + 40, hw, 40, 20);
  ctx.fill();
  ctx.fillStyle = tierColor.fg;
  ctx.fillText(healthBadgeText, width - padX - 44 - hw + 18, cardY + 66);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 48px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(`${lead.name} (${lead.symbol.toUpperCase()})`, innerX, cardY + 148);

  ctx.font = '700 62px "JetBrains Mono", monospace';
  ctx.fillText(formatUsd(lead.priceUsd), innerX, cardY + 232);

  ctx.fillStyle = move.color;
  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillText(move.label, innerX, cardY + 286);

  if (includeWatchlist) {
    drawSparklineOnCanvas(
      ctx,
      lead.sparkline7d ?? [],
      width - padX - 44 - 230,
      cardY + 176,
      230,
      84
    );

    ctx.fillStyle = '#1E293B';
    ctx.font = '500 24px "Plus Jakarta Sans", Inter, sans-serif';
    const nextY = wrapText(ctx, lead.story.whyMoving, innerX, cardY + 346, innerW, 34, 2);
    if (lead.story.safetyTakeaway) {
      ctx.fillStyle = '#525866';
      ctx.font = '600 21px "Plus Jakarta Sans", Inter, sans-serif';
      wrapText(ctx, lead.story.safetyTakeaway, innerX, nextY + 8, innerW, 30, 1);
    }

    const statLine =
      lead.liquidityUsd !== null
        ? `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Pool Reserves: ${formatCompactUsd(lead.liquidityUsd)}`
        : `Global 24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Pool: Liquidity not measured`;
    ctx.fillStyle = '#F2EFE9';
    drawRoundedRect(ctx, innerX, cardY + 438, innerW, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(statLine, innerX + 20, cardY + 471);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 28px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText('Your Watchlist Pulse', padX, 736);

    const rows = options.watchlistAssets.slice(0, 3);
    rows.forEach((asset, idx) => {
      const y = 766 + idx * 138;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, padX, y, width - padX * 2, 116, 18);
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
    // Enlarged editorial Spotlight / Asset Check card filling the 4:5 frame cleanly
    const chartBoxY = cardY + 324;
    const chartBoxH = 290;
    ctx.fillStyle = '#FAF9F5';
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, innerX, chartBoxY, innerW, chartBoxH, 20);
    ctx.fill();
    ctx.stroke();

    if ((lead.sparkline7d ?? []).filter((n) => Number.isFinite(n)).length >= 2) {
      drawSparklineOnCanvas(
        ctx,
        lead.sparkline7d,
        innerX + 36,
        chartBoxY + 34,
        innerW - 72,
        186
      );
    } else if (lead.health.buySharePct !== null) {
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 24px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillText('24h Observed Pool Order Balance', innerX + 36, chartBoxY + 76);
      ctx.fillStyle = '#525866';
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.fillText(
        `${lead.health.buySharePct}% Buyers   /   ${100 - lead.health.buySharePct}% Sellers`,
        innerX + 36,
        chartBoxY + 124
      );
      ctx.fillStyle = '#FEE4E2';
      drawRoundedRect(ctx, innerX + 36, chartBoxY + 158, innerW - 72, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#00A86B';
      drawRoundedRect(
        ctx,
        innerX + 36,
        chartBoxY + 158,
        Math.max(24, ((innerW - 72) * lead.health.buySharePct) / 100),
        26,
        13
      );
      ctx.fill();
    } else {
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 26px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillText(
        lead.health.hasMeasuredPoolLiquidity
          ? `Observed Pool Reserves: ${formatCompactUsd(lead.liquidityUsd)}`
          : 'Pool Reserves: Liquidity Not Measured',
        innerX + 36,
        chartBoxY + 114
      );
      ctx.fillStyle = '#525866';
      ctx.font = '500 22px "Plus Jakarta Sans", Inter, sans-serif';
      wrapText(
        ctx,
        lead.health.hasMeasuredPoolLiquidity
          ? 'Measured from GeckoTerminal Solana pool data.'
          : 'No DEX pool reserve measurement available right now; composite rating suppressed.',
        innerX + 36,
        chartBoxY + 160,
        innerW - 72,
        32,
        2
      );
    }

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 30px "Plus Jakarta Sans", Inter, sans-serif';
    const nextY = wrapText(
      ctx,
      mode === 'asset' ? lead.health.tierLabel : lead.story.headline,
      innerX,
      cardY + 670,
      innerW,
      40,
      2
    );

    ctx.fillStyle = '#334155';
    ctx.font = '500 26px "Plus Jakarta Sans", Inter, sans-serif';
    const bodyCopy =
      mode === 'asset'
        ? `${lead.health.consumerSummary} ${lead.health.scopeNote}`
        : [lead.story.whyMoving, lead.story.safetyTakeaway].filter(Boolean).join(' ');
    wrapText(ctx, bodyCopy, innerX, nextY + 10, innerW, 36, 4);

    // 3-column Auditable Fact Strip anchored cleanly at card bottom
    const stripY = cardY + cardH - 134;
    const colW = (innerW - 24) / 3;
    const cells = [
      {
        label: 'GLOBAL 24H VOL',
        value: formatCompactUsd(lead.volume24hUsd),
      },
      {
        label: lead.dexName ? `POOL (${lead.dexName.toUpperCase()})` : 'OBSERVED POOL',
        value:
          lead.liquidityUsd !== null ? formatCompactUsd(lead.liquidityUsd) : 'Not Measured',
      },
      {
        label: 'SOLANA ON-CHAIN',
        value: getMintStatusLabel(lead),
      },
    ];

    cells.forEach((cell, i) => {
      const cx = innerX + i * (colW + 12);
      ctx.fillStyle = '#FAF9F5';
      ctx.strokeStyle = '#E5E0D8';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, cx, stripY, colW, 92, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#525866';
      ctx.font = '700 13px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillText(cell.label.slice(0, 22), cx + 16, stripY + 32);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(cell.value.slice(0, 18), cx + 16, stripY + 68);
    });
  }

  if (hasAlert) {
    const alert = options.alerts[0];
    const isNeg = alert.severity === 'negative';
    const alertBg = isNeg ? '#FEE4E2' : '#DCFCE7';
    const alertFg = isNeg ? '#B42318' : '#047857';
    const alertPrefix = isNeg ? '↓ Triggered Alert: ' : '↑ Triggered Alert: ';
    const alertY = includeWatchlist ? 1196 : 1148;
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
