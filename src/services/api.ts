import type {
  CommunityReport,
  EvacuationCenter,
  EvacuationStatus,
  FloodSeverity,
  GdacsAlert,
  GeocodingResult,
  IocGaugeStation,
  LocationReport,
  PagasaFloodSummary,
  PhHotspotLive,
  RadarMetadata,
  ReportCategory,
  WatchedLocation,
} from '@shared/types';

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`API error ${res.status} on ${path}`);
  }
  return (await res.json()) as T;
}

export const api = {
  getLocation: (lat: number, lng: number, name?: string) =>
    apiGet<LocationReport>(
      `/api/location?lat=${lat}&lng=${lng}${name ? `&name=${encodeURIComponent(name)}` : ''}`
    ),
  searchLocations: (q: string) =>
    apiGet<GeocodingResult[]>(`/api/search?q=${encodeURIComponent(q)}`),
  getPhHotspots: () => apiGet<PhHotspotLive[]>('/api/ph/hotspots'),
  getPhGauges: () => apiGet<IocGaugeStation[]>('/api/ph/gauges'),
  getPhDams: () => apiGet<PagasaFloodSummary>('/api/ph/dams'),
  getGdacsAlerts: () => apiGet<GdacsAlert[]>('/api/alerts/gdacs'),
  getRadarFrames: () => apiGet<RadarMetadata>('/api/radar'),

  getReports: (includeResolved = false) =>
    apiGet<CommunityReport[]>(`/api/reports?includeResolved=${includeResolved}`),

  createReport: async (payload: {
    locationName: string;
    latitude: number;
    longitude: number;
    category: ReportCategory;
    severity: FloodSeverity;
    description: string;
    reporterName: string;
  }): Promise<CommunityReport> => {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to submit report');
    return (await res.json()) as CommunityReport;
  },

  verifyReport: async (id: number): Promise<CommunityReport> => {
    const res = await fetch(`/api/reports/${id}/verify`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to verify report');
    return (await res.json()) as CommunityReport;
  },

  resolveReport: async (id: number): Promise<CommunityReport> => {
    const res = await fetch(`/api/reports/${id}/resolve`, { method: 'PATCH' });
    if (!res.ok) throw new Error('Failed to resolve report');
    return (await res.json()) as CommunityReport;
  },

  getEvacuationCenters: () => apiGet<EvacuationCenter[]>('/api/evacuation-centers'),

  updateEvacuationStatus: async (
    id: number,
    status: EvacuationStatus
  ): Promise<EvacuationCenter> => {
    const res = await fetch(`/api/evacuation-centers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update center');
    return (await res.json()) as EvacuationCenter;
  },

  getVapidPublicKey: () => apiGet<{ publicKey: string }>('/api/push/vapid-public-key'),

  subscribePush: async (
    subscription: PushSubscriptionJSON,
    watchedLocations: WatchedLocation[]
  ) => {
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription, watchedLocations }),
    });
    if (!res.ok) throw new Error('Failed to subscribe push');
  },

  testPush: async (endpoint: string) => {
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
    if (!res.ok) throw new Error('Failed to send test push');
  },
};
