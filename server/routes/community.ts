import { Router } from 'express';
import type {
  CommunityReport,
  EvacuationCenter,
  EvacuationStatus,
  FloodSeverity,
  ReportCategory,
} from '../../shared/types';
import { db } from '../db';

export const communityRouter = Router();

const VALID_CATEGORIES = new Set<ReportCategory>([
  'flood_depth',
  'clogged_drain',
  'seawall_breach',
  'road_impassable',
]);

const VALID_SEVERITIES = new Set<FloodSeverity>([
  'ankle',
  'knee',
  'waist',
  'chest_plus',
  'impassable',
]);

const VALID_EVAC_STATUS = new Set<EvacuationStatus>(['open', 'standby', 'full']);

function mapReportRow(row: Record<string, unknown>): CommunityReport {
  return {
    id: Number(row.id),
    locationName: String(row.location_name),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    category: row.category as ReportCategory,
    severity: row.severity as FloodSeverity,
    description: String(row.description),
    reporterName: String(row.reporter_name),
    confirmations: Number(row.confirmations),
    resolved: Boolean(row.resolved),
    createdAt: String(row.created_at),
  };
}

function mapEvacRow(row: Record<string, unknown>): EvacuationCenter {
  return {
    id: Number(row.id),
    name: String(row.name),
    city: String(row.city),
    region: String(row.region),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    capacity: Number(row.capacity),
    status: row.status as EvacuationStatus,
    contact: String(row.contact),
    updatedAt: String(row.updated_at),
  };
}

communityRouter.get('/reports', (req, res) => {
  const includeResolved = req.query.includeResolved === 'true';
  const rows = (
    includeResolved
      ? db.prepare('SELECT * FROM flood_reports ORDER BY created_at DESC LIMIT 100').all()
      : db.prepare('SELECT * FROM flood_reports WHERE resolved = 0 ORDER BY created_at DESC LIMIT 100').all()
  ) as Array<Record<string, unknown>>;

  res.json(rows.map(mapReportRow));
});

communityRouter.post('/reports', (req, res) => {
  const body = req.body as Partial<{
    locationName: string;
    latitude: number;
    longitude: number;
    category: ReportCategory;
    severity: FloodSeverity;
    description: string;
    reporterName: string;
  }>;

  const lat = Number(body.latitude);
  const lng = Number(body.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }

  const locationName = (body.locationName || '').trim().slice(0, 120);
  const description = (body.description || '').trim().slice(0, 500);
  if (!locationName || !description) {
    res.status(400).json({ error: 'Location name and description are required.' });
    return;
  }

  const category: ReportCategory = body.category && VALID_CATEGORIES.has(body.category)
    ? body.category
    : 'flood_depth';
  const severity: FloodSeverity = body.severity && VALID_SEVERITIES.has(body.severity)
    ? body.severity
    : 'ankle';
  const reporterName = (body.reporterName || 'Community Spotter').trim().slice(0, 60) || 'Community Spotter';
  const createdAt = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO flood_reports (location_name, latitude, longitude, category, severity, description, reporter_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(locationName, lat, lng, category, severity, description, reporterName, createdAt);

  const created = db
    .prepare('SELECT * FROM flood_reports WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  res.status(201).json(mapReportRow(created));
});

communityRouter.post('/reports/:id/verify', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }
  db.prepare('UPDATE flood_reports SET confirmations = confirmations + 1 WHERE id = ?').run(id);
  const row = db.prepare('SELECT * FROM flood_reports WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }
  res.json(mapReportRow(row));
});

communityRouter.patch('/reports/:id/resolve', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }
  db.prepare('UPDATE flood_reports SET resolved = 1 WHERE id = ?').run(id);
  const row = db.prepare('SELECT * FROM flood_reports WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }
  res.json(mapReportRow(row));
});

communityRouter.delete('/reports/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid report ID' });
    return;
  }
  const info = db.prepare('DELETE FROM flood_reports WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Report not found' });
    return;
  }
  res.json({ deleted: true, id });
});

communityRouter.get('/evacuation-centers', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM evacuation_centers ORDER BY region ASC, name ASC')
    .all() as Array<Record<string, unknown>>;
  res.json(rows.map(mapEvacRow));
});

communityRouter.patch('/evacuation-centers/:id', (req, res) => {
  const id = Number(req.params.id);
  const status = (req.body as { status?: EvacuationStatus })?.status;
  if (!Number.isInteger(id) || !status || !VALID_EVAC_STATUS.has(status)) {
    res.status(400).json({ error: 'Valid center ID and status (open, standby, full) are required.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE evacuation_centers SET status = ?, updated_at = ? WHERE id = ?').run(status, now, id);
  const row = db.prepare('SELECT * FROM evacuation_centers WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Evacuation center not found' });
    return;
  }
  res.json(mapEvacRow(row));
});
