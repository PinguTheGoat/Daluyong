import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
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
import { BRAND } from './config/brand';
import { CommunityView } from './components/CommunityView';
import { FloatingNav, type AppTab } from './components/FloatingNav';
import { MapLibreMap } from './components/MapLibreMap';
import { OverviewView } from './components/OverviewView';
import { PhMonitorsView } from './components/PhMonitorsView';
import { PrepHubView } from './components/PrepHubView';
import { ReportFloodModal } from './components/ReportFloodModal';
import { SpotlightSearch } from './components/SpotlightSearch';
import { useWatchlist } from './hooks/useWatchlist';
import { UI_TEXT } from './i18n/translations';
import { api } from './services/api';

const DEFAULT_SPOT = {
  name: 'Navotas / Manila Bay',
  latitude: 14.6667,
  longitude: 120.9417,
};

const ATMO_BG: Record<RiskLevel, string> = {
  normal: 'var(--atmo-glow-normal)',
  watch: 'var(--atmo-glow-watch)',
  advisory: 'var(--atmo-glow-advisory)',
  danger: 'var(--atmo-glow-danger)',
};

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [language, setLanguage] = useState<Language>('en');
  const [searchOpen, setSearchOpen] = useState(false);

  const [selectedCoords, setSelectedCoords] = useState<{
    latitude: number;
    longitude: number;
    name?: string;
  }>(DEFAULT_SPOT);
  const [locationReport, setLocationReport] = useState<LocationReport | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);

  const [hotspots, setHotspots] = useState<PhHotspotLive[]>([]);
  const [gauges, setGauges] = useState<IocGaugeStation[]>([]);
  const [dams, setDams] = useState<PagasaFloodSummary | null>(null);
  const [gdacsAlerts, setGdacsAlerts] = useState<GdacsAlert[]>([]);
  const [radar, setRadar] = useState<RadarMetadata | null>(null);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [evacCenters, setEvacCenters] = useState<EvacuationCenter[]>([]);
  const [phLoading, setPhLoading] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);

  const watchlist = useWatchlist();

  // Global Cmd/Ctrl+K shortcut for Spotlight Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    const t = UI_TEXT[language];
    const tabTitle =
      activeTab === 'overview'
        ? language === 'tl'
          ? 'Buod'
          : 'Overview'
        : activeTab === 'map'
          ? language === 'tl'
            ? '3D Mapa'
            : '3D Map'
          : activeTab === 'ph'
            ? 'PH Sensors'
            : activeTab === 'community'
              ? t.navCommunity
              : t.navPrep;
    document.title = `${tabTitle} — ${BRAND.name}`;
  }, [activeTab, language]);

  const loadLocation = useCallback(async (lat: number, lng: number, name?: string) => {
    setSelectedCoords({ latitude: lat, longitude: lng, name });
    setLocationLoading(true);
    try {
      const data = await api.getLocation(lat, lng, name);
      setLocationReport(data);
    } catch {
      // keep previous report if transient error
    } finally {
      setLocationLoading(false);
    }
  }, []);

  const loadCommunityData = useCallback(async () => {
    try {
      const [rep, evac] = await Promise.all([api.getReports(), api.getEvacuationCenters()]);
      setReports(rep);
      setEvacCenters(evac);
    } catch {
      // ignore
    }
  }, []);

  const loadPhAndGlobalFeeds = useCallback(async () => {
    setPhLoading(true);
    try {
      const [spots, g, d, gdacs, rad] = await Promise.allSettled([
        api.getPhHotspots(),
        api.getPhGauges(),
        api.getPhDams(),
        api.getGdacsAlerts(),
        api.getRadarFrames(),
      ]);
      if (spots.status === 'fulfilled') setHotspots(spots.value);
      if (g.status === 'fulfilled') setGauges(g.value);
      if (d.status === 'fulfilled') setDams(d.value);
      if (gdacs.status === 'fulfilled') setGdacsAlerts(gdacs.value);
      if (rad.status === 'fulfilled') setRadar(rad.value);
    } finally {
      setPhLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLocation(DEFAULT_SPOT.latitude, DEFAULT_SPOT.longitude, DEFAULT_SPOT.name);
    void loadPhAndGlobalFeeds();
    void loadCommunityData();

    const interval = setInterval(() => {
      void loadPhAndGlobalFeeds();
      void loadCommunityData();
    }, 10 * 60 * 1000);

    return () => clearInterval(interval);
  }, [loadLocation, loadPhAndGlobalFeeds, loadCommunityData]);

  const handleInspectOnMap = (lat: number, lng: number, name?: string) => {
    setActiveTab('map');
    void loadLocation(lat, lng, name);
  };

  const riskLevel: RiskLevel = locationReport?.risk.level ?? 'normal';
  const isSaved = watchlist.isSaved(selectedCoords.latitude, selectedCoords.longitude);
  const saveCurrent = () =>
    watchlist.addLocation(
      locationReport?.name || selectedCoords.name || 'Saved location',
      selectedCoords.latitude,
      selectedCoords.longitude
    );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative min-h-dvh text-[var(--text-primary)] ${
          activeTab === 'map' ? 'h-dvh overflow-hidden' : ''
        }`}
        style={{ backgroundImage: activeTab === 'map' ? undefined : ATMO_BG[riskLevel] }}
      >
        <FloatingNav
          activeTab={activeTab}
          onTabChange={setActiveTab}
          language={language}
          onToggleLanguage={() => setLanguage((l) => (l === 'en' ? 'tl' : 'en'))}
          onOpenSearch={() => setSearchOpen(true)}
          reportsCount={reports.length}
        />

        <main id="main-content" tabIndex={-1} className="h-full focus:outline-none">
          {activeTab === 'overview' && (
            <OverviewView
              language={language}
              report={locationReport}
              loading={locationLoading}
              hotspots={hotspots}
              gauges={gauges}
              dams={dams}
              gdacsAlerts={gdacsAlerts}
              reports={reports}
              evacCenters={evacCenters}
              radar={radar}
              selectedCoords={selectedCoords}
              isSaved={isSaved}
              pushEnabled={watchlist.pushEnabled}
              onSelectPoint={(lat, lng, name) => void loadLocation(lat, lng, name)}
              onSaveWatchlist={saveCurrent}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenFullscreenMap={() => setActiveTab('map')}
              onOpenPhSensors={() => setActiveTab('ph')}
              onOpenReportModal={() => setReportModalOpen(true)}
              onEnablePush={watchlist.enablePushAlerts}
              onSendTestPush={watchlist.sendTestPush}
            />
          )}

          {activeTab === 'map' && (
            <div className="h-dvh w-full">
              <MapLibreMap
                mode="fullscreen"
                language={language}
                hotspots={hotspots}
                gauges={gauges}
                gdacsAlerts={gdacsAlerts}
                reports={reports}
                evacCenters={evacCenters}
                radar={radar}
                selectedCoords={selectedCoords}
                locationReport={locationReport}
                isSaved={isSaved}
                onSelectPoint={(lat, lng, name) => void loadLocation(lat, lng, name)}
                onOpenOverview={() => setActiveTab('overview')}
                onSaveWatchlist={saveCurrent}
                onOpenReportModal={() => setReportModalOpen(true)}
              />
            </div>
          )}

          {activeTab === 'ph' && (
            <PhMonitorsView
              language={language}
              gauges={gauges}
              dams={dams}
              gdacsAlerts={gdacsAlerts}
              loading={phLoading}
              onRefresh={() => void loadPhAndGlobalFeeds()}
              onInspectOnMap={handleInspectOnMap}
            />
          )}

          {activeTab === 'community' && (
            <CommunityView
              language={language}
              reports={reports}
              evacCenters={evacCenters}
              onRefresh={() => void loadCommunityData()}
              onOpenReportModal={() => setReportModalOpen(true)}
              onInspectOnMap={handleInspectOnMap}
            />
          )}

          {activeTab === 'prep' && <PrepHubView language={language} />}
        </main>

        <SpotlightSearch
          open={searchOpen}
          language={language}
          hotspots={hotspots}
          watchlist={watchlist.items}
          onClose={() => setSearchOpen(false)}
          onSelectLocation={(lat, lng, name) => void loadLocation(lat, lng, name)}
          onRemoveWatchlist={watchlist.removeLocation}
        />

        {reportModalOpen && (
          <ReportFloodModal
            language={language}
            initialLocation={{
              name: locationReport?.name || selectedCoords.name || 'Selected location',
              latitude: selectedCoords.latitude,
              longitude: selectedCoords.longitude,
            }}
            onClose={() => setReportModalOpen(false)}
            onSubmitted={() => void loadCommunityData()}
          />
        )}
      </div>
    </MotionConfig>
  );
}
