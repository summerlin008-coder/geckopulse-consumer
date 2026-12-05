interface SparklineProps {
  points: number[];
  positive: boolean;
  width?: number;
  height?: number;
}

export function Sparkline({
  points,
  positive,
  width = 104,
  height = 34,
}: SparklineProps) {
  const clean = points.filter((p) => Number.isFinite(p));
  if (clean.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded bg-[#F2EFE9] px-2 text-[11px] font-medium text-[#525866]"
        style={{ width, height }}
      >
        Live pool
      </div>
    );
  }

  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const range = max - min || 1;
  const pad = 3;

  const coords = clean.map((val, idx) => {
    const x = pad + (idx / (clean.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (val - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const stroke = positive ? '#00A86B' : '#D92D20';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(' ')}
      />
    </svg>
  );
}
