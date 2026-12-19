// SQLite storage using Node's built-in driver (no native build step needed).
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DATA_DIR || path.join(here, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'silent-closet.db');

export function openDb() {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS boutiques (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Pune',
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  cleaning_partner TEXT NOT NULL DEFAULT '',
  cleaning_cost INTEGER NOT NULL DEFAULT 600,
  markdown_pct INTEGER NOT NULL DEFAULT 55,
  fee_pct INTEGER NOT NULL DEFAULT 15,
  deposit_pct INTEGER NOT NULL DEFAULT 25,
  welcome_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('owner','client')),
  subject_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pieces (
  id INTEGER PRIMARY KEY,
  boutique_id INTEGER NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT '',
  bust REAL, waist REAL, length REAL,
  colour TEXT NOT NULL DEFAULT '',
  fabric TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  occasions TEXT NOT NULL DEFAULT '[]',
  retail_price INTEGER NOT NULL,
  cost_price INTEGER,
  styling_fee INTEGER NOT NULL,
  deposit INTEGER NOT NULL DEFAULT 0,
  received_date TEXT NOT NULL,
  enrolled_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available',
  photos TEXT NOT NULL DEFAULT '[]',
  last_cleaned_at TEXT,
  sold_price INTEGER,
  closed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY,
  boutique_id INTEGER NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  bust REAL, waist REAL, height REAL,
  preferences TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  invite_token TEXT NOT NULL UNIQUE,
  pin_hash TEXT,
  status TEXT NOT NULL DEFAULT 'invited',
  discretion TEXT NOT NULL DEFAULT '{}',
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY,
  boutique_id INTEGER NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  occasion TEXT NOT NULL,
  event_date TEXT NOT NULL,
  days_needed INTEGER NOT NULL DEFAULT 3,
  budget_max INTEGER NOT NULL DEFAULT 0,
  categories TEXT NOT NULL DEFAULT '[]',
  colours TEXT NOT NULL DEFAULT '[]',
  size TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'client',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS offers (
  id INTEGER PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent',
  decline_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  responded_at TEXT
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  boutique_id INTEGER NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
  piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  offer_id INTEGER REFERENCES offers(id) ON DELETE SET NULL,
  occasion TEXT NOT NULL DEFAULT '',
  fitting_mode TEXT NOT NULL DEFAULT 'boutique',
  fitting_at TEXT,
  handover_date TEXT NOT NULL,
  event_date TEXT NOT NULL,
  return_due TEXT NOT NULL,
  returned_at TEXT,
  fee INTEGER NOT NULL,
  deposit INTEGER NOT NULL DEFAULT 0,
  deposit_status TEXT NOT NULL DEFAULT 'pending',
  damage_charge INTEGER NOT NULL DEFAULT 0,
  condition_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cleanings (
  id INTEGER PRIMARY KEY,
  piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
  partner TEXT NOT NULL DEFAULT '',
  cost INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT NOT NULL,
  completed_at TEXT,
  seal_ref TEXT
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY,
  boutique_id INTEGER NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
  client_id INTEGER,
  audience TEXT NOT NULL DEFAULT 'owner',
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  link TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pieces_b ON pieces(boutique_id);
CREATE INDEX IF NOT EXISTS idx_clients_b ON clients(boutique_id);
CREATE INDEX IF NOT EXISTS idx_requests_b ON requests(boutique_id);
CREATE INDEX IF NOT EXISTS idx_bookings_b ON bookings(boutique_id);
CREATE INDEX IF NOT EXISTS idx_offers_r ON offers(request_id);
CREATE INDEX IF NOT EXISTS idx_activity_b ON activity(boutique_id, audience);
`;
