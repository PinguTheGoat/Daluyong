import type { IocGaugeStation } from '../../shared/types';
import { cache } from './cache';

const FIVE_MIN = 5 * 60 * 1000;

interface StationDef {
  code: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  glossId?: number;
}

const PH_IOC_STATIONS: StationDef[] = [
  { code: 'mani', name: 'Manila South Harbor', region: 'Metro Manila', latitude: 14.586, longitude: 120.967, glossId: 73 },
  { code: 'lega', name: 'Legazpi Port', region: 'Bicol Region', latitude: 13.15, longitude: 123.75, glossId: 72 },
  { code: 'davo', name: 'Davao Gulf (Sasa Wharf)', region: 'Davao Region', latitude: 7.1167, longitude: 125.6667, glossId: 71 },
  { code: 'subi', name: 'Subic Bay', region: 'Central Luzon', latitude: 14.79, longitude: 120.27 },
  { code: 'curri', name: 'Currimao, Ilocos Norte', region: 'Ilocos Region', latitude: 18.0167, longitude: 120.4833 },
  { code: 'luba', name: 'Lubang Island', region: 'Occidental Mindoro', latitude: 13.858, longitude: 120.123 },
];

interface RawIocRow {
  slevel: number;
  stime: string;
  sensor: string;
}

const PREFERRED_SENSORS = ['rad', 'prs', 'ras', 'bub', 'flt', 'enc', 'pr1'];

function selectBestSensorRows(rows: RawIocRow[]): { sensor: string | null; rows: RawIocRow[] } {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { sensor: null, rows: [] };
  }

  const bySensor = new Map<string, RawIocRow[]>();
  for (const r of rows) {
    if (typeof r.slevel !== 'number' || !Number.isFinite(r.slevel) || !r.sensor) continue;
    const list = bySensor.get(r.sensor) ?? [];
    list.push(r);
    bySensor.set(r.sensor, list);
  }

  for (const preferred of PREFERRED_SENSORS) {
    const candidate = bySensor.get(preferred);
    if (candidate && candidate.length > 0) {
      return { sensor: preferred, rows: candidate };
    }
  }

  // Fallback to any non-constant sensor (avoid flatline sw2=0 status channels if possible)
  for (const [sensor, list] of bySensor.entries()) {
    const first = list[0].slevel;
    const hasVariance = list.some((x) => Math.abs(x.slevel - first) > 0.001);
    if (hasVariance) {
      return { sensor, rows: list };
    }
  }

  const firstEntry = bySensor.entries().next();
  if (!firstEntry.done) {
    return { sensor: firstEntry.value[0], rows: firstEntry.value[1] };
  }
  return { sensor: null, rows: [] };
}

function formatUtcIocDate(date: Date): string {
  return date.toISOString().slice(0, 19);
}

async function fetchStation(def: StationDef): Promise<IocGaugeStation> {
  const now = new Date();
  const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);
  const url = `https://www.ioc-sealevelmonitoring.org/service.php?query=data&code=${def.code}&timestart=${formatUtcIocDate(
    sixHoursAgo
  )}&timestop=${formatUtcIocDate(now)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = (await res.json()) as RawIocRow[] | { error?: string };

    if (!Array.isArray(raw) || raw.length === 0) {
      return {
        ...def,
        sensor: null,
        latestLevelM: null,
        baselineMeanM: null,
        relativeAnomalyM: null,
        rateCmPerHr: null,
        lastTimestamp: null,
        status: 'offline',
        sparkline: [],
      };
    }

    const { sensor, rows } = selectBestSensorRows(raw);
    if (rows.length === 0) {
      return {
        ...def,
        sensor: null,
        latestLevelM: null,
        baselineMeanM: null,
        relativeAnomalyM: null,
        rateCmPerHr: null,
        lastTimestamp: null,
        status: 'offline',
        sparkline: [],
      };
    }

    const latest = rows[rows.length - 1];
    const mean = rows.reduce((s, r) => s + r.slevel, 0) / rows.length;

    // Rate over roughly the last 30 minutes
    const latestMs = Date.parse(latest.stime.replace(' ', 'T') + 'Z');
    const thirtyMinAgoTarget = latestMs - 30 * 60 * 1000;
    let prevRow = rows[0];
    for (let i = rows.length - 1; i >= 0; i--) {
      const t = Date.parse(rows[i].stime.replace(' ', 'T') + 'Z');
      if (t <= thirtyMinAgoTarget) {
        prevRow = rows[i];
        break;
      }
    }
    const prevMs = Date.parse(prevRow.stime.replace(' ', 'T') + 'Z');
    const hoursDiff = Math.max(0.1, (latestMs - prevMs) / (1000 * 60 * 60));
    const rateCmPerHr = Number((((latest.slevel - prevRow.slevel) * 100) / hoursDiff).toFixed(1));

    const ageMinutes = (Date.now() - latestMs) / (1000 * 60);
    const status: 'online' | 'stale' | 'offline' = ageMinutes <= 90 ? 'online' : 'stale';

    // Downsample to ~30 sparkline points
    const step = Math.max(1, Math.floor(rows.length / 30));
    const sparkline = rows
      .filter((_, idx) => idx % step === 0 || idx === rows.length - 1)
      .map((r) => ({
        time: r.stime.slice(11, 16) + ' UTC',
        level: Number(r.slevel.toFixed(3)),
      }));

    return {
      ...def,
      sensor,
      latestLevelM: Number(latest.slevel.toFixed(3)),
      baselineMeanM: Number(mean.toFixed(3)),
      relativeAnomalyM: Number((latest.slevel - mean).toFixed(3)),
      rateCmPerHr,
      lastTimestamp: latest.stime + ' UTC',
      status,
      sparkline,
    };
  } catch {
    return {
      ...def,
      sensor: null,
      latestLevelM: null,
      baselineMeanM: null,
      relativeAnomalyM: null,
      rateCmPerHr: null,
      lastTimestamp: null,
      status: 'offline',
      sparkline: [],
    };
  }
}

export async function getPhIocGauges(): Promise<IocGaugeStation[]> {
  const key = 'ph:ioc:gauges';
  const cached = cache.get<IocGaugeStation[]>(key);
  if (cached) return cached;

  try {
    const stations = await Promise.all(PH_IOC_STATIONS.map(fetchStation));
    cache.set(key, stations, FIVE_MIN);
    return stations;
  } catch {
    return cache.getStale<IocGaugeStation[]>(key) ?? [];
  }
}
