import { AlertOctagon, AlertTriangle, CheckCircle2, Eye } from 'lucide-react';
import type { Language, RiskLevel } from '@shared/types';
import { RISK_LABELS, RISK_TOKENS } from '../i18n/translations';

interface StatusBadgeProps {
  level: RiskLevel;
  language: Language;
  score?: number;
  compact?: boolean;
}

export function RiskIcon({ level, className = 'h-3.5 w-3.5' }: { level: RiskLevel; className?: string }) {
  if (level === 'danger') return <AlertOctagon className={className} aria-hidden="true" />;
  if (level === 'advisory') return <AlertTriangle className={className} aria-hidden="true" />;
  if (level === 'watch') return <Eye className={className} aria-hidden="true" />;
  return <CheckCircle2 className={className} aria-hidden="true" />;
}

export function StatusBadge({ level, language, score, compact = false }: StatusBadgeProps) {
  const token = RISK_TOKENS[level];
  const label = RISK_LABELS[language][level];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${token.softBg} ${token.text} ${token.border}`}
    >
      <RiskIcon level={level} className={compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      <span>{label}</span>
      {score !== undefined && (
        <span className="font-mono-num opacity-85">{score}</span>
      )}
    </span>
  );
}
