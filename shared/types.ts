export type RiskLevel = 'normal' | 'watch' | 'advisory' | 'danger';

export type Language = 'en' | 'tl';

export interface MarineHourlyPoint {
  time: string;
  seaLevelMsl: number | null;
  waveHeight: number | null;
  windWaveHeight: number | null;
  swellWaveHeight: number | null;
  oceanCurrentVelocity: number | null;
  seaSurfaceTemp: number | null;
}

export interface WeatherHourlyPoint {
  time: string;
  precipitation: number;
  rain: number;
  windSpeed: number;
  windGusts: number;
  pressureMsl: number;
}

export interface RiverDailyPoint {
  date: string;
  discharge: number | null;
  dischargeMean: number | null;
  dischargeMax: number | null;
  dischargeMedian: number | null;
}

export interface TideExtreme {
  type: 'high' | 'low';
  time: string;
  heightM: number;
}

export interface RiskFactorBreakdown {
  seaLevelPoints: number; // 0-25
  surgeWavePoints: number; // 0-20
  rainfallPoints: number; // 0-25
  riverPoints: number; // 0-15
  elevationPoints: number; // 0-15
}

export interface RiskAssessment {
  score: number; // 0-100
  level: RiskLevel;
  breakdown: RiskFactorBreakdown;
  drivers: string[];
  summaryEn: string;
  summaryTl: string;
  actionsEn: string[];
  actionsTl: string[];
  tideTrend: 'rising' | 'falling' | 'steady' | 'unknown';
  nextHighTide: TideExtreme | null;
  nextLowTide: TideExtreme | null;
  rainNext6hMm: number;
  rainNext24hMm: number;
  riverRatio: number | null;
}

export interface LocationReport {
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  elevationM: number | null;
  isPhilippines: boolean;
  marineSource: 'direct' | 'nearest_coast' | 'inland_only';
  marineCoords?: { latitude: number; longitude: number };
  marineDistanceKm?: number;
  current: {
    time: string;
    seaLevelMsl: number | null;
    waveHeight: number | null;
    seaSurfaceTemp: number | null;
    precipitation: number;
    rain: number;
    windSpeed: number;
    windGusts: number;
    pressureMsl: number;
    temperature: number;
  };
  hourlyMarine: MarineHourlyPoint[];
  hourlyWeather: WeatherHourlyPoint[];
  dailyRiver: RiverDailyPoint[];
  risk: RiskAssessment;
  fetchedAt: string;
}

export interface PhHotspotMeta {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  coastal: boolean;
  nearestCoast?: { latitude: number; longitude: number };
  noteEn: string;
  noteTl: string;
}

export interface PhHotspotLive extends PhHotspotMeta {
  elevationM: number | null;
  seaLevelMsl: number | null;
  waveHeight: number | null;
  rainNext24hMm: number;
  pressureMsl: number;
  risk: RiskAssessment;
  fetchedAt: string;
}

export interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  country_code: string;
  admin1?: string;
  admin2?: string;
  elevation?: number;
}

export interface IocGaugeStation {
  code: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  glossId?: number;
  sensor: string | null;
  latestLevelM: number | null;
  baselineMeanM: number | null;
  relativeAnomalyM: number | null;
  rateCmPerHr: number | null;
  lastTimestamp: string | null;
  status: 'online' | 'stale' | 'offline';
  sparkline: Array<{ time: string; level: number }>;
}

export interface PagasaDamReading {
  name: string;
  observationTime: string;
  rwlM: number | null;
  changeAmountM: number | null;
  changeHours: number | null;
  nhwlM: number | null;
  deviationFromNhwlM: number | null;
  ruleCurveM: number | null;
  deviationFromRuleCurveM: number | null;
  gatesOpen: number | null;
  gateMeters: number | null;
  inflowCms: number | null;
  outflowCms: number | null;
  status: 'normal' | 'watch' | 'spilling';
}

export interface PagasaBasinStatus {
  name: string;
  category: 'river_basin' | 'dam_sub_basin';
  statusText: string;
  isAlert: boolean;
  url: string;
}

export interface PagasaFloodSummary {
  updatedAtText: string;
  dams: PagasaDamReading[];
  basins: PagasaBasinStatus[];
  sourceUrl: string;
  fetchedAt: string;
  stale?: boolean;
}

export interface GdacsAlert {
  id: string;
  eventType: 'TC' | 'FL';
  name: string;
  alertLevel: 'Green' | 'Orange' | 'Red';
  severityText: string;
  country: string;
  affectsPhilippines: boolean;
  latitude: number;
  longitude: number;
  fromDate: string;
  toDate: string;
  url: string;
}

export interface RadarMetadata {
  host: string;
  generated: number;
  past: Array<{ time: number; path: string }>;
}

export type ReportCategory = 'flood_depth' | 'clogged_drain' | 'seawall_breach' | 'road_impassable';
export type FloodSeverity = 'ankle' | 'knee' | 'waist' | 'chest_plus' | 'impassable';

export interface CommunityReport {
  id: number;
  locationName: string;
  latitude: number;
  longitude: number;
  category: ReportCategory;
  severity: FloodSeverity;
  description: string;
  reporterName: string;
  confirmations: number;
  resolved: boolean;
  createdAt: string;
}

export type EvacuationStatus = 'open' | 'standby' | 'full';

export interface EvacuationCenter {
  id: number;
  name: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  capacity: number;
  status: EvacuationStatus;
  contact: string;
  updatedAt: string;
}

export interface WatchedLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  addedAt: string;
  lastRiskLevel?: RiskLevel;
  lastScore?: number;
  lastSeaLevelM?: number | null;
  lastCheckedAt?: string;
}
