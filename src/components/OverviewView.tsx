import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BellRing,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  CloudRain,
  Copy,
  ExternalLink,
  Flag,
  Gauge,
  Mountain,
  Waves,
} from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import type {
  CommunityReport,
  EvacuationCenter,
  GdacsAlert,
  IocGaugeStation,
  Language,
  LocationReport,
  PagasaFloodSummary,
  PhHotspotLive,
  RadarMetadata,
  RiskLevel,
} from '@shared/types';
import { RISK_LABELS, RISK_TOKENS, UI_TEXT, formatLocalizedTime } from '../i18n/translations';
import { AnimatedOceanHorizon } from './AnimatedOceanHorizon';
import { MapLibreMap } from './MapLibreMap';
import { StatusBadge } from './StatusBadge';
import { TideHorizonVisual } from './TideHorizonVisual';

interface OverviewViewProps {
  language: Language;
  report: LocationReport | null;
  loading: boolean;
  hotspots: PhHotspotLive[];
  gauges: IocGaugeStation[];
  dams: PagasaFloodSummary | null;
  gdacsAlerts: GdacsAlert[];
  reports: CommunityReport[];
  evacCenters: EvacuationCenter[];
  radar: RadarMetadata | null;
  selectedCoords: { latitude: number; longitude: number; name?: string };
  isSaved: boolean;
  pushEnabled: boolean;
  onSelectPoint: (lat: number, lng: number, name?: string) => void;
  onSaveWatchlist: () => void;
  onOpenSearch: () => void;
  onOpenFullscreenMap: () => void;
  onOpenPhSensors: () => void;
  onOpenReportModal: () => void;
  onEnablePush: () => Promise<void>;
  onSendTestPush: () => Promise<void>;
}

function getHeroHeadline(level: RiskLevel, trend: string, language: Language): string {
  if (language === 'tl') {
    if (level === 'danger') return 'Mataas na Panganib sa Baha';
    if (level === 'advisory') return 'May Babala sa Pagbaha';
    if (level === 'watch') return trend === 'rising' ? 'Tumataas ang Tubig · Mag-ingat' : 'Mag-ingat sa Pagtaas ng Tubig';
    return 'Ligtas at Normal';
  }
  if (level === 'danger') return 'High Flood Danger';
  if (level === 'advisory') return 'Flood Advisory Active';
  if (level === 'watch') return trend === 'rising' ? 'Watch · Rising Tide' : 'Elevated Coastal Watch';
  return 'All Clear · Normal';
}

