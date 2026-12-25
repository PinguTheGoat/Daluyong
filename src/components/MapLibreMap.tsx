import { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type {
  GeoJSONSource,
  Map as MapLibreInstance,
  MapMouseEvent,
  Marker,
  RasterTileSource,
} from 'maplibre-gl';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  Bookmark,
  BookmarkCheck,
  Compass,
  Flag,
  Layers,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  CommunityReport,
  EvacuationCenter,
  GdacsAlert,
  IocGaugeStation,
  Language,
  LocationReport,
  PhHotspotLive,
  RadarMetadata,
} from '@shared/types';
import { RISK_TOKENS, UI_TEXT } from '../i18n/translations';
import { StatusBadge } from './StatusBadge';

type BasemapStyle = 'satellite' | 'ocean' | 'dark';

interface MapLibreMapProps {
  mode: 'preview' | 'fullscreen';
  language: Language;
  hotspots: PhHotspotLive[];
  gauges: IocGaugeStation[];
  gdacsAlerts: GdacsAlert[];
  reports: CommunityReport[];
  evacCenters: EvacuationCenter[];
  radar: RadarMetadata | null;
  selectedCoords: { latitude: number; longitude: number; name?: string };
  locationReport: LocationReport | null;
  isSaved: boolean;
  onSelectPoint: (lat: number, lng: number, name?: string) => void;
  onExpandFullscreen?: () => void;
  onOpenOverview?: () => void;
  onSaveWatchlist?: () => void;
  onOpenReportModal?: () => void;
}

const ESRI_BASEMAPS: Record<BasemapStyle, string> = {
  satellite:
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  ocean:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
  dark:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
};

const ESRI_LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

