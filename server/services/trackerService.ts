import { PH_HOTSPOTS } from '../../shared/phHotspots';
import { assessCompoundRisk } from '../../shared/riskEngine';
import type {
  GdacsAlert,
  GeocodingResult,
  LocationReport,
  MarineHourlyPoint,
  PhHotspotLive,
  RadarMetadata,
  RiverDailyPoint,
  WeatherHourlyPoint,
} from '../../shared/types';
import { cache } from './cache';

const TEN_MIN = 10 * 60 * 1000;
const FIVE_MIN = 5 * 60 * 1000;

async function fetchJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function isInsidePhilippines(lat: number, lng: number): boolean {
  return lat >= 4.5 && lat <= 21.5 && lng >= 116.0 && lng <= 127.0;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface OpenMeteoMarineResp {
  latitude: number;
  longitude: number;
  timezone?: string;
  current?: {
    time: string;
    wave_height: number | null;
    sea_level_height_msl: number | null;
    sea_surface_temperature: number | null;
  };
  hourly?: {
    time: string[];
    wave_height: Array<number | null>;
    wind_wave_height: Array<number | null>;
    swell_wave_height: Array<number | null>;
    sea_level_height_msl: Array<number | null>;
    ocean_current_velocity: Array<number | null>;
    sea_surface_temperature: Array<number | null>;
  };
}

interface OpenMeteoWeatherResp {
  timezone?: string;
  current?: {
    time: string;
    precipitation: number;
    rain: number;
    wind_speed_10m: number;
    wind_gusts_10m: number;
    pressure_msl: number;
    temperature_2m: number;
  };
  hourly?: {
    time: string[];
    precipitation: number[];
    rain: number[];
    wind_speed_10m: number[];
    wind_gusts_10m: number[];
    pressure_msl: number[];
  };
}

interface OpenMeteoFloodResp {
  daily?: {
    time: string[];
    river_discharge: Array<number | null>;
    river_discharge_mean: Array<number | null>;
    river_discharge_max: Array<number | null>;
    river_discharge_median: Array<number | null>;
  };
}

interface OpenMeteoElevationResp {
  elevation?: number[];
}

function buildMarineUrl(lat: number, lng: number): string {
  return `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&hourly=wave_height,wind_wave_height,swell_wave_height,sea_level_height_msl,ocean_current_velocity,sea_surface_temperature&current=wave_height,sea_level_height_msl,sea_surface_temperature&forecast_days=7&timezone=auto`;
}

async function fetchMarineWithFallback(
  lat: number,
  lng: number
): Promise<{
  data: OpenMeteoMarineResp | null;
  source: 'direct' | 'nearest_coast' | 'inland_only';
  coords?: { latitude: number; longitude: number };
  distanceKm?: number;
}> {
  const direct = await fetchJson<OpenMeteoMarineResp>(buildMarineUrl(lat, lng)).catch(() => null);
  const hasDirectValue =
    direct?.current?.sea_level_height_msl !== null &&
    direct?.current?.sea_level_height_msl !== undefined;

  if (direct && hasDirectValue) {
    return { data: direct, source: 'direct' };
  }

  // Try nearest PH coastal hotspot first if in Philippines
  const candidates: Array<{ lat: number; lng: number }> = [];
  if (isInsidePhilippines(lat, lng)) {
    const coastalHotspots = PH_HOTSPOTS.filter((h) => h.coastal)
      .map((h) => ({ h, d: haversineKm(lat, lng, h.latitude, h.longitude) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const item of coastalHotspots) {
      candidates.push({ lat: item.h.latitude, lng: item.h.longitude });
    }
  }

  // Radial offsets (0.35 deg and 0.75 deg) for global inland coastal lookup
  const dirs = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [0.7, 0.7],
    [-0.7, -0.7],
  ];
  for (const r of [0.35, 0.8]) {
    for (const [dLat, dLng] of dirs) {
      candidates.push({ lat: lat + dLat * r, lng: lng + dLng * r });
    }
  }

  for (const c of candidates.slice(0, 6)) {
    const probe = await fetchJson<OpenMeteoMarineResp>(buildMarineUrl(c.lat, c.lng), 6000).catch(
      () => null
    );
    if (
      probe?.current?.sea_level_height_msl !== null &&
      probe?.current?.sea_level_height_msl !== undefined
    ) {
      return {
        data: probe,
        source: 'nearest_coast',
        coords: { latitude: c.lat, longitude: c.lng },
        distanceKm: Number(haversineKm(lat, lng, c.lat, c.lng).toFixed(1)),
      };
    }
  }

  return { data: null, source: 'inland_only' };
}

export async function getLocationIntelligence(
  lat: number,
  lng: number,
  customName?: string
): Promise<LocationReport> {
  const key = `loc:${lat.toFixed(3)},${lng.toFixed(3)}:${customName ?? ''}`;
  const cached = cache.get<LocationReport>(key);
  if (cached) return cached;

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=precipitation,rain,wind_speed_10m,wind_gusts_10m,pressure_msl,temperature_2m&hourly=precipitation,rain,wind_speed_10m,wind_gusts_10m,pressure_msl&forecast_days=7&timezone=auto`;
  const floodUrl = `https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&daily=river_discharge,river_discharge_mean,river_discharge_max,river_discharge_median&past_days=3&forecast_days=7`;
  const elevUrl = `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}`;

  const [marineResult, weatherResp, floodResp, elevResp] = await Promise.all([
    fetchMarineWithFallback(lat, lng),
    fetchJson<OpenMeteoWeatherResp>(weatherUrl),
    fetchJson<OpenMeteoFloodResp>(floodUrl).catch(() => ({ daily: undefined })),
    fetchJson<OpenMeteoElevationResp>(elevUrl).catch(() => ({ elevation: undefined })),
  ]);

  const hourlyMarine: MarineHourlyPoint[] = (marineResult.data?.hourly?.time ?? []).map(
    (time, idx) => ({
      time,
      seaLevelMsl: marineResult.data?.hourly?.sea_level_height_msl?.[idx] ?? null,
      waveHeight: marineResult.data?.hourly?.wave_height?.[idx] ?? null,
      windWaveHeight: marineResult.data?.hourly?.wind_wave_height?.[idx] ?? null,
      swellWaveHeight: marineResult.data?.hourly?.swell_wave_height?.[idx] ?? null,
      oceanCurrentVelocity: marineResult.data?.hourly?.ocean_current_velocity?.[idx] ?? null,
      seaSurfaceTemp: marineResult.data?.hourly?.sea_surface_temperature?.[idx] ?? null,
    })
  );

  const hourlyWeather: WeatherHourlyPoint[] = (weatherResp.hourly?.time ?? []).map((time, idx) => ({
    time,
    precipitation: weatherResp.hourly?.precipitation?.[idx] ?? 0,
    rain: weatherResp.hourly?.rain?.[idx] ?? 0,
    windSpeed: weatherResp.hourly?.wind_speed_10m?.[idx] ?? 0,
    windGusts: weatherResp.hourly?.wind_gusts_10m?.[idx] ?? 0,
    pressureMsl: weatherResp.hourly?.pressure_msl?.[idx] ?? 1013,
  }));

  const dailyRiver: RiverDailyPoint[] = (floodResp.daily?.time ?? []).map((date, idx) => ({
    date,
    discharge: floodResp.daily?.river_discharge?.[idx] ?? null,
    dischargeMean: floodResp.daily?.river_discharge_mean?.[idx] ?? null,
    dischargeMax: floodResp.daily?.river_discharge_max?.[idx] ?? null,
    dischargeMedian: floodResp.daily?.river_discharge_median?.[idx] ?? null,
  }));

  const elevationM =
    elevResp.elevation && typeof elevResp.elevation[0] === 'number'
      ? Number(elevResp.elevation[0].toFixed(1))
      : null;

  const currentSeaLevelM = marineResult.data?.current?.sea_level_height_msl ?? null;
  const currentWaveHeightM = marineResult.data?.current?.wave_height ?? null;
  const currentPressureMsl = weatherResp.current?.pressure_msl ?? 1013;
  const currentWindGustsKmh = weatherResp.current?.wind_gusts_10m ?? 0;

  const risk = assessCompoundRisk({
    elevationM,
    currentSeaLevelM,
    currentWaveHeightM,
    currentPressureMsl,
    currentWindGustsKmh,
    hourlyMarine,
    hourlyWeather,
    dailyRiver,
    marineSource: marineResult.source,
  });

  const report: LocationReport = {
    name: customName || `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
    latitude: lat,
    longitude: lng,
    timezone: weatherResp.timezone || marineResult.data?.timezone || 'UTC',
    elevationM,
    isPhilippines: isInsidePhilippines(lat, lng),
    marineSource: marineResult.source,
    marineCoords: marineResult.coords,
    marineDistanceKm: marineResult.distanceKm,
    current: {
      time: weatherResp.current?.time ?? new Date().toISOString(),
      seaLevelMsl: currentSeaLevelM,
      waveHeight: currentWaveHeightM,
      seaSurfaceTemp: marineResult.data?.current?.sea_surface_temperature ?? null,
      precipitation: weatherResp.current?.precipitation ?? 0,
      rain: weatherResp.current?.rain ?? 0,
      windSpeed: weatherResp.current?.wind_speed_10m ?? 0,
      windGusts: currentWindGustsKmh,
      pressureMsl: currentPressureMsl,
      temperature: weatherResp.current?.temperature_2m ?? 0,
    },
    hourlyMarine,
    hourlyWeather,
    dailyRiver,
    risk,
    fetchedAt: new Date().toISOString(),
  };

  cache.set(key, report, FIVE_MIN);
  return report;
}

