import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { GdacsAlert, IocGaugeStation, Language, PagasaFloodSummary } from '@shared/types';
import { UI_TEXT } from '../i18n/translations';

interface PhMonitorsViewProps {
  language: Language;
  gauges: IocGaugeStation[];
  dams: PagasaFloodSummary | null;
  gdacsAlerts: GdacsAlert[];
  loading: boolean;
  onRefresh: () => void;
  onInspectOnMap: (lat: number, lng: number, name: string) => void;
}

export function PhMonitorsView({
  language,
  gauges,
  dams,
  gdacsAlerts,
  loading,
  onRefresh,
  onInspectOnMap,
}: PhMonitorsViewProps) {
  const t = UI_TEXT[language];
  const phAlerts = gdacsAlerts.filter((a) => a.affectsPhilippines);
  const globalAlerts = gdacsAlerts.filter((a) => !a.affectsPhilippines).slice(0, 8);

  return (
    <div className="mx-auto w-full max-w-[1380px] space-y-6 px-4 pt-20 pb-24 sm:px-6 md:pb-12">
      <header className="glass-card flex flex-wrap items-end justify-between gap-4 rounded-[26px] p-5 sm:p-6">
        <div>
          <div className="font-mono-num text-[11px] font-medium uppercase tracking-[0.08em] text-sky-300">
            OFFICIAL TELEMETRY · NAMRIA &amp; DOST-PAGASA
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-[-0.02em] text-white">
            {t.gaugesTitle}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.gaugesSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/14 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t.refreshTelemetry}</span>
        </button>
      </header>

      {/* Physical Tide Gauges Bento */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {gauges.map((g) => (
          <article key={g.code} className="glass-card flex flex-col justify-between rounded-[24px] p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono-num text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                    {g.region} · IOC {g.code.toUpperCase()}
                  </div>
                  <h2 className="font-display mt-0.5 truncate text-base font-bold text-white">
                    {g.name}
                  </h2>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                    g.status === 'online'
                      ? 'border-[var(--status-normal-border)] bg-[var(--status-normal-soft)] text-[var(--status-normal-text)]'
                      : g.status === 'stale'
                        ? 'border-[var(--status-watch-border)] bg-[var(--status-watch-soft)] text-[var(--status-watch-text)]'
                        : 'border-white/12 bg-white/5 text-[var(--text-muted)]'
                  }`}
                >
                  {g.status}
                </span>
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-4">
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">{t.rawLevel}</div>
                  <div className="font-display text-2xl font-bold tabular-nums text-white">
                    {g.latestLevelM !== null ? `${g.latestLevelM.toFixed(2)} m` : '—'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-[var(--text-muted)]">{t.vsMean}</div>
                  <div
                    className={`font-mono-num text-sm font-semibold ${
                      (g.relativeAnomalyM ?? 0) > 0.2 ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {g.relativeAnomalyM !== null
                      ? `${g.relativeAnomalyM >= 0 ? '+' : ''}${g.relativeAnomalyM.toFixed(2)} m`
                      : '—'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-[var(--text-muted)]">{t.rateHr}</div>
                  <div className="font-mono-num text-sm font-semibold text-[var(--text-secondary)]">
                    {g.rateCmPerHr !== null
                      ? `${g.rateCmPerHr >= 0 ? '+' : ''}${g.rateCmPerHr} cm`
                      : '—'}
                  </div>
                </div>
              </div>

              {g.sparkline.length > 2 && (
                <div className="mt-3 h-16 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={g.sparkline}>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#071222',
                          borderColor: 'rgba(255,255,255,0.14)',
                          borderRadius: '10px',
                          fontSize: '11px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="level"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-[var(--text-muted)]">
              <span className="font-mono-num">{g.lastTimestamp ?? 'No signal'}</span>
              <button
                type="button"
                onClick={() => onInspectOnMap(g.latitude, g.longitude, g.name)}
                className="font-medium text-sky-300 hover:underline"
              >
                {t.inspectOnMap} →
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* DOST-PAGASA Dam Water Levels */}
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">{t.damsTitle}</h2>
            <p className="font-mono-num mt-0.5 text-xs text-[var(--text-muted)]">
              {dams?.updatedAtText ?? '…'}
              {dams?.stale ? ' (cached fallback)' : ''}
            </p>
          </div>
          <a
            href={dams?.sourceUrl ?? 'https://bagong.pagasa.dost.gov.ph/flood'}
            target="_blank"
            rel="noreferrer"
            className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-white/14"
          >
            <span>{t.officialPagasa}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div
          className="scroll-contain mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label={t.damsTitle}
        >
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-[0.04em] text-[var(--text-muted)]">
                <th className="py-2.5 pr-3 font-medium">{t.damCol}</th>
                <th className="py-2.5 pr-3 font-medium">{t.obsCol}</th>
                <th className="py-2.5 pr-3 text-right font-medium">{t.rwlCol}</th>
                <th className="py-2.5 pr-3 text-right font-medium">{t.nhwlCol}</th>
                <th className="py-2.5 pr-3 font-medium">{t.capacityCol}</th>
                <th className="py-2.5 pr-3 text-right font-medium">{t.changeCol}</th>
                <th className="py-2.5 pr-3 font-medium">{t.gatesCol}</th>
                <th className="py-2.5 font-medium">{t.statusCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {(dams?.dams ?? []).map((dam) => {
                const fillRatio =
                  dam.rwlM !== null && dam.nhwlM !== null && dam.nhwlM > 0
                    ? Math.min(105, Math.max(15, (dam.rwlM / dam.nhwlM) * 100))
                    : 0;
                return (
                  <tr key={dam.name} className="hover:bg-white/[0.03]">
                    <td className="py-3 pr-3 font-semibold text-white">{dam.name}</td>
                    <td className="font-mono-num py-3 pr-3 text-[var(--text-muted)]">
                      {dam.observationTime}
                    </td>
                    <td className="font-mono-num py-3 pr-3 text-right font-bold text-sky-300">
                      {dam.rwlM !== null ? `${dam.rwlM.toFixed(2)} m` : '—'}
                    </td>
                    <td className="font-mono-num py-3 pr-3 text-right text-[var(--text-secondary)]">
                      {dam.nhwlM !== null ? `${dam.nhwlM.toFixed(2)} m` : '—'}
                    </td>
                    <td className="py-3 pr-3 w-32">
                      {fillRatio > 0 ? (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full rounded-full ${
                              dam.status === 'spilling'
                                ? 'bg-rose-400'
                                : dam.status === 'watch'
                                  ? 'bg-amber-400'
                                  : 'bg-sky-400'
                            }`}
                            style={{ width: `${Math.min(100, fillRatio)}%` }}
                          />
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="font-mono-num py-3 pr-3 text-right">
                      {dam.changeAmountM !== null ? (
                        <span className={dam.changeAmountM > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                          {dam.changeAmountM > 0 ? '+' : ''}
                          {dam.changeAmountM.toFixed(2)} m
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="font-mono-num py-3 pr-3 text-[var(--text-secondary)]">
                      {dam.gatesOpen !== null && dam.gatesOpen > 0
                        ? `${dam.gatesOpen} (${dam.gateMeters ?? '?'}m)`
                        : t.gatesClosed}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          dam.status === 'spilling'
                            ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-[var(--status-danger-text)]'
                            : dam.status === 'watch'
                              ? 'border-[var(--status-watch-border)] bg-[var(--status-watch-soft)] text-[var(--status-watch-text)]'
                              : 'border-[var(--status-normal-border)] bg-[var(--status-normal-soft)] text-[var(--status-normal-text)]'
                        }`}
                      >
                        {dam.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* River Basins & GDACS Alerts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-white">{t.basinsTitle}</h2>
          <div className="mt-3 divide-y divide-white/8">
            {(dams?.basins ?? []).map((b) => (
              <a
                key={b.name}
                href={b.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-2 py-2.5 text-xs hover:bg-white/[0.03]"
              >
                <span className="truncate font-medium text-white">{b.name}</span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    b.isAlert
                      ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-[var(--status-danger-text)]'
                      : 'border-[var(--status-normal-border)] bg-[var(--status-normal-soft)] text-[var(--status-normal-text)]'
                  }`}
                >
                  {b.isAlert ? (
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{b.statusText}</span>
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="glass-card rounded-[26px] p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-white">{t.gdacsTitle}</h2>
          {phAlerts.length > 0 && (
            <div className="mt-3 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-rose-300">
                {t.affectingPh}
              </div>
              {phAlerts.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-2xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {a.eventType === 'TC' ? 'Tropical cyclone' : 'Flood'}: {a.name}
                    </div>
                    <div className="text-[var(--text-secondary)]">{a.severityText || a.country}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectOnMap(a.latitude, a.longitude, a.name)}
                    className="btn-press rounded-full bg-rose-500 px-3 py-1 font-semibold text-white"
                  >
                    {t.viewMap}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-muted)]">
              {t.globalEvents} ({globalAlerts.length})
            </div>
            <div className="divide-y divide-white/8">
              {globalAlerts.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-white">{a.name}</span>{' '}
                    <span className="text-[var(--text-muted)]">• {a.country}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        a.alertLevel === 'Red'
                          ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-[var(--status-danger-text)]'
                          : a.alertLevel === 'Orange'
                            ? 'border-[var(--status-advisory-border)] bg-[var(--status-advisory-soft)] text-[var(--status-advisory-text)]'
                            : 'border-[var(--status-normal-border)] bg-[var(--status-normal-soft)] text-[var(--status-normal-text)]'
                      }`}
                    >
                      {a.alertLevel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectOnMap(a.latitude, a.longitude, a.name)}
                      className="font-medium text-sky-300 hover:underline"
                    >
                      {t.viewMap}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
