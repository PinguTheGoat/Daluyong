import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { communityRouter } from './routes/community';
import { getPhIocGauges } from './services/iocService';
import { getPagasaFloodSummary } from './services/pagasaService';
import {
  getPublicVapidKey,
  removePushSubscription,
  savePushSubscription,
  sendTestPush,
  startPushAlertPoller,
} from './services/pushService';
import {
  getGdacsAlerts,
  getLocationIntelligence,
  getPhHotspotsLive,
  getRainViewerFrames,
  searchLocations,
} from './services/trackerService';
import type { WatchedLocation } from '../shared/types';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/api/location', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const name = typeof req.query.name === 'string' ? req.query.name : undefined;

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    return;
  }

  try {
    const data = await getLocationIntelligence(lat, lng, name);
    res.json(data);
  } catch (err) {
    console.error('Error in /api/location:', err);
    res.status(502).json({ error: 'Failed to fetch live location data.' });
  }
});

app.get('/api/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  if (!q.trim()) {
    res.json([]);
    return;
  }
  try {
    const results = await searchLocations(q);
    res.json(results);
  } catch (err) {
    console.error('Error in /api/search:', err);
    res.status(502).json({ error: 'Failed to search locations.' });
  }
});

app.get('/api/ph/hotspots', async (_req, res) => {
  try {
    const hotspots = await getPhHotspotsLive();
    res.json(hotspots);
  } catch (err) {
    console.error('Error in /api/ph/hotspots:', err);
    res.status(502).json({ error: 'Failed to load Philippine hotspots.' });
  }
});

app.get('/api/ph/gauges', async (_req, res) => {
  try {
    const gauges = await getPhIocGauges();
    res.json(gauges);
  } catch (err) {
    console.error('Error in /api/ph/gauges:', err);
    res.status(502).json({ error: 'Failed to load IOC tide gauges.' });
  }
});

app.get('/api/ph/dams', async (_req, res) => {
  try {
    const summary = await getPagasaFloodSummary();
    res.json(summary);
  } catch (err) {
    console.error('Error in /api/ph/dams:', err);
    res.status(502).json({ error: 'Failed to load PAGASA flood summary.' });
  }
});

app.get('/api/alerts/gdacs', async (_req, res) => {
  try {
    const alerts = await getGdacsAlerts();
    res.json(alerts);
  } catch (err) {
    console.error('Error in /api/alerts/gdacs:', err);
    res.status(502).json({ error: 'Failed to load GDACS alerts.' });
  }
});

app.get('/api/radar', async (_req, res) => {
  try {
    const radar = await getRainViewerFrames();
    res.json(radar);
  } catch (err) {
    console.error('Error in /api/radar:', err);
    res.status(502).json({ error: 'Failed to load RainViewer radar.' });
  }
});

// Phase 2 Web Push endpoints
app.get('/api/push/vapid-public-key', (_req, res) => {
  res.json({ publicKey: getPublicVapidKey() });
});

app.post('/api/push/subscribe', (req, res) => {
  const { subscription, watchedLocations } = req.body as {
    subscription?: { endpoint: string; keys: Record<string, string> };
    watchedLocations?: WatchedLocation[];
  };
  if (!subscription?.endpoint || !subscription?.keys) {
    res.status(400).json({ error: 'Valid push subscription is required.' });
    return;
  }
  savePushSubscription(subscription, watchedLocations ?? []);
  res.json({ ok: true });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const { endpoint } = req.body as { endpoint?: string };
  if (endpoint) removePushSubscription(endpoint);
  res.json({ ok: true });
});

app.post('/api/push/test', async (req, res) => {
  const { endpoint } = req.body as { endpoint?: string };
  if (!endpoint) {
    res.status(400).json({ error: 'Endpoint is required.' });
    return;
  }
  try {
    const sent = await sendTestPush(endpoint);
    if (!sent) {
      res.status(404).json({ error: 'Subscription not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Error sending test push:', err);
    res.status(500).json({ error: 'Failed to send test push notification.' });
  }
});

// Phase 3 Community & Evacuation routes
app.use('/api', communityRouter);

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Daluyong API server listening on http://localhost:${PORT}`);
  startPushAlertPoller();
});