export async function getPhHotspotsLive(): Promise<PhHotspotLive[]> {
  const key = 'ph:hotspots:live';
  const cached = cache.get<PhHotspotLive[]>(key);
  if (cached) return cached;

  const results: PhHotspotLive[] = [];
  const batchSize = 4;

  for (let i = 0; i < PH_HOTSPOTS.length; i += batchSize) {
    const slice = PH_HOTSPOTS.slice(i, i + batchSize);
    const batch = await Promise.all(
      slice.map(async (spot) => {
        const intel = await getLocationIntelligence(spot.latitude, spot.longitude, spot.name);
        return {
          ...spot,
          elevationM: intel.elevationM,
          seaLevelMsl: intel.current.seaLevelMsl,
          waveHeight: intel.current.waveHeight,
          rainNext24hMm: intel.risk.rainNext24hMm,
          pressureMsl: intel.current.pressureMsl,
          risk: intel.risk,
          fetchedAt: intel.fetchedAt,
        };
      })
    );
    results.push(...batch);
  }

  cache.set(key, results, TEN_MIN);
  return results;
}

export async function searchLocations(query: string): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const key = `geo:${trimmed.toLowerCase()}`;
  const cached = cache.get<GeocodingResult[]>(key);
  if (cached) return cached;

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=10&language=en&format=json`;
  const resp = await fetchJson<{ results?: GeocodingResult[] }>(url);
  const items = resp.results ?? [];

  // Prioritize Philippines matches slightly while keeping global results accessible
  const sorted = [...items].sort((a, b) => {
    const aPh = a.country_code === 'PH' ? 1 : 0;
    const bPh = b.country_code === 'PH' ? 1 : 0;
    return bPh - aPh;
  });

  cache.set(key, sorted, TEN_MIN);
  return sorted;
}

interface GdacsFeature {
  properties?: {
    eventid?: number | string;
    eventtype?: string;
    name?: string;
    alertlevel?: string;
    severitydata?: { severitytext?: string };
    country?: string;
    fromdate?: string;
    todate?: string;
    url?: { report?: string };
  };
  geometry?: {
    coordinates?: [number, number];
  };
}

export async function getGdacsAlerts(): Promise<GdacsAlert[]> {
  const key = 'gdacs:alerts';
  const cached = cache.get<GdacsAlert[]>(key);
  if (cached) return cached;

  try {
    const url =
      'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC;FL&alertlevel=green;orange;red';
    const data = await fetchJson<{ features?: GdacsFeature[] }>(url, 10000);
    const features = data.features ?? [];

    const alerts: GdacsAlert[] = features
      .filter((f) => f.properties && f.geometry?.coordinates)
      .slice(0, 40)
      .map((f) => {
        const p = f.properties!;
        const [lng, lat] = f.geometry!.coordinates!;
        const country = p.country || 'Unknown';
        const affectsPhilippines =
          country.toLowerCase().includes('philippines') || isInsidePhilippines(lat, lng);

        return {
          id: `${p.eventtype}-${p.eventid}`,
          eventType: p.eventtype === 'TC' ? 'TC' : 'FL',
          name: p.name || 'Unnamed Event',
          alertLevel:
            p.alertlevel === 'Red' ? 'Red' : p.alertlevel === 'Orange' ? 'Orange' : 'Green',
          severityText: p.severitydata?.severitytext || '',
          country,
          affectsPhilippines,
          latitude: lat,
          longitude: lng,
          fromDate: p.fromdate || '',
          toDate: p.todate || '',
          url: p.url?.report || 'https://www.gdacs.org/',
        };
      });

    cache.set(key, alerts, TEN_MIN);
    return alerts;
  } catch {
    return cache.getStale<GdacsAlert[]>(key) ?? [];
  }
}

export async function getRainViewerFrames(): Promise<RadarMetadata> {
  const key = 'rainviewer:frames';
  const cached = cache.get<RadarMetadata>(key);
  if (cached) return cached;

  const data = await fetchJson<{
    host: string;
    generated: number;
    radar?: { past?: Array<{ time: number; path: string }> };
  }>('https://api.rainviewer.com/public/weather-maps.json');

  const result: RadarMetadata = {
    host: data.host,
    generated: data.generated,
    past: data.radar?.past ?? [],
  };
  cache.set(key, result, FIVE_MIN);
  return result;
}