export function MapLibreMap({
  mode,
  language,
  hotspots,
  gauges,
  gdacsAlerts,
  reports,
  evacCenters,
  radar,
  selectedCoords,
  locationReport,
  isSaved,
  onSelectPoint,
  onExpandFullscreen,
  onOpenOverview,
  onSaveWatchlist,
  onOpenReportModal,
}: MapLibreMapProps) {
  const t = UI_TEXT[language];
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreInstance | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const mapLoadedRef = useRef(false);
  const onSelectRef = useRef(onSelectPoint);
  onSelectRef.current = onSelectPoint;

  const [basemap, setBasemap] = useState<BasemapStyle>('satellite');
  const [is3D, setIs3D] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);

  const [showRadar, setShowRadar] = useState(true);
  const [radarPlaying, setRadarPlaying] = useState(false);
  const [radarIndex, setRadarIndex] = useState(0);
  const [showHotspots, setShowHotspots] = useState(true);
  const [showGauges, setShowGauges] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [showEvac, setShowEvac] = useState(true);
  const [showGdacs, setShowGdacs] = useState(true);

  const radarFrames = radar?.past ?? [];
  useEffect(() => {
    if (radarFrames.length > 0) {
      setRadarIndex(radarFrames.length - 1);
    }
  }, [radarFrames.length]);

  useEffect(() => {
    if (!showRadar || !radarPlaying || radarFrames.length < 2) return;
    const timer = setInterval(() => {
      setRadarIndex((prev) => (prev + 1) % radarFrames.length);
    }, 700);
    return () => clearInterval(timer);
  }, [showRadar, radarPlaying, radarFrames.length]);

  const activeRadarFrame = radarFrames[radarIndex];
  const radarTileUrl = useMemo(() => {
    if (!showRadar || !radar?.host || !activeRadarFrame) return null;
    return `${radar.host}${activeRadarFrame.path}/256/{z}/{x}/{y}/2/1_1.png`;
  }, [showRadar, radar?.host, activeRadarFrame]);

  // Initialize MapLibre GL WebGL instance
  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [selectedCoords.longitude, selectedCoords.latitude],
      zoom: mode === 'preview' ? 8.2 : 6.2,
      pitch: 45,
      bearing: -6,
      maxPitch: 65,
      attributionControl: false,
      style: {
        version: 8,
        sources: {
          basemap: {
            type: 'raster',
            tiles: [ESRI_BASEMAPS.satellite],
            tileSize: 256,
            maxzoom: 18,
            attribution: 'Tiles &copy; Esri',
          },
          labels: {
            type: 'raster',
            tiles: [ESRI_LABELS_URL],
            tileSize: 256,
            maxzoom: 18,
          },
          hotspots: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          gauges: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          reports: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          evac: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          gdacs: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
        },
        layers: [
          {
            id: 'basemap-layer',
            type: 'raster',
            source: 'basemap',
          },
          {
            id: 'labels-layer',
            type: 'raster',
            source: 'labels',
            paint: { 'raster-opacity': 0.92 },
          },
          {
            id: 'gdacs-layer',
            type: 'circle',
            source: 'gdacs',
            paint: {
              'circle-radius': 11,
              'circle-color': 'rgba(239, 68, 68, 0.22)',
              'circle-stroke-width': 2,
              'circle-stroke-color': ['get', 'color'],
            },
          },
          {
            id: 'evac-layer',
            type: 'circle',
            source: 'evac',
            paint: {
              'circle-radius': 5.5,
              'circle-color': '#10b981',
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#04101f',
            },
          },
          {
            id: 'gauges-layer',
            type: 'circle',
            source: 'gauges',
            paint: {
              'circle-radius': 5.5,
              'circle-color': '#38bdf8',
              'circle-stroke-width': 1.5,
              'circle-stroke-color': '#04101f',
            },
          },
          {
            id: 'hotspots-glow-layer',
            type: 'circle',
            source: 'hotspots',
            paint: {
              'circle-radius': 14,
              'circle-color': ['get', 'color'],
              'circle-opacity': 0.24,
              'circle-blur': 0.6,
            },
          },
          {
            id: 'hotspots-layer',
            type: 'circle',
            source: 'hotspots',
            paint: {
              'circle-radius': 6.5,
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#04101f',
            },
          },
          {
            id: 'reports-layer',
            type: 'circle',
            source: 'reports',
            paint: {
              'circle-radius': 7,
              'circle-color': '#f59e0b',
              'circle-stroke-width': 2,
              'circle-stroke-color': '#04101f',
            },
          },
        ],
      },
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    // Glowing HTML Beacon Marker for selected coordinates
    const el = document.createElement('div');
    el.className = 'relative flex items-center justify-center pointer-events-none';
    el.innerHTML = `
      <span class="beacon-pulse absolute h-8 w-8 rounded-full bg-sky-400/35"></span>
      <span class="relative h-3.5 w-3.5 rounded-full bg-sky-300 ring-2 ring-slate-950 shadow-[0_0_14px_#38bdf8]"></span>
    `;
    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([selectedCoords.longitude, selectedCoords.latitude])
      .addTo(map);
    markerRef.current = marker;

    map.on('load', () => {
      mapLoadedRef.current = true;
    });

    map.on('click', (e: MapMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, {
        layers: ['hotspots-layer', 'gauges-layer', 'reports-layer', 'evac-layer', 'gdacs-layer'],
      });
      if (features.length > 0) {
        const f = features[0];
        const coords = (f.geometry as GeoJSON.Point).coordinates;
        const name = f.properties?.name ? String(f.properties.name) : undefined;
        onSelectRef.current(coords[1], coords[0], name);
        return;
      }
      onSelectRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    // Pointer cursor on interactive layers
    const interactiveLayers = [
      'hotspots-layer',
      'gauges-layer',
      'reports-layer',
      'evac-layer',
      'gdacs-layer',
    ];
    for (const layerId of interactiveLayers) {
      map.on('mouseenter', layerId, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', layerId, () => {
        map.getCanvas().style.cursor = '';
      });
    }

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(containerRef.current);

    mapRef.current = map;

    return () => {
      ro.disconnect();
      mapLoadedRef.current = false;
      marker.remove();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [mode]);

  // Smoothly fly camera & move beacon when selectedCoords changes
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    marker.setLngLat([selectedCoords.longitude, selectedCoords.latitude]);
    map.flyTo({
      center: [selectedCoords.longitude, selectedCoords.latitude],
      zoom: Math.max(map.getZoom(), mode === 'preview' ? 8.2 : 7.5),
      duration: 900,
      essential: true,
    });
  }, [selectedCoords.latitude, selectedCoords.longitude, mode]);

  // Toggle 3D / 2D pitch
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3D ? 45 : 0,
      bearing: is3D ? -6 : 0,
      duration: 500,
    });
  }, [is3D]);

  // Swap Esri Basemap dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    const src = map.getSource('basemap') as RasterTileSource | undefined;
    if (src && typeof src.setTiles === 'function') {
      src.setTiles([ESRI_BASEMAPS[basemap]]);
    }
  }, [basemap]);

  // Update RainViewer Radar Layer dynamically below Labels
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyRadar = () => {
      if (map.getLayer('radar-layer')) map.removeLayer('radar-layer');
      if (map.getSource('radar')) map.removeSource('radar');

      if (!radarTileUrl) return;

      map.addSource('radar', {
        type: 'raster',
        tiles: [radarTileUrl],
        tileSize: 256,
        maxzoom: 7,
      });
      map.addLayer(
        {
          id: 'radar-layer',
          type: 'raster',
          source: 'radar',
          paint: { 'raster-opacity': 0.62 },
        },
        'labels-layer'
      );
    };

    if (map.isStyleLoaded()) {
      applyRadar();
    } else {
      map.once('load', applyRadar);
    }
  }, [radarTileUrl]);

  // Sync GeoJSON FeatureCollections & visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncSources = () => {
      const hsSrc = map.getSource('hotspots') as GeoJSONSource | undefined;
      if (hsSrc) {
        hsSrc.setData({
          type: 'FeatureCollection',
          features: showHotspots
            ? hotspots.map((h) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [h.longitude, h.latitude] },
                properties: {
                  name: h.name,
                  color: RISK_TOKENS[h.risk.level].hex,
                },
              }))
            : [],
        });
      }

      const gSrc = map.getSource('gauges') as GeoJSONSource | undefined;
      if (gSrc) {
        gSrc.setData({
          type: 'FeatureCollection',
          features: showGauges
            ? gauges.map((g) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [g.longitude, g.latitude] },
                properties: { name: `${g.name} (Tide gauge)` },
              }))
            : [],
        });
      }

      const rSrc = map.getSource('reports') as GeoJSONSource | undefined;
      if (rSrc) {
        rSrc.setData({
          type: 'FeatureCollection',
          features: showReports
            ? reports.map((r) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [r.longitude, r.latitude] },
                properties: { name: r.locationName },
              }))
            : [],
        });
      }

      const eSrc = map.getSource('evac') as GeoJSONSource | undefined;
      if (eSrc) {
        eSrc.setData({
          type: 'FeatureCollection',
          features: showEvac
            ? evacCenters.map((c) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [c.longitude, c.latitude] },
                properties: { name: c.name },
              }))
            : [],
        });
      }

      const gdSrc = map.getSource('gdacs') as GeoJSONSource | undefined;
      if (gdSrc) {
        gdSrc.setData({
          type: 'FeatureCollection',
          features: showGdacs
            ? gdacsAlerts.map((a) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [a.longitude, a.latitude] },
                properties: {
                  name: a.name,
                  color:
                    a.alertLevel === 'Red'
                      ? '#ef4444'
                      : a.alertLevel === 'Orange'
                        ? '#f97316'
                        : '#10b981',
                },
              }))
            : [],
        });
      }
    };

    if (map.isStyleLoaded()) {
      syncSources();
    } else {
      map.once('load', syncSources);
    }
  }, [
    hotspots,
    gauges,
    reports,
    evacCenters,
    gdacsAlerts,
    showHotspots,
    showGauges,
    showReports,
    showEvac,
    showGdacs,
  ]);

  const layerSwitches = [
    { id: 'radar', label: t.radarToggle, active: showRadar, toggle: () => setShowRadar((v) => !v), color: '#38bdf8' },
    { id: 'hotspots', label: t.hotspotsToggle, active: showHotspots, toggle: () => setShowHotspots((v) => !v), color: '#10b981' },
    { id: 'gauges', label: t.gaugesToggle, active: showGauges, toggle: () => setShowGauges((v) => !v), color: '#38bdf8' },
    { id: 'reports', label: t.reportsToggle, active: showReports, toggle: () => setShowReports((v) => !v), color: '#f59e0b' },
    { id: 'evac', label: t.evacToggle, active: showEvac, toggle: () => setShowEvac((v) => !v), color: '#10b981' },
    { id: 'gdacs', label: t.gdacsToggle, active: showGdacs, toggle: () => setShowGdacs((v) => !v), color: '#ef4444' },
  ];

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Preview Mode Overlay */}
      {mode === 'preview' && onExpandFullscreen && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2">
          <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
            {language === 'tl' ? '3D Satellite + Rain Radar' : '3D Satellite + Rain Radar'}
          </span>
          <button
            type="button"
            onClick={onExpandFullscreen}
            className="glass-pill btn-press pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
          >
            <Maximize2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span>{language === 'tl' ? 'Buksan ang 3D Map' : 'Open 3D Map'}</span>
          </button>
        </div>
      )}

      {/* Fullscreen Windy-Style 3D HUD */}
      {mode === 'fullscreen' && (
        <>
          {/* Right-Edge Minimal Glass Controls */}
          <div className="absolute right-4 top-20 z-20 flex flex-col items-end gap-2">
            <div className="glass-hud flex flex-col rounded-2xl p-1">
              <button
                type="button"
                onClick={() => setIs3D((v) => !v)}
                aria-pressed={is3D}
                aria-label="Toggle 3D tilt"
                className={`btn-press flex h-9 w-9 items-center justify-center rounded-xl text-[11px] font-bold ${
                  is3D ? 'bg-sky-400/20 text-sky-300' : 'text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {is3D ? '3D' : '2D'}
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
                aria-label="Zoom in"
                className="btn-press flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-white/10 hover:text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
                aria-label="Zoom out"
                className="btn-press flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-white/10 hover:text-white"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.resetNorthPitch({ duration: 400 })}
                aria-label="Reset north"
                className="btn-press flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-white/10 hover:text-white"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative">
              <button
                type="button"
                aria-expanded={layersOpen}
                onClick={() => setLayersOpen((v) => !v)}
                className="glass-pill btn-press inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                <Layers className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                <span>Layers</span>
              </button>

              {layersOpen && (
                <div className="glass-hud absolute right-0 top-full mt-2 w-60 rounded-2xl p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Basemap
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1 text-[11px]">
                    {(
                      [
                        { id: 'satellite', label: 'Satellite' },
                        { id: 'ocean', label: 'Ocean' },
                        { id: 'dark', label: 'Dark' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBasemap(opt.id)}
                        className={`rounded-lg py-1 font-medium ${
                          basemap === opt.id
                            ? 'bg-sky-400/25 text-sky-200'
                            : 'text-[var(--text-muted)] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Overlays
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {layerSwitches.map((layer) => (
                      <button
                        key={layer.id}
                        type="button"
                        role="switch"
                        aria-checked={layer.active}
                        onClick={layer.toggle}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2 text-white">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: layer.color }}
                            aria-hidden="true"
                          />
                          <span>{layer.label}</span>
                        </span>
                        <span
                          className={`font-mono-num text-[10px] font-semibold uppercase ${
                            layer.active ? 'text-sky-300' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {layer.active ? 'On' : 'Off'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Left Floating Location Status HUD */}
          {locationReport && (
            <div className="glass-hud absolute bottom-20 left-4 z-20 w-[calc(100%-2rem)] max-w-sm rounded-2xl p-4 sm:bottom-6">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono-num text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                    {locationReport.latitude.toFixed(3)}°, {locationReport.longitude.toFixed(3)}°
                  </div>
                  <h2 className="truncate font-display text-base font-bold text-white">
                    {locationReport.name}
                  </h2>
                </div>
                <StatusBadge
                  level={locationReport.risk.level}
                  language={language}
                  score={locationReport.risk.score}
                  compact
                />
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-3">
                <div className="font-display text-2xl font-bold tabular-nums text-white">
                  {locationReport.current.seaLevelMsl !== null
                    ? `${locationReport.current.seaLevelMsl >= 0 ? '+' : ''}${locationReport.current.seaLevelMsl.toFixed(2)} m`
                    : '—'}
                </div>
                <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                  Rain 24h: {locationReport.risk.rainNext24hMm} mm
                </div>
              </div>

              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {language === 'tl' ? locationReport.risk.summaryTl : locationReport.risk.summaryEn}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {onOpenOverview && (
                  <button
                    type="button"
                    onClick={onOpenOverview}
                    className="btn-press inline-flex items-center gap-1 rounded-lg bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-solid-hover)]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{language === 'tl' ? 'Buong detalye' : 'Full overview'}</span>
                  </button>
                )}
                {onOpenReportModal && (
                  <button
                    type="button"
                    onClick={onOpenReportModal}
                    className="btn-press inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <Flag className="h-3 w-3" aria-hidden="true" />
                    <span>{language === 'tl' ? 'Mag-ulat' : 'Report'}</span>
                  </button>
                )}
                {onSaveWatchlist && (
                  <button
                    type="button"
                    onClick={onSaveWatchlist}
                    aria-pressed={isSaved}
                    aria-label={isSaved ? t.savedWatchlist : t.saveWatchlist}
                    className="btn-press inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 p-1.5 text-white hover:bg-white/10"
                  >
                    {isSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bottom-Center Floating RainViewer Timeline Bar */}
          {showRadar && activeRadarFrame && (
            <div className="glass-pill absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2.5 rounded-full px-2 py-1.5 text-xs text-white lg:inline-flex">
              <button
                type="button"
                onClick={() => setRadarPlaying((p) => !p)}
                aria-label={radarPlaying ? t.pauseRadar : t.playRadar}
                className="btn-press flex h-7 w-7 items-center justify-center rounded-full bg-sky-400/20 text-sky-300 hover:bg-sky-400 hover:text-slate-950"
              >
                {radarPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-[1px]" aria-hidden="true" />
                )}
              </button>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">Rain Radar</span>
              <span className="font-mono-num text-[11px] font-semibold text-white">
                {new Intl.DateTimeFormat(language === 'tl' ? 'fil-PH' : 'en-PH', {
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(activeRadarFrame.time * 1000))}
              </span>
              <label htmlFor="hud-radar-scrubber" className="sr-only">
                {t.radarScrubber}
              </label>
              <input
                id="hud-radar-scrubber"
                type="range"
                min={0}
                max={Math.max(0, radarFrames.length - 1)}
                value={radarIndex}
                onChange={(e) => {
                  setRadarPlaying(false);
                  setRadarIndex(Number(e.target.value));
                }}
                className="w-28 accent-sky-400"
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