export function OverviewView({
  language,
  report,
  loading,
  hotspots,
  gauges,
  dams,
  gdacsAlerts,
  reports,
  evacCenters,
  radar,
  selectedCoords,
  isSaved,
  pushEnabled,
  onSelectPoint,
  onSaveWatchlist,
  onOpenSearch,
  onOpenFullscreenMap,
  onOpenPhSensors,
  onOpenReportModal,
  onEnablePush,
  onSendTestPush,
}: OverviewViewProps) {
  const t = UI_TEXT[language];
  const [copied, setCopied] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);

  const rainSparkData = useMemo(() => {
    if (!report) return [];
    const nowPrefix = new Date().toISOString().slice(0, 13);
    const startIdx = Math.max(
      0,
      report.hourlyWeather.findIndex((p) => p.time.slice(0, 13) >= nowPrefix)
    );
    return report.hourlyWeather.slice(startIdx, startIdx + 24).map((p) => ({
      time: p.time.slice(11, 16),
      rain: Number(p.precipitation.toFixed(1)),
    }));
  }, [report]);

  const riverSparkData = useMemo(() => {
    if (!report) return [];
    return report.dailyRiver.map((d) => ({
      date: d.date.slice(5),
      discharge: d.discharge !== null ? Number(d.discharge.toFixed(1)) : 0,
    }));
  }, [report]);

  const handleCopyAlert = async () => {
    if (!report) return;
    const summary = language === 'tl' ? report.risk.summaryTl : report.risk.summaryEn;
    const levelLabel = RISK_LABELS[language][report.risk.level].toUpperCase();
    const lines = [
      `[${levelLabel}] ${report.name} (${report.risk.score}/100)`,
      report.current.seaLevelMsl !== null
        ? `${t.seaLevel}: ${report.current.seaLevelMsl.toFixed(2)} m (${report.risk.tideTrend})`
        : null,
      report.risk.nextHighTide
        ? `${t.nextHighTide}: ${formatLocalizedTime(report.risk.nextHighTide.time, language)} (${report.risk.nextHighTide.heightM} m)`
        : null,
      `${t.rain24h}: ${report.risk.rainNext24hMm} mm • ${t.pressure}: ${report.current.pressureMsl.toFixed(0)} hPa`,
      summary,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  const handlePushClick = async () => {
    setPushFeedback(null);
    try {
      if (pushEnabled) {
        await onSendTestPush();
        setPushFeedback(language === 'tl' ? 'Naipadala ang test alert.' : 'Test alert sent.');
      } else {
        await onEnablePush();
        setPushFeedback(language === 'tl' ? 'Naka-on na ang live alerts.' : 'Live push alerts enabled.');
      }
    } catch (err) {
      setPushFeedback(err instanceof Error ? err.message : 'Unable to update push alerts.');
    }
  };

  const riskLevel: RiskLevel = report?.risk.level ?? 'normal';
  const riskToken = RISK_TOKENS[riskLevel];
  const summary = report
    ? language === 'tl'
      ? report.risk.summaryTl
      : report.risk.summaryEn
    : t.loadingLocation;
  const actions = report
    ? language === 'tl'
      ? report.risk.actionsTl
      : report.risk.actionsEn
    : [];

  const latestRiver = report?.dailyRiver.find((d) => d.discharge !== null);
  const onlineGaugesCount = gauges.filter((g) => g.status === 'online').length;
  const pressurePct = report
    ? Math.min(100, Math.max(8, ((1025 - report.current.pressureMsl) / (1025 - 975)) * 100))
    : 25;

  const elevationMarginM =
    report?.elevationM !== null && report?.elevationM !== undefined && report.risk.nextHighTide
      ? Number((report.elevationM - report.risk.nextHighTide.heightM).toFixed(2))
      : report?.elevationM ?? null;

  return (
    <div className="mx-auto w-full max-w-[1380px] space-y-5 px-4 pt-20 pb-24 sm:px-6 md:pt-20 md:pb-12">
      {/* 1. ATMOSPHERIC HERO BENTO */}
      <section className="glass-card relative overflow-hidden rounded-[28px] p-5 sm:p-8">
        <AnimatedOceanHorizon
          waveHeightM={report?.current.waveHeight ?? null}
          riskLevel={riskLevel}
        />

        <div className="relative z-10">
          {/* Top Bar inside Hero: Location Switcher + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSearch}
                className="btn-press inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-white/14"
              >
                <span>{report?.name ?? selectedCoords.name ?? 'Select location'}</span>
                <ChevronDown className="h-4 w-4 text-sky-300" aria-hidden="true" />
              </button>

              {report && (
                <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                  {report.latitude.toFixed(3)}°, {report.longitude.toFixed(3)}° · {report.timezone}
                </span>
              )}

              {loading && (
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-sky-300 border-t-transparent"
                  aria-label="Refreshing"
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSaveWatchlist}
                aria-pressed={isSaved}
                className={`btn-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  isSaved
                    ? 'border-sky-400/50 bg-sky-400/20 text-sky-200'
                    : 'border-white/15 bg-white/6 text-[var(--text-secondary)] hover:bg-white/12 hover:text-white'
                }`}
              >
                {isSaved ? (
                  <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isSaved ? t.savedWatchlist : t.saveWatchlist}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyAlert}
                className="btn-press inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/12 hover:text-white"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {copied ? (
                    <motion.span
                      key="check"
                      initial={{ scale: 0.25, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.25, opacity: 0 }}
                      transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ scale: 0.25, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.25, opacity: 0 }}
                      transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </motion.span>
                  )}
                </AnimatePresence>
                <span>{copied ? t.copied : t.copyAlert}</span>
              </button>
            </div>
          </div>

          <div role="status" className="sr-only">
            {copied ? t.copiedAnnouncement : ''}
          </div>

          {/* Hero Split: Human-First Safety Headline + Sculptural Sea-Level Number */}
          <div className="mt-7 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-2.5">
                {report && (
                  <StatusBadge
                    level={report.risk.level}
                    language={language}
                    score={report.risk.score}
                  />
                )}
                {report?.marineSource === 'nearest_coast' && (
                  <span className="rounded-full border border-white/12 bg-white/6 px-2.5 py-0.5 text-[11px] text-sky-200">
                    {t.nearestCoastNote} ({report.marineDistanceKm} km)
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl text-balance">
                {report
                  ? getHeroHeadline(report.risk.level, report.risk.tideTrend, language)
                  : t.loadingLocation}
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-[15px] text-pretty">
                {summary}
              </p>
            </div>

            <div className="shrink-0 lg:text-right">
              <div className="text-xs font-medium text-[var(--text-muted)]">{t.seaLevel}</div>
              <div className="mt-1 flex items-baseline gap-2.5 lg:justify-end">
                <span className="font-display text-5xl font-bold tracking-[-0.03em] tabular-nums text-white sm:text-6xl">
                  {report?.current.seaLevelMsl !== null && report?.current.seaLevelMsl !== undefined
                    ? `${report.current.seaLevelMsl >= 0 ? '+' : ''}${report.current.seaLevelMsl.toFixed(2)} m`
                    : '—'}
                </span>
                {report?.risk.tideTrend === 'rising' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.rising}
                  </span>
                )}
                {report?.risk.tideTrend === 'falling' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                    <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.falling}
                  </span>
                )}
              </div>
              {report?.risk.nextHighTide && (
                <div className="font-mono-num mt-2 text-xs text-[var(--text-secondary)]">
                  {t.nextHighTide}:{' '}
                  <strong className="text-white">
                    {formatLocalizedTime(report.risk.nextHighTide.time, language)} (
                    {report.risk.nextHighTide.heightM} m)
                  </strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. MAIN BENTO GRID: 3D SATELLITE MAP + TIDE ARC & ACTIONS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 3D Satellite Map Card (7 cols) */}
        <div className="glass-card overflow-hidden rounded-[26px] lg:col-span-7 min-h-[380px] h-[420px]">
          <MapLibreMap
            mode="preview"
            language={language}
            hotspots={hotspots}
            gauges={gauges}
            gdacsAlerts={gdacsAlerts}
            reports={reports}
            evacCenters={evacCenters}
            radar={radar}
            selectedCoords={selectedCoords}
            locationReport={report}
            isSaved={isSaved}
            onSelectPoint={onSelectPoint}
            onExpandFullscreen={onOpenFullscreenMap}
          />
        </div>

        {/* 24h Tide Arc & What To Do Now (5 cols) */}
        <div className="glass-card flex flex-col justify-between rounded-[26px] p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                {language === 'tl' ? '24-Oras na Tide Horizon' : '24-Hour Tide Horizon'}
              </h2>
              <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {report ? `${report.risk.score}/100` : '—'}
              </span>
            </div>

            {report && (
              <TideHorizonVisual
                hourlyMarine={report.hourlyMarine}
                marineSource={report.marineSource}
                nextHighTide={report.risk.nextHighTide}
                nextLowTide={report.risk.nextLowTide}
                elevationM={report.elevationM}
                language={language}
              />
            )}

            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
                {t.recommendedActions}
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {actions.map((act, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-bold ${riskToken.softBg} ${riskToken.text}`}
                    >
                      {idx + 1}
                    </span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onOpenReportModal}
              className="btn-press inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] px-4 py-2.5 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-solid-hover)]"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.reportFloodHere}</span>
            </button>

            {report?.isPhilippines && (
              <a
                href="https://noah.up.edu.ph/"
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-white/10 hover:text-white"
              >
                <span>{t.openNoah}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 3. FOUR VISUAL METRIC BENTO CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Rain Next 24h */}
        <article className="glass-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>{t.rain24h}</span>
              <CloudRain className="h-4 w-4 text-sky-300" aria-hidden="true" />
            </div>
            <div className="font-display mt-2 text-3xl font-bold tabular-nums text-white">
              {report ? `${report.risk.rainNext24hMm} mm` : '—'}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {report
                ? `${language === 'tl' ? 'Susunod na 6h' : 'Next 6h'}: ${report.risk.rainNext6hMm} mm`
                : '…'}
            </p>
          </div>
          <div className="mt-3 h-16 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rainSparkData}>
                <XAxis dataKey="time" hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#071222',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: '10px',
                    fontSize: '11px',
                  }}
                />
                <Bar dataKey="rain" name="mm/h" fill="#38bdf8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Waves & Barometric Pressure */}
        <article className="glass-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>{t.waveHeight} &amp; {t.pressure}</span>
              <Gauge className="h-4 w-4 text-sky-300" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-display text-3xl font-bold tabular-nums text-white">
                {report?.current.waveHeight !== null && report?.current.waveHeight !== undefined
                  ? `${report.current.waveHeight.toFixed(2)} m`
                  : '—'}
              </span>
              <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                {report ? `${report.current.pressureMsl.toFixed(0)} hPa` : ''}
              </span>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
              <span>Normal (1013 hPa)</span>
              <span>Storm Surge (&lt;995)</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400"
                style={{ width: `${pressurePct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              {language === 'tl' ? 'Bugso ng hangin' : 'Wind gusts'}:{' '}
              <span className="font-mono-num text-white">
                {report ? `${report.current.windGusts.toFixed(0)} km/h` : '—'}
              </span>
            </p>
          </div>
        </article>

        {/* River Flow */}
        <article className="glass-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>{t.riverFlow}</span>
              <Waves className="h-4 w-4 text-sky-300" aria-hidden="true" />
            </div>
            <div className="font-display mt-2 text-3xl font-bold tabular-nums text-white">
              {latestRiver?.discharge !== null && latestRiver?.discharge !== undefined
                ? `${latestRiver.discharge.toFixed(1)} m³/s`
                : '—'}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {report?.risk.riverRatio
                ? `${report.risk.riverRatio}x ${language === 'tl' ? 'ng normal' : 'of normal flow'}`
                : 'Copernicus GloFAS'}
            </p>
          </div>
          <div className="mt-3 h-16 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={riverSparkData}>
                <XAxis dataKey="date" hide />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#071222',
                    borderColor: 'rgba(255,255,255,0.14)',
                    borderRadius: '10px',
                    fontSize: '11px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="discharge"
                  name="m³/s"
                  stroke="#38bdf8"
                  fill="rgba(56,189,248,0.22)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Ground Elevation Margin */}
        <article className="glass-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>{t.elevation}</span>
              <Mountain className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            </div>
            <div className="font-display mt-2 text-3xl font-bold tabular-nums text-white">
              {report?.elevationM !== null && report?.elevationM !== undefined
                ? `${report.elevationM.toFixed(0)} m`
                : '—'}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {language === 'tl' ? 'Taas mula sa mean sea level' : 'Above mean sea level'}
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">
                {language === 'tl' ? 'Margin sa High Tide' : 'High Tide Buffer'}
              </span>
              <span className="font-mono-num font-bold text-white">
                {elevationMarginM !== null ? `${elevationMarginM > 0 ? '+' : ''}${elevationMarginM} m` : '—'}
              </span>
            </div>
          </div>
        </article>
      </div>

      {/* 4. PHILIPPINES LIVE PULSE & OFFICIAL SNAPSHOT */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Horizontal PH Hotspots Strip (8 cols) */}
        <section className="glass-card rounded-[26px] p-5 lg:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {t.hotspotsPanelTitle}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {language === 'tl'
                  ? 'Pumindot ng lugar para makita ang live tide at panganib ng baha'
                  : 'Select any Philippine hotspot to inspect live tide and compound risk'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFullscreenMap}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-sky-200"
            >
              <span>{language === 'tl' ? 'Tingnan sa Mapa' : 'Explore all'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="scroll-contain mt-4 flex gap-3 overflow-x-auto pb-2">
            {hotspots.map((spot) => {
              const isCurrent =
                Math.abs(spot.latitude - selectedCoords.latitude) < 0.02 &&
                Math.abs(spot.longitude - selectedCoords.longitude) < 0.02;
              const token = RISK_TOKENS[spot.risk.level];
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => onSelectPoint(spot.latitude, spot.longitude, spot.name)}
                  className={`btn-press flex w-48 shrink-0 flex-col justify-between rounded-2xl border p-3.5 text-left ${
                    isCurrent
                      ? 'border-sky-400/55 bg-sky-400/15'
                      : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: token.hex }}
                        aria-hidden="true"
                      />
                      <span className={`font-mono-num text-[10px] font-bold uppercase ${token.text}`}>
                        {RISK_LABELS[language][spot.risk.level]}
                      </span>
                    </div>
                    <div className="mt-2 truncate text-xs font-semibold text-white">
                      {spot.name}
                    </div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">
                      {spot.region}
                    </div>
                  </div>
                  <div className="font-mono-num mt-3 flex items-baseline justify-between text-xs">
                    <span className="font-bold text-white">
                      {spot.seaLevelMsl !== null ? `${spot.seaLevelMsl.toFixed(2)} m` : '—'}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {spot.rainNext24hMm}mm
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Official PH Snapshot + Push Alerts (4 cols) */}
        <section className="glass-card flex flex-col justify-between rounded-[26px] p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                {language === 'tl' ? 'Opisyal na Monitor sa PH' : 'Official PH Snapshot'}
              </h2>
              <button
                type="button"
                onClick={onOpenPhSensors}
                className="text-xs font-semibold text-sky-300 hover:underline"
              >
                {language === 'tl' ? 'Lahat →' : 'All →'}
              </button>
            </div>

            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
                <span className="text-[var(--text-secondary)]">NAMRIA / IOC Tide Gauges</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  {onlineGaugesCount}/{gauges.length} Online
                </span>
              </div>
              {(dams?.dams ?? []).slice(0, 3).map((dam) => (
                <div
                  key={dam.name}
                  className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2"
                >
                  <span className="font-medium text-white">{dam.name} Dam</span>
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {dam.rwlM !== null ? `${dam.rwlM.toFixed(2)} m` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handlePushClick}
              className={`btn-press flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                pushEnabled
                  ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                  : 'border-white/15 bg-white/8 text-white hover:bg-white/14'
              }`}
            >
              {pushEnabled ? (
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Bell className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              )}
              <span>{pushEnabled ? t.sendTestAlert : t.enablePush}</span>
            </button>
            {pushFeedback && (
              <p role="status" className="mt-1.5 text-center text-[11px] text-sky-200">
                {pushFeedback}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
