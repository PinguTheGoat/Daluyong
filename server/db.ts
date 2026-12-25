import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'tracker.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS flood_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_name TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    category TEXT NOT NULL,
    severity TEXT NOT NULL,
    description TEXT NOT NULL,
    reporter_name TEXT NOT NULL DEFAULT 'Anonymous',
    confirmations INTEGER NOT NULL DEFAULT 1,
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS evacuation_centers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    region TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    capacity INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    contact TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    endpoint TEXT NOT NULL UNIQUE,
    keys_json TEXT NOT NULL,
    watched_json TEXT NOT NULL DEFAULT '[]',
    last_notified_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
`);

const countRow = db.prepare('SELECT COUNT(*) as cnt FROM evacuation_centers').get() as { cnt: number };

if (countRow.cnt === 0) {
  const now = new Date().toISOString();
  const seedCenters = [
    ['Marikina Sports Center', 'Marikina City', 'Metro Manila', 14.6352, 121.0977, 1500, 'open', 'Marikina Rescue 161'],
    ['Navotas City Evacuation Center', 'Navotas City', 'Metro Manila', 14.6644, 120.9422, 800, 'open', 'Navotas DRRMO (02) 8281-1111'],
    ['Malabon Sports Complex', 'Malabon City', 'Metro Manila', 14.6685, 120.9571, 900, 'open', 'Malabon CDRRMO (02) 8281-4999'],
    ['Hagonoy Municipal Evacuation Hub', 'Hagonoy, Bulacan', 'Central Luzon', 14.8384, 120.7351, 650, 'open', 'Hagonoy MDRRMO'],
    ['Bacoor Strike Gymnasium', 'Bacoor, Cavite', 'CALABARZON', 14.4488, 120.9542, 1200, 'open', 'Bacoor DRRMO (046) 417-0727'],
    ['Tacloban City Astrodome', 'Tacloban City', 'Eastern Visayas', 11.2367, 125.0029, 2500, 'open', 'Tacloban CDRRMO'],
    ['Albay Astrodome', 'Legazpi City, Albay', 'Bicol Region', 13.1408, 123.7336, 1800, 'open', 'APSEMO Albay'],
    ['Cebu City Sports Center', 'Cebu City', 'Central Visayas', 10.3016, 123.8942, 2200, 'open', 'Cebu CDRRMO'],
    ['Iloilo Sports Complex', 'Iloilo City', 'Western Visayas', 10.7138, 122.5674, 1600, 'open', 'Iloilo CDRRMO'],
    ['Almendras Gym (Davao Recreation Center)', 'Davao City', 'Davao Region', 7.0686, 125.6052, 1400, 'open', 'Davao Central 911'],
    ['Dagupan People’s Astrodome', 'Dagupan City', 'Ilocos Region', 16.0439, 120.3358, 1200, 'open', 'Dagupan CDRRMO'],
    ['Tuguegarao People’s Gymnasium', 'Tuguegarao City', 'Cagayan Valley', 17.6132, 121.727, 1300, 'standby', 'Tuguegarao CDRRMO'],
  ] as const;

  const insert = db.prepare(
    `INSERT INTO evacuation_centers (name, city, region, latitude, longitude, capacity, status, contact, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const row of seedCenters) {
    insert.run(...row, now);
  }
}

export function getDataDir(): string {
  return DATA_DIR;
}
