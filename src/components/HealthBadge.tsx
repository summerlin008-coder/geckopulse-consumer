import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { HealthTier } from '../engine/types';

interface HealthBadgeProps {
  tier: HealthTier;
  label: string;
  score?: number | null;
  compact?: boolean;
}

export function HealthBadge({ tier, label, score, compact = false }: HealthBadgeProps) {
  const styles =
    tier === 'green'
      ? 'bg-[#DCFCE7] text-[#047857] border-[#BBF7D0]'
      : tier === 'amber'
        ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]'
        : tier === 'red'
          ? 'bg-[#FEE4E2] text-[#B42318] border-[#FECACA]'
          : 'bg-[#F2EFE9] text-[#525866] border-[#E5E0D8]';

  const Icon =
    tier === 'green'
      ? CheckCircle2
      : tier === 'amber'
        ? AlertTriangle
        : tier === 'red'
          ? ShieldAlert
          : Info;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
      {!compact && score !== null && score !== undefined && (
        <span className="font-mono-num opacity-85">{score}</span>
      )}
    </span>
  );
}
