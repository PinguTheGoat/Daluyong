import { useId } from 'react';
import type { Language, MarineHourlyPoint, TideExtreme } from '@shared/types';
import { formatLocalizedTime, UI_TEXT } from '../i18n/translations';

interface TideHorizonVisualProps {
  hourlyMarine: MarineHourlyPoint[];
  marineSource: 'direct' | 'nearest_coast' | 'inland_only';
  nextHighTide: TideExtreme | null;
  nextLowTide: TideExtreme | null;
  elevationM: number | null;
  language: Language;
}

export function TideHorizonVisual({
  hourlyMarine,
  marineSource,
  nextHighTide,
  nextLowTide,
  elevationM,
  language,
}: TideHorizonVisualProps) {
  const gradId = useId();
  const t = UI_TEXT[language];

  if (marineSource === 'inland_only') {
    return (
      <div className="mt-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]/60 px-3.5 py-3 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center justify-between">
          <span>{t.inlandOnlyNote}</span>
          {elevationM !== null && (
            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
              {elevationM.toFixed(0)} m ASL
            </span>
          )}
        </div>
      </div>
    );
  }

  const nowPrefix = new Date().toISOString().slice(0, 13);
  const foundIdx = hourlyMarine.findIndex((p) => p.time.slice(0, 13) >= nowPrefix);
  const startIdx = foundIdx >= 0 ? Math.max(0, foundIdx - 2) : 0;
  const nowOffset = foundIdx >= 0 ? foundIdx - startIdx : 0;

  const slice = hourlyMarine
    .slice(startIdx, startIdx + 24)
    .map((p, i) => ({ ...p, idx: i }))
    .filter((p): p is MarineHourlyPoint & { seaLevelMsl: number; idx: number } => p.seaLevelMsl !== null);

  if (slice.length < 4) return null;

  const W = 360;
  const H = 104;
  const padX = 8;
  const padTop = 18;
  const padBot = 16;

  const values = slice.map((p) => p.seaLevelMsl);
  const minVal = Math.min(...values, 0);
  const maxVal = Math.max(...values, 0.2);
  const range = Math.max(0.4, maxVal - minVal);

  const toX = (i: number) => padX + (i / (slice.length - 1)) * (W - padX * 2);
  const toY = (v: number) => padTop + ((maxVal - v) / range) * (H - padTop - padBot);

  const points = slice.map((p, i) => ({ x: toX(i), y: toY(p.seaLevelMsl), v: p.seaLevelMsl, time: p.time }));

  // Build smooth quadratic path
  let linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    const midY = ((prev.y + curr.y) / 2).toFixed(1);
    linePath += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  linePath += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${H} L ${points[0].x.toFixed(1)} ${H} Z`;
  const mslY = toY(0);
  const nowPoint = points[Math.min(points.length - 1, Math.max(0, nowOffset))];

  // Locate peak & trough inside window
  let maxPt = points[0];
  let minPt = points[0];
  for (const pt of points) {
    if (pt.v > maxPt.v) maxPt = pt;
    if (pt.v < minPt.v) minPt = pt;
  }

  return (
    <div className="mt-3">
      <div className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)]/70">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-28 w-full"
          role="img"
          aria-label="24-hour sea level and tide curve"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-solid)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--accent-solid)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Mean Sea Level (0.0m) Datum */}
          {mslY >= padTop - 4 && mslY <= H - padBot + 4 && (
            <>
              <line
                x1={padX}
                y1={mslY}
                x2={W - padX}
                y2={mslY}
                stroke="var(--border-strong)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={W - padX - 2}
                y={mslY - 4}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                0.0m MSL
              </text>
            </>
          )}

          {/* Ocean Fill & Tide Curve */}
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent-solid)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* High Tide Peak Marker */}
          <circle cx={maxPt.x} cy={maxPt.y} r="3" fill="var(--status-watch-solid)" />

          {/* Low Tide Trough Marker */}
          <circle cx={minPt.x} cy={minPt.y} r="3" fill="var(--status-normal-solid)" />

          {/* NOW Vertical Line & Glowing Indicator */}
          <line
            x1={nowPoint.x}
            y1={6}
            x2={nowPoint.x}
            y2={H}
            stroke="var(--text-muted)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <circle cx={nowPoint.x} cy={nowPoint.y} r="6" fill="var(--accent-solid)" fillOpacity="0.25" />
          <circle
            cx={nowPoint.x}
            cy={nowPoint.y}
            r="3.5"
            fill="var(--accent-solid)"
            stroke="var(--surface-canvas)"
            strokeWidth="1.5"
          />
          <text
            x={Math.min(W - 30, Math.max(20, nowPoint.x))}
            y="12"
            textAnchor="middle"
            fill="var(--accent-text)"
            fontSize="8.5"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            NOW
          </text>
        </svg>
      </div>

      {/* High / Low Tide Readout Strip */}
      <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--status-watch-solid)]" aria-hidden="true" />
          <span>{t.nextHighTide}:</span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {nextHighTide
              ? `${formatLocalizedTime(nextHighTide.time, language)} (${nextHighTide.heightM}m)`
              : '—'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--status-normal-solid)]" aria-hidden="true" />
          <span>{t.nextLowTide}:</span>
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {nextLowTide
              ? `${formatLocalizedTime(nextLowTide.time, language)} (${nextLowTide.heightM}m)`
              : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
