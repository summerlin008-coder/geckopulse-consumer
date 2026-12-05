import { useId } from 'react';
import { computeSeriesReturnPct, formatSignedPct } from '../engine/formatters';

interface SparklineProps {
  points: number[];
  positive24h: boolean;
  width?: number;
  height?: number;
  showWindowLabel?: boolean;
}

export function Sparkline({
  points,
  positive24h,
  width = 108,
  height = 30,
  showWindowLabel = true,
}: SparklineProps) {
  const gradId = useId();
  const clean = points.filter((p) => Number.isFinite(p));
  const seriesReturn = computeSeriesReturnPct(clean);

  if (clean.length < 2) {
    return null;
  }

  const seriesPositive = seriesReturn !== null ? seriesReturn >= 0 : positive24h;
  const stroke = seriesPositive ? '#00A86B' : '#D92D20';

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;
  const padX = 3;
  const padY = 4;

  const coords = clean.map((val, idx) => {
    const x = padX + (idx / (clean.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (val - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `M ${first.x.toFixed(1)},${height} L ${coords
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' L ')} L ${last.x.toFixed(1)},${height} Z`;

  return (
    <div className="flex flex-col items-end gap-0.5">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className="shrink-0 overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.18" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />
        <circle cx={last.x} cy={last.y} r="2.75" fill={stroke} />
      </svg>
      {showWindowLabel && seriesReturn !== null && (
        <span className="font-mono-num text-[10px] font-medium text-[#525866]">
          7d{' '}
          <span className={seriesPositive ? 'text-[#047857]' : 'text-[#B42318]'}>
            {formatSignedPct(seriesReturn)}
          </span>
        </span>
      )}
    </div>
  );
}
