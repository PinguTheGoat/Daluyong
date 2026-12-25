import { useState } from 'react';
import { CheckCircle2, Flag, MapPin, ThumbsUp } from 'lucide-react';
import type {
  CommunityReport,
  EvacuationCenter,
  EvacuationStatus,
  Language,
} from '@shared/types';
import { CATEGORY_LABELS, SEVERITY_LABELS, UI_TEXT } from '../i18n/translations';
import { api } from '../services/api';

interface CommunityViewProps {
  language: Language;
  reports: CommunityReport[];
  evacCenters: EvacuationCenter[];
  onRefresh: () => void;
  onOpenReportModal: () => void;
  onInspectOnMap: (lat: number, lng: number, name: string) => void;
}

export function CommunityView({
  language,
  reports,
  evacCenters,
  onRefresh,
  onOpenReportModal,
  onInspectOnMap,
}: CommunityViewProps) {
  const t = UI_TEXT[language];
  const [regionFilter, setRegionFilter] = useState('All');

  const regions = ['All', ...Array.from(new Set(evacCenters.map((c) => c.region)))];
  const filteredCenters =
    regionFilter === 'All' ? evacCenters : evacCenters.filter((c) => c.region === regionFilter);

  const handleVerify = async (id: number) => {
    await api.verifyReport(id);
    onRefresh();
  };

  const handleResolve = async (id: number) => {
    await api.resolveReport(id);
    onRefresh();
  };

  const handleEvacStatus = async (id: number, status: EvacuationStatus) => {
    await api.updateEvacuationStatus(id, status);
    onRefresh();
  };

  return (
    <div className="mx-auto w-full max-w-[1380px] space-y-6 px-4 pt-20 pb-24 sm:px-6 md:pb-12">
      <header className="glass-card flex flex-wrap items-end justify-between gap-4 rounded-[26px] p-5 sm:p-6">
        <div>
          <div className="font-mono-num text-[11px] font-medium uppercase tracking-[0.08em] text-sky-300">
            FIELD REPORTS · EVACUATION DIRECTORY
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-[-0.02em] text-white">
            {t.communityTitle}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.communitySubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="btn-press inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-solid)] px-4 py-2 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-solid-hover)]"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.reportBtn}</span>
        </button>
      </header>

      {/* Live Community Reports */}
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <h2 className="font-display text-base font-bold text-white">
          {t.activeReports} (<span className="font-mono-num">{reports.length}</span>)
        </h2>

        {reports.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/8 bg-white/[0.02] py-10 text-center">
            <p className="text-sm font-semibold text-white">{t.noReportsTitle}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{t.noReportsBody}</p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((r) => (
              <article
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{r.locationName}</h3>
                    <span className="shrink-0 rounded-full border border-[var(--status-watch-border)] bg-[var(--status-watch-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--status-watch-text)]">
                      {SEVERITY_LABELS[language][r.severity] ?? r.severity}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {CATEGORY_LABELS[language][r.category] ?? r.category} • {r.reporterName}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {r.description}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerify(r.id)}
                      className="btn-press inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 font-medium text-white hover:bg-white/10"
                    >
                      <ThumbsUp className="h-3 w-3 text-sky-300" aria-hidden="true" />
                      <span>
                        {t.confirmReport} (<span className="font-mono-num">{r.confirmations}</span>)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(r.id)}
                      className="btn-press inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-1 font-medium text-emerald-200"
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>{t.markSubsided}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectOnMap(r.latitude, r.longitude, r.locationName)}
                    className="inline-flex items-center gap-1 font-medium text-sky-300 hover:underline"
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    <span>{t.viewMap}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Evacuation Centers */}
      <section className="glass-card rounded-[26px] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-white">{t.evacTitle}</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="evac-region-filter" className="sr-only">
              Filter by region
            </label>
            <select
              id="evac-region-filter"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#071222] px-3 py-1.5 text-base sm:text-xs text-white"
            >
              {regions.map((reg) => (
                <option key={reg} value={reg}>
                  {reg === 'All' ? t.allRegions : reg}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCenters.map((c) => (
            <article
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-white">{c.name}</h3>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      c.status === 'open'
                        ? 'border-[var(--status-normal-border)] bg-[var(--status-normal-soft)] text-[var(--status-normal-text)]'
                        : c.status === 'standby'
                          ? 'border-[var(--status-watch-border)] bg-[var(--status-watch-soft)] text-[var(--status-watch-text)]'
                          : 'border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-[var(--status-danger-text)]'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="mt-0.5 text-[var(--text-muted)]">
                  {c.city} · {c.region}
                </p>
                <p className="mt-2 text-[var(--text-secondary)]">
                  {t.capacityLabel}:{' '}
                  <strong className="font-mono-num text-white">{c.capacity}</strong>{' '}
                  {c.contact ? `· ${c.contact}` : ''}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
                <div className="flex items-center gap-1" role="group" aria-label={`Set status for ${c.name}`}>
                  {(['open', 'standby', 'full'] as EvacuationStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={c.status === st}
                      onClick={() => handleEvacStatus(c.id, st)}
                      className={`btn-press rounded px-1.5 py-0.5 text-[10px] uppercase ${
                        c.status === st
                          ? 'bg-sky-400/20 font-bold text-sky-200'
                          : 'text-[var(--text-muted)] hover:bg-white/10'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onInspectOnMap(c.latitude, c.longitude, c.name)}
                  className="font-medium text-sky-300 hover:underline"
                >
                  {t.viewMap} →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
