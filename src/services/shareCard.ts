import { formatCompactUsd, formatSignedPct, formatUsd } from '../engine/formatters';
import type { PulseAsset, TriggeredPulseAlert } from '../engine/types';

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
  const words = text.split(/\s+/);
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

export async function renderMorningPulseCardDataUrl(options: {
  leadAsset: PulseAsset;
  watchlistAssets: PulseAsset[];
  alerts: TriggeredPulseAlert[];
  isSandbox: boolean;
}): Promise<string> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Warm paper canvas background
  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(0, 0, width, height);

  // Subtle top editorial accent line
  ctx.fillStyle = '#00A86B';
  ctx.fillRect(0, 0, width, 10);

  // Header brand
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 38px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText('GeckoPulse Daily Brief', 72, 92);

  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  ctx.fillStyle = '#525866';
  ctx.font = '500 24px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.fillText(`${dateStr}  •  Plain-English Solana Snapshot`, 72, 130);

  // Provenance pill on top-right
  const pillLabel = options.isSandbox ? 'SIMULATION SNAPSHOT' : 'LIVE COINGECKO + SOLANA';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  const pillW = ctx.measureText(pillLabel).width + 36;
  ctx.fillStyle = options.isSandbox ? '#FEF3C7' : '#DCFCE7';
  drawRoundedRect(ctx, width - 72 - pillW, 64, pillW, 42, 21);
  ctx.fill();
  ctx.fillStyle = options.isSandbox ? '#B45309' : '#047857';
  ctx.fillText(pillLabel, width - 72 - pillW + 18, 91);

  // Featured Lead Card
  const lead = options.leadAsset;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E0D8';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 72, 176, width - 144, 490, 24);
  ctx.fill();
  ctx.stroke();

  // Category pill inside card
  ctx.fillStyle = '#F2EFE9';
  drawRoundedRect(ctx, 112, 214, 210, 38, 19);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 18px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(lead.story.badgeText, 132, 239);

  // Health Light pill
  const tierColor =
    lead.health.tier === 'green'
      ? { bg: '#DCFCE7', fg: '#047857' }
      : lead.health.tier === 'amber'
        ? { bg: '#FEF3C7', fg: '#B45309' }
        : { bg: '#FEE4E2', fg: '#B42318' };
  const healthText = `Health ${lead.health.score}/100 • ${lead.health.tierLabel}`;
  ctx.font = '700 18px "Plus Jakarta Sans", Inter, sans-serif';
  const hw = ctx.measureText(healthText).width + 36;
  ctx.fillStyle = tierColor.bg;
  drawRoundedRect(ctx, width - 112 - hw, 214, hw, 38, 19);
  ctx.fill();
  ctx.fillStyle = tierColor.fg;
  ctx.fillText(healthText, width - 112 - hw + 18, 239);

  // Token Title & Big Price
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 44px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(`${lead.name} (${lead.symbol.toUpperCase()})`, 112, 314);

  ctx.font = '700 54px "JetBrains Mono", monospace';
  ctx.fillText(formatUsd(lead.priceUsd), 112, 386);

  const priceWidth = ctx.measureText(formatUsd(lead.priceUsd)).width;
  ctx.fillStyle = lead.priceChange24hPct >= 0 ? '#00A86B' : '#D92D20';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(`${formatSignedPct(lead.priceChange24hPct)} (24h)`, 138 + priceWidth, 384);

  // Plain-English briefing body
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 26px "Plus Jakarta Sans", Inter, sans-serif';
  const nextY = wrapText(ctx, lead.story.whyMoving, 112, 448, width - 224, 38, 3);

  ctx.fillStyle = '#525866';
  ctx.font = '600 23px "Plus Jakarta Sans", Inter, sans-serif';
  wrapText(ctx, lead.story.safetyTakeaway, 112, nextY + 14, width - 224, 34, 2);

  // Bottom metric strip inside lead card
  ctx.fillStyle = '#F2EFE9';
  drawRoundedRect(ctx, 112, 580, width - 224, 58, 14);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(
    `24h Vol: ${formatCompactUsd(lead.volume24hUsd)}   |   Liquidity: ${formatCompactUsd(lead.liquidityUsd ?? lead.volume24hUsd * 0.35)}`,
    136,
    616
  );

  // Watchlist Pulse Highlights Section
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 30px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('Your Watchlist Pulse', 72, 734);

  const rows = options.watchlistAssets.slice(0, 3);
  rows.forEach((asset, idx) => {
    const y = 766 + idx * 144;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 72, y, width - 144, 122, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(`${asset.name} (${asset.symbol.toUpperCase()})`, 104, y + 48);

    ctx.fillStyle = '#525866';
    ctx.font = '500 21px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(
      `${asset.health.tierLabel} (${asset.health.score}/100)  •  ${asset.story.badgeText}`,
      104,
      y + 88
    );

    const priceLabel = formatUsd(asset.priceUsd);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    const pw = ctx.measureText(priceLabel).width;
    ctx.fillText(priceLabel, width - 104 - pw, y + 48);

    const pctLabel = formatSignedPct(asset.priceChange24hPct);
    ctx.fillStyle = asset.priceChange24hPct >= 0 ? '#00A86B' : '#D92D20';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    const pctW = ctx.measureText(pctLabel).width;
    ctx.fillText(pctLabel, width - 104 - pctW, y + 88);
  });

  if (options.alerts.length > 0) {
    ctx.fillStyle = '#047857';
    ctx.font = '700 22px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(`Active Alert: ${options.alerts[0].message}`, 72, 1230);
  }

  // Mandatory attribution footer
  ctx.strokeStyle = '#E5E0D8';
  ctx.beginPath();
  ctx.moveTo(72, 1266);
  ctx.lineTo(width - 72, 1266);
  ctx.stroke();

  ctx.fillStyle = '#525866';
  ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('Data powered by CoinGecko API & GeckoTerminal  •  Solana On-Chain Health Checks', 72, 1308);

  return canvas.toDataURL('image/png');
}
