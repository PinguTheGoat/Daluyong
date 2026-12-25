import fs from 'node:fs';
import path from 'node:path';
import webpush from 'web-push';
import type { WatchedLocation } from '../../shared/types';
import { db, getDataDir } from '../db';
import { getLocationIntelligence } from './trackerService';

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

function loadOrCreateVapidKeys(): VapidKeys {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  }

  const vapidPath = path.join(getDataDir(), 'vapid.json');
  if (fs.existsSync(vapidPath)) {
    const parsed = JSON.parse(fs.readFileSync(vapidPath, 'utf-8')) as VapidKeys;
    if (parsed.publicKey && parsed.privateKey) return parsed;
  }

  const generated = webpush.generateVAPIDKeys();
  fs.writeFileSync(vapidPath, JSON.stringify(generated, null, 2), 'utf-8');
  return generated;
}

const vapidKeys = loadOrCreateVapidKeys();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'mailto:alerts@daluyong.local',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

export function getPublicVapidKey(): string {
  return vapidKeys.publicKey;
}

export function savePushSubscription(
  subscription: { endpoint: string; keys: Record<string, string> },
  watchedLocations: WatchedLocation[]
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO push_subscriptions (endpoint, keys_json, watched_json, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       keys_json = excluded.keys_json,
       watched_json = excluded.watched_json`
  ).run(
    subscription.endpoint,
    JSON.stringify(subscription.keys),
    JSON.stringify(watchedLocations),
    now
  );
}

export function removePushSubscription(endpoint: string): void {
  db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
}

export async function sendTestPush(endpoint: string): Promise<boolean> {
  const row = db
    .prepare('SELECT endpoint, keys_json FROM push_subscriptions WHERE endpoint = ?')
    .get(endpoint) as { endpoint: string; keys_json: string } | undefined;

  if (!row) return false;

  const payload = JSON.stringify({
    title: 'Daluyong Live Alert Test',
    body: 'Push notifications are active. You will be alerted if any watched location reaches Advisory or Danger.',
    url: '/',
  });

  await webpush.sendNotification(
    {
      endpoint: row.endpoint,
      keys: JSON.parse(row.keys_json) as { p256dh: string; auth: string },
    },
    payload
  );
  return true;
}

let pollerHandle: NodeJS.Timeout | null = null;

export function startPushAlertPoller(): void {
  if (pollerHandle) return;

  const runCheck = async () => {
    const subs = db
      .prepare('SELECT id, endpoint, keys_json, watched_json, last_notified_json FROM push_subscriptions')
      .all() as Array<{
      id: number;
      endpoint: string;
      keys_json: string;
      watched_json: string;
      last_notified_json: string;
    }>;

    for (const sub of subs) {
      let watched: WatchedLocation[] = [];
      let lastNotified: Record<string, number> = {};
      try {
        watched = JSON.parse(sub.watched_json) as WatchedLocation[];
        lastNotified = JSON.parse(sub.last_notified_json || '{}') as Record<string, number>;
      } catch {
        continue;
      }

      for (const loc of watched.slice(0, 8)) {
        try {
          const intel = await getLocationIntelligence(loc.latitude, loc.longitude, loc.name);
          if (intel.risk.level === 'advisory' || intel.risk.level === 'danger') {
            const lastSent = lastNotified[loc.id] ?? 0;
            // Cooldown of 3 hours per location
            if (Date.now() - lastSent > 3 * 60 * 60 * 1000) {
              await webpush.sendNotification(
                {
                  endpoint: sub.endpoint,
                  keys: JSON.parse(sub.keys_json) as { p256dh: string; auth: string },
                },
                JSON.stringify({
                  title: `${intel.risk.level.toUpperCase()}: ${loc.name}`,
                  body: intel.risk.summaryEn,
                  url: '/',
                })
              );
              lastNotified[loc.id] = Date.now();
              db.prepare('UPDATE push_subscriptions SET last_notified_json = ? WHERE id = ?').run(
                JSON.stringify(lastNotified),
                sub.id
              );
            }
          }
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            removePushSubscription(sub.endpoint);
            break;
          }
        }
      }
    }
  };

  // Poll every 15 minutes
  pollerHandle = setInterval(() => {
    void runCheck();
  }, 15 * 60 * 1000);
}
