import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { openDb, UPLOAD_DIR } from './db.js';
import { DEMO } from './seed.js';
import {
  randomToken, hashSecret, verifySecret, todayISO, addDays, daysBetween,
  parseJSON, scoreMatch, advise, CLEANING_BUFFER_DAYS, fmt,
} from './lib.js';

export const db = openDb();

// ---------------------------------------------------------------- helpers
const one = (sql, ...a) => db.prepare(sql).get(...a);
const all = (sql, ...a) => db.prepare(sql).all(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const fail = (status, msg) => { throw new HttpError(status, msg); };
const wrap = (fn) => (req, res) => {
  try {
    const out = fn(req, res);
    if (out !== undefined && !res.headersSent) res.json(out);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong. Please try again.' });
  }
};

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const COOKIE = { owner: 'sc_owner', client: 'sc_client' };
function startSession(res, kind, subjectId) {
  const token = randomToken();
  const days = kind === 'owner' ? 30 : 60;
  const expires = new Date(Date.now() + days * 86400000);
  run('INSERT INTO sessions (token, kind, subject_id, expires_at) VALUES (?,?,?,?)', token, kind, subjectId, expires.toISOString());
  res.setHeader('Set-Cookie', `${COOKIE[kind]}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${process.env.NODE_ENV === 'production' || res.req?.secure ? '; Secure' : ''}`);
}
function endSession(req, res, kind) {
  const t = cookies(req)[COOKIE[kind]];
  if (t) run('DELETE FROM sessions WHERE token = ?', t);
  res.setHeader('Set-Cookie', `${COOKIE[kind]}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}
function sessionSubject(req, kind) {
  const t = cookies(req)[COOKIE[kind]];
  if (!t) return null;
  const s = one('SELECT * FROM sessions WHERE token = ? AND kind = ?', t, kind);
  if (!s || s.expires_at < new Date().toISOString()) return null;
  return s.subject_id;
}
function requireOwner(req, _res, next) {
  const id = sessionSubject(req, 'owner');
  const b = id && one('SELECT * FROM boutiques WHERE id = ?', id);
  if (!b) return _res.status(401).json({ error: 'Please sign in.' });
  req.boutique = b; next();
}
function requireClient(req, res, next) {
  const id = sessionSubject(req, 'client');
  const c = id && one('SELECT * FROM clients WHERE id = ?', id);
  if (!c || c.status === 'paused') return res.status(401).json({ error: 'Your private access has expired. Please open your invitation link again.' });
  req.client = c;
  req.boutique = one('SELECT * FROM boutiques WHERE id = ?', c.boutique_id);
  run('UPDATE clients SET last_seen_at = datetime(\'now\') WHERE id = ?', c.id);
  next();
}

const nice = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const str = (v, max = 500) => (v == null ? '' : String(v).trim().slice(0, max));
const int = (v, d = 0) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : d; };
const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const arr = (v) => (Array.isArray(v) ? v.map((x) => str(x, 60)).filter(Boolean).slice(0, 12) : []);

function log(boutiqueId, kind, text, { link = null, clientId = null, audience = 'owner' } = {}) {
  run('INSERT INTO activity (boutique_id, client_id, audience, kind, text, link) VALUES (?,?,?,?,?,?)', boutiqueId, clientId, audience, kind, text, link);
}

// ---------------------------------------------------------------- serializers
function pieceRow(p) {
  return {
    ...p,
    photos: parseJSON(p.photos, []),
    occasions: parseJSON(p.occasions, []),
  };
}
function boutiquePublic(b) {
  const { password_hash, ...rest } = b;
  return rest;
}
function clientRow(c) {
  const { pin_hash, ...rest } = c;
  return { ...rest, has_pin: !!pin_hash, discretion: parseJSON(c.discretion, {}) };
}
function requestRow(r) {
  return { ...r, categories: parseJSON(r.categories, []), colours: parseJSON(r.colours, []) };
}
/** What a client is allowed to see about a piece — never cost, age or stock status. */
function pieceForClient(p, boutique) {
  const x = pieceRow(p);
  return {
    id: x.id, code: x.code, title: x.title, category: x.category, size: x.size,
    bust: x.bust, waist: x.waist, length: x.length, colour: x.colour, fabric: x.fabric,
    description: x.description, photos: x.photos, styling_fee: x.styling_fee, deposit: x.deposit,
    retail_price: x.retail_price, last_cleaned_at: x.last_cleaned_at, cleaning_partner: boutique.cleaning_partner,
  };
}

// ---------------------------------------------------------------- domain logic
function pieceStats(pieceId, boutique) {
  const since = addDays(todayISO(), -60);
  const worn = all(`SELECT b.*, (SELECT cost FROM cleanings c WHERE c.booking_id = b.id ORDER BY id DESC LIMIT 1) AS clean_cost
    FROM bookings b WHERE piece_id = ? AND status IN ('with_client','returned','completed')`, pieceId);
  const gross = worn.reduce((s, b) => s + b.fee + b.damage_charge, 0);
  const cleaning = worn.reduce((s, b) => s + (b.clean_cost ?? boutique.cleaning_cost), 0);
  const recentOffers = one('SELECT COUNT(*) n FROM offers WHERE piece_id = ? AND date(created_at) >= ?', pieceId, since).n;
  const recentBookings = one(`SELECT COUNT(*) n FROM bookings WHERE piece_id = ? AND status != 'cancelled' AND date(created_at) >= ?`, pieceId, since).n;
  return { uses: worn.length, gross, cleaning, netRecovered: gross - cleaning, recentOffers, recentBookings };
}

function withAdvice(p, boutique) {
  const piece = pieceRow(p);
  const stats = pieceStats(p.id, boutique);
  return { ...piece, stats, advice: advise(piece, boutique, stats) };
}

/** Dates a piece is blocked: from handover to return + cleaning buffer. */
function blockedWindows(pieceId, excludeBookingId = 0) {
  return all(`SELECT id, handover_date, return_due, status FROM bookings
    WHERE piece_id = ? AND id != ? AND status IN ('confirmed','with_client','returned')`, pieceId, excludeBookingId)
    .map((b) => ({ from: b.handover_date, to: addDays(b.return_due, CLEANING_BUFFER_DAYS), booking_id: b.id }));
}
function windowFor(eventDate, daysNeeded) {
  const handover = addDays(eventDate, -1);
  return { handover, returnDue: addDays(handover, Math.max(1, daysNeeded)) };
}
function isFree(pieceId, from, to, excludeBookingId = 0) {
  return !blockedWindows(pieceId, excludeBookingId).some((w) => !(to < w.from || from > w.to));
}

function recomputePieceStatus(pieceId) {
  const p = one('SELECT status FROM pieces WHERE id = ?', pieceId);
  if (!p || ['paused', 'sold', 'marked_down'].includes(p.status)) return;
  let status = 'available';
  if (one('SELECT 1 FROM cleanings WHERE piece_id = ? AND completed_at IS NULL', pieceId)) status = 'cleaning';
  else if (one(`SELECT 1 FROM bookings WHERE piece_id = ? AND status = 'with_client'`, pieceId)) status = 'with_client';
  else if (one(`SELECT 1 FROM bookings WHERE piece_id = ? AND status = 'confirmed'`, pieceId)) status = 'reserved';
  run('UPDATE pieces SET status = ? WHERE id = ?', status, pieceId);
}

function nextPieceCode(boutiqueId, category) {
  const prefix = { Lehenga: 'LH', Saree: 'SR', Anarkali: 'AN', 'Festive set': 'FS', 'Indo-western': 'IW', Gown: 'GW' }[category] || 'PC';
  const n = one('SELECT COUNT(*) n FROM pieces WHERE boutique_id = ?', boutiqueId).n + 1;
  return `${prefix}-${String(100 + n)}`;
}

function inviteMessage(boutique, client, origin) {
  const first = client.name.split(' ')[0];
  return `Hi ${first}, this is ${boutique.owner_name.split(' ')[0]} from ${boutique.name}. I've opened a private styling room for you — just for our regular clients, nothing public. Tell me about your next occasion and I'll quietly set aside a few pieces I think you'll love: ${origin}/p/${client.invite_token}`;
}

// ---------------------------------------------------------------- app
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind a hosting proxy (Railway, Render…): trust one hop so req.secure / req.protocol reflect HTTPS.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '14mb' }));
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false }));

  const origin = (req) => process.env.PUBLIC_URL || `${req.protocol}://${req.get('x-forwarded-host') || req.get('host')}`;

  // ------------------------------------------------ auth (boutique owners)
  app.post('/api/auth/register', wrap((req, res) => {
    const b = req.body || {};
    const email = str(b.email, 120).toLowerCase();
    if (!str(b.boutiqueName) || !str(b.ownerName)) fail(400, 'Please add your boutique and your name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'Please enter a valid email.');
    if (str(b.password).length < 8) fail(400, 'Use a password of at least 8 characters.');
    if (one('SELECT 1 FROM boutiques WHERE email = ?', email)) fail(409, 'An account with this email already exists.');
    const r = run(`INSERT INTO boutiques (name, area, city, owner_name, email, phone, password_hash, cleaning_partner, welcome_note)
      VALUES (?,?,?,?,?,?,?,?,?)`, str(b.boutiqueName, 80), str(b.area, 80), str(b.city, 40) || 'Pune', str(b.ownerName, 80), email,
      str(b.phone, 20), hashSecret(b.password), str(b.cleaningPartner, 80),
      'Everything here is just between us. Each piece is professionally dry-cleaned and sealed before it reaches you, and again after.');
    startSession(res, 'owner', Number(r.lastInsertRowid));
    return { ok: true };
  }));
  app.post('/api/auth/login', wrap((req, res) => {
    const b = one('SELECT * FROM boutiques WHERE email = ?', str(req.body?.email, 120).toLowerCase());
    if (!b || !verifySecret(req.body?.password ?? '', b.password_hash)) fail(401, 'That email and password do not match.');
    startSession(res, 'owner', b.id);
    return { ok: true };
  }));
  app.post('/api/auth/logout', wrap((req, res) => { endSession(req, res, 'owner'); return { ok: true }; }));

  // ------------------------------------------------ client access (invite link + PIN)
  const attempts = new Map();
  app.get('/api/access/:token', wrap((req) => {
    const c = one('SELECT * FROM clients WHERE invite_token = ?', req.params.token);
    if (!c || c.status === 'paused') fail(404, 'This invitation is no longer active. Please ask your boutique for a fresh link.');
    const b = one('SELECT name, area, owner_name FROM boutiques WHERE id = ?', c.boutique_id);
    return { first_name: c.name.split(' ')[0], has_pin: !!c.pin_hash, boutique: b };
  }));
  app.post('/api/access/:token', wrap((req, res) => {
    const c = one('SELECT * FROM clients WHERE invite_token = ?', req.params.token);
    if (!c || c.status === 'paused') fail(404, 'This invitation is no longer active.');
    const pin = str(req.body?.pin, 6);
    const a = attempts.get(c.id) || { n: 0, until: 0 };
    if (a.until > Date.now()) fail(429, 'Too many attempts. Please wait a few minutes.');
    if (!c.pin_hash) {
      if (!/^\d{4}$/.test(pin)) fail(400, 'Choose a 4-digit PIN.');
      run(`UPDATE clients SET pin_hash = ?, status = 'active' WHERE id = ?`, hashSecret(pin), c.id);
      log(c.boutique_id, 'client', `${c.name} opened her private styling room`, { link: `/studio/clients/${c.id}` });
    } else if (!verifySecret(pin, c.pin_hash)) {
      a.n += 1; if (a.n >= 5) { a.until = Date.now() + 5 * 60000; a.n = 0; }
      attempts.set(c.id, a);
      fail(401, 'That PIN does not match.');
    }
    attempts.delete(c.id);
    startSession(res, 'client', c.id);
    return { ok: true };
  }));

  // ================================================= OWNER API
  const owner = express.Router();
  owner.use(requireOwner);

  owner.get('/me', wrap((req) => boutiquePublic(req.boutique)));
  owner.patch('/settings', wrap((req) => {
    const b = req.body || {};
    const cur = req.boutique;
    run(`UPDATE boutiques SET name=?, area=?, owner_name=?, phone=?, cleaning_partner=?, cleaning_cost=?, markdown_pct=?, fee_pct=?, deposit_pct=?, welcome_note=? WHERE id=?`,
      str(b.name ?? cur.name, 80) || cur.name, str(b.area ?? cur.area, 80), str(b.owner_name ?? cur.owner_name, 80) || cur.owner_name,
      str(b.phone ?? cur.phone, 20), str(b.cleaning_partner ?? cur.cleaning_partner, 80),
      Math.max(0, int(b.cleaning_cost, cur.cleaning_cost)), Math.min(90, Math.max(10, int(b.markdown_pct, cur.markdown_pct))),
      Math.min(50, Math.max(5, int(b.fee_pct, cur.fee_pct))), Math.min(100, Math.max(0, int(b.deposit_pct, cur.deposit_pct))),
      str(b.welcome_note ?? cur.welcome_note, 600), cur.id);
    if (b.new_password) {
      if (!verifySecret(b.current_password ?? '', cur.password_hash)) fail(400, 'Your current password is not right.');
      if (str(b.new_password).length < 8) fail(400, 'Use at least 8 characters.');
      run('UPDATE boutiques SET password_hash = ? WHERE id = ?', hashSecret(b.new_password), cur.id);
    }
    return boutiquePublic(one('SELECT * FROM boutiques WHERE id = ?', cur.id));
  }));

  owner.post('/uploads', wrap((req) => {
    const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(req.body?.dataUrl || '');
    if (!m) fail(400, 'Please upload a JPEG, PNG or WebP image.');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 8 * 1024 * 1024) fail(413, 'That image is too large.');
    const name = `${randomToken(12)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    return { url: `/uploads/${name}` };
  }));

  // ---------- dashboard
  owner.get('/dashboard', wrap((req) => {
    const b = req.boutique, today = todayISO();
    const pieces = all(`SELECT * FROM pieces WHERE boutique_id = ?`, b.id).map((p) => withAdvice(p, b));
    const live = pieces.filter((p) => !['sold', 'marked_down'].includes(p.status));
    const newRequests = all(`SELECT r.*, c.name AS client_name FROM requests r JOIN clients c ON c.id = r.client_id
      WHERE r.boutique_id = ? AND r.status IN ('new','curating') ORDER BY r.event_date`, b.id).map(requestRow);
    const awaiting = one(`SELECT COUNT(*) n FROM offers o JOIN requests r ON r.id = o.request_id WHERE r.boutique_id = ? AND o.status = 'sent'`, b.id).n;
    const bookings = all(`SELECT bk.*, p.title AS piece_title, p.photos AS piece_photos, c.name AS client_name FROM bookings bk
      JOIN pieces p ON p.id = bk.piece_id JOIN clients c ON c.id = bk.client_id
      WHERE bk.boutique_id = ? AND bk.status IN ('confirmed','with_client','returned')`, b.id);
    const cleanings = all(`SELECT cl.*, p.title AS piece_title FROM cleanings cl JOIN pieces p ON p.id = cl.piece_id
      WHERE p.boutique_id = ? AND cl.completed_at IS NULL`, b.id);

    const tasks = [];
    for (const r of newRequests) tasks.push({ kind: 'request', due: r.event_date, title: `Curate for ${r.client_name}`, detail: `${r.occasion} · ${nice(r.event_date)}`, link: `/studio/requests/${r.id}`, urgent: daysBetween(today, r.event_date) <= 10 });
    for (const bk of bookings) {
      if (bk.status === 'with_client' && bk.return_due <= today) tasks.push({ kind: 'return', due: bk.return_due, title: `${bk.piece_title} due back`, detail: `${bk.client_name} · ${bk.return_due < today ? 'overdue' : 'today'}`, link: `/studio/bookings`, urgent: true });
      if (bk.status === 'confirmed' && bk.handover_date <= addDays(today, 2)) tasks.push({ kind: 'handover', due: bk.handover_date, title: `Hand over ${bk.piece_title}`, detail: `${bk.client_name} · ${nice(bk.handover_date)}`, link: `/studio/bookings`, urgent: bk.handover_date <= today });
      if (bk.status === 'returned') tasks.push({ kind: 'deposit', due: bk.returned_at?.slice(0, 10) || today, title: `Settle deposit · ${bk.client_name}`, detail: `${bk.piece_title} back — check condition`, link: `/studio/bookings`, urgent: false });
    }
    for (const cl of cleanings) if (daysBetween(cl.sent_at, today) >= 3) tasks.push({ kind: 'cleaning', due: cl.sent_at, title: `Collect ${cl.piece_title} from cleaner`, detail: `Sent ${daysBetween(cl.sent_at, today)} days ago`, link: `/studio/care`, urgent: false });
    for (const p of live) if (p.advice.verdict === 'markdown') tasks.push({ kind: 'markdown', due: today, title: `Decide on ${p.title}`, detail: p.advice.label, link: `/studio/pieces/${p.id}`, urgent: false });
    tasks.sort((x, y) => Number(y.urgent) - Number(x.urgent) || x.due.localeCompare(y.due));

    const agenda = [];
    for (const bk of bookings) {
      if (bk.fitting_at && bk.fitting_at.slice(0, 10) >= today) agenda.push({ date: bk.fitting_at.slice(0, 10), time: bk.fitting_at.slice(11, 16), kind: 'fitting', title: `Fitting · ${bk.client_name}`, detail: `${bk.piece_title} · ${bk.fitting_mode === 'home' ? 'at her home' : 'at the boutique'}` });
      if (bk.status === 'confirmed' && bk.handover_date >= today) agenda.push({ date: bk.handover_date, kind: 'handover', title: `Handover · ${bk.client_name}`, detail: bk.piece_title });
      if (bk.status === 'with_client' && bk.return_due >= today) agenda.push({ date: bk.return_due, kind: 'return', title: `Due back · ${bk.client_name}`, detail: bk.piece_title });
    }
    agenda.sort((a, c) => (a.date + (a.time || '')).localeCompare(c.date + (c.time || '')));

    const impact = impactSummary(b);
    return {
      boutique: boutiquePublic(b),
      kpis: {
        live: live.length,
        available: live.filter((p) => p.status === 'available').length,
        openRequests: newRequests.length,
        awaitingClient: awaiting,
        out: bookings.filter((x) => x.status === 'with_client').length,
        netRecovered: impact.netRecovered,
        markdownBaseline: impact.markdownBaseline,
        activeClients: impact.funnel.activated,
      },
      tasks: tasks.slice(0, 8),
      agenda: agenda.slice(0, 8),
      requests: newRequests.slice(0, 5),
      spotlight: live.filter((p) => p.advice.verdict === 'watch').sort((a, c) => c.advice.weeksUnsold - a.advice.weeksUnsold).slice(0, 4),
      activity: all(`SELECT * FROM activity WHERE boutique_id = ? AND audience = 'owner' ORDER BY id DESC LIMIT 8`, b.id),
    };
  }));

  // ---------- pieces
  owner.get('/pieces', wrap((req) => {
    const b = req.boutique;
    return all('SELECT * FROM pieces WHERE boutique_id = ? ORDER BY created_at DESC, id DESC', b.id).map((p) => withAdvice(p, b));
  }));
  const pieceInput = (body, b, cur = {}) => {
    const title = str(body.title ?? cur.title, 100);
    const category = str(body.category ?? cur.category, 40);
    const retail = int(body.retail_price ?? cur.retail_price);
    if (!title) fail(400, 'Give the piece a name.');
    if (!category) fail(400, 'Choose a category.');
    if (retail <= 0) fail(400, 'Add the original retail price.');
    const fee = int(body.styling_fee ?? cur.styling_fee) || Math.round((retail * b.fee_pct) / 100 / 50) * 50;
    const received = isDate(body.received_date) ? body.received_date : cur.received_date || todayISO();
    return {
      title, category, size: str(body.size ?? cur.size, 20),
      bust: num(body.bust ?? cur.bust), waist: num(body.waist ?? cur.waist), length: num(body.length ?? cur.length),
      colour: str(body.colour ?? cur.colour, 60), fabric: str(body.fabric ?? cur.fabric, 80), description: str(body.description ?? cur.description, 1200),
      occasions: JSON.stringify(arr(body.occasions ?? parseJSON(cur.occasions, []))),
      retail_price: retail, cost_price: num(body.cost_price ?? cur.cost_price), styling_fee: fee,
      deposit: body.deposit != null && body.deposit !== '' ? int(body.deposit) : cur.deposit ?? Math.round((retail * b.deposit_pct) / 100 / 100) * 100,
      received_date: received,
      photos: JSON.stringify((Array.isArray(body.photos) ? body.photos : parseJSON(cur.photos, [])).filter((u) => typeof u === 'string' && u.startsWith('/')).slice(0, 8)),
    };
  };
  owner.post('/pieces', wrap((req) => {
    const b = req.boutique;
    const v = pieceInput(req.body || {}, b);
    const cleaned = isDate(req.body?.last_cleaned_at) ? req.body.last_cleaned_at : null;
    const r = run(`INSERT INTO pieces (boutique_id, code, title, category, size, bust, waist, length, colour, fabric, description, occasions,
      retail_price, cost_price, styling_fee, deposit, received_date, enrolled_date, photos, last_cleaned_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, b.id, nextPieceCode(b.id, v.category), v.title, v.category, v.size, v.bust, v.waist, v.length,
      v.colour, v.fabric, v.description, v.occasions, v.retail_price, v.cost_price, v.styling_fee, v.deposit, v.received_date, todayISO(), v.photos, cleaned);
    const id = Number(r.lastInsertRowid);
    if (!cleaned) {
      run('INSERT INTO cleanings (piece_id, partner, cost, sent_at) VALUES (?,?,?,?)', id, b.cleaning_partner, b.cleaning_cost, todayISO());
      recomputePieceStatus(id);
    }
    log(b.id, 'piece', `${v.title} added to your private edit`, { link: `/studio/pieces/${id}` });
    return withAdvice(one('SELECT * FROM pieces WHERE id = ?', id), b);
  }));
  const ownPiece = (req) => one('SELECT * FROM pieces WHERE id = ? AND boutique_id = ?', int(req.params.id), req.boutique.id) || fail(404, 'Piece not found.');
  owner.get('/pieces/:id', wrap((req) => {
    const b = req.boutique, p = ownPiece(req);
    return {
      piece: withAdvice(p, b),
      bookings: all(`SELECT bk.*, c.name AS client_name FROM bookings bk JOIN clients c ON c.id = bk.client_id WHERE piece_id = ? ORDER BY handover_date DESC`, p.id),
      offers: all(`SELECT o.*, c.name AS client_name, r.occasion, r.event_date FROM offers o JOIN requests r ON r.id = o.request_id JOIN clients c ON c.id = r.client_id WHERE o.piece_id = ? ORDER BY o.id DESC`, p.id),
      cleanings: all('SELECT * FROM cleanings WHERE piece_id = ? ORDER BY sent_at DESC, id DESC', p.id),
      blocked: blockedWindows(p.id),
    };
  }));
  owner.patch('/pieces/:id', wrap((req) => {
    const b = req.boutique, p = ownPiece(req), body = req.body || {};
    if (body.action) {
      const active = one(`SELECT 1 FROM bookings WHERE piece_id = ? AND status IN ('confirmed','with_client','returned')`, p.id);
      if (body.action === 'pause') run(`UPDATE pieces SET status = 'paused' WHERE id = ?`, p.id);
      else if (body.action === 'resume') { run(`UPDATE pieces SET status = 'available', closed_at = NULL, sold_price = NULL WHERE id = ?`, p.id); recomputePieceStatus(p.id); }
      else if (body.action === 'sold' || body.action === 'marked_down') {
        if (active) fail(409, 'This piece has an active booking. Finish or cancel it first.');
        const price = int(body.price);
        if (price <= 0) fail(400, 'Add the sale price.');
        run('UPDATE pieces SET status = ?, sold_price = ?, closed_at = ? WHERE id = ?', body.action, price, todayISO(), p.id);
        run(`UPDATE offers SET status = 'withdrawn' WHERE piece_id = ? AND status = 'sent'`, p.id);
        log(b.id, 'piece', `${p.title} ${body.action === 'sold' ? 'sold' : 'moved to markdown'} at ₹${fmt(price)}`, { link: `/studio/pieces/${p.id}` });
      } else fail(400, 'Unknown action.');
    } else {
      const v = pieceInput(body, b, p);
      run(`UPDATE pieces SET title=?, category=?, size=?, bust=?, waist=?, length=?, colour=?, fabric=?, description=?, occasions=?,
        retail_price=?, cost_price=?, styling_fee=?, deposit=?, received_date=?, photos=? WHERE id=?`,
        v.title, v.category, v.size, v.bust, v.waist, v.length, v.colour, v.fabric, v.description, v.occasions,
        v.retail_price, v.cost_price, v.styling_fee, v.deposit, v.received_date, v.photos, p.id);
    }
    return withAdvice(one('SELECT * FROM pieces WHERE id = ?', p.id), b);
  }));
  owner.delete('/pieces/:id', wrap((req) => {
    const p = ownPiece(req);
    if (one('SELECT 1 FROM bookings WHERE piece_id = ?', p.id)) fail(409, 'This piece has booking history. Mark it sold or marked down instead, so your impact numbers stay true.');
    run('DELETE FROM pieces WHERE id = ?', p.id);
    return { ok: true };
  }));

  // ---------- clients
  const clientSummarySql = `SELECT c.*,
    (SELECT COUNT(*) FROM requests r WHERE r.client_id = c.id) AS request_count,
    (SELECT COUNT(*) FROM bookings bk WHERE bk.client_id = c.id AND bk.status != 'cancelled') AS booking_count,
    (SELECT MAX(event_date) FROM requests r WHERE r.client_id = c.id) AS last_occasion
    FROM clients c WHERE c.boutique_id = ?`;
  owner.get('/clients', wrap((req) => all(clientSummarySql + ' ORDER BY c.name', req.boutique.id).map((c) => ({ ...clientRow(c), invite_url: `${origin(req)}/p/${c.invite_token}`, invite_message: inviteMessage(req.boutique, c, origin(req)) }))));
  owner.post('/clients', wrap((req) => {
    const b = req.boutique, body = req.body || {};
    const name = str(body.name, 80);
    if (!name) fail(400, 'Add her name.');
    const r = run(`INSERT INTO clients (boutique_id, name, phone, size, bust, waist, height, preferences, notes, invite_token, discretion)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`, b.id, name, str(body.phone, 20), str(body.size, 10), num(body.bust), num(body.waist), num(body.height),
      str(body.preferences, 400), str(body.notes, 800), randomToken(9), JSON.stringify({ discreet_packaging: true, no_social: true, contact_window: 'Any time' }));
    const c = one('SELECT * FROM clients WHERE id = ?', Number(r.lastInsertRowid));
    log(b.id, 'client', `${name} added to your private client list`, { link: `/studio/clients/${c.id}` });
    return { ...clientRow(c), invite_url: `${origin(req)}/p/${c.invite_token}`, invite_message: inviteMessage(b, c, origin(req)) };
  }));
  const ownClient = (req) => one('SELECT * FROM clients WHERE id = ? AND boutique_id = ?', int(req.params.id), req.boutique.id) || fail(404, 'Client not found.');
  owner.get('/clients/:id', wrap((req) => {
    const c = ownClient(req);
    return {
      client: { ...clientRow(c), invite_url: `${origin(req)}/p/${c.invite_token}`, invite_message: inviteMessage(req.boutique, c, origin(req)) },
      requests: all('SELECT * FROM requests WHERE client_id = ? ORDER BY event_date DESC', c.id).map(requestRow),
      bookings: all(`SELECT bk.*, p.title AS piece_title, p.photos AS piece_photos FROM bookings bk JOIN pieces p ON p.id = bk.piece_id WHERE bk.client_id = ? ORDER BY handover_date DESC`, c.id),
      declined: all(`SELECT o.decline_reason, p.title, o.responded_at FROM offers o JOIN requests r ON r.id = o.request_id JOIN pieces p ON p.id = o.piece_id WHERE r.client_id = ? AND o.status = 'declined' ORDER BY o.id DESC`, c.id),
    };
  }));
  owner.patch('/clients/:id', wrap((req) => {
    const c = ownClient(req), body = req.body || {};
    if (body.action === 'reset_pin') run(`UPDATE clients SET pin_hash = NULL WHERE id = ?`, c.id);
    else if (body.action === 'new_link') { run('UPDATE clients SET invite_token = ? WHERE id = ?', randomToken(9), c.id); run(`DELETE FROM sessions WHERE kind='client' AND subject_id = ?`, c.id); }
    else if (body.action === 'pause') { run(`UPDATE clients SET status = 'paused' WHERE id = ?`, c.id); run(`DELETE FROM sessions WHERE kind='client' AND subject_id = ?`, c.id); }
    else if (body.action === 'resume') run(`UPDATE clients SET status = ? WHERE id = ?`, c.pin_hash ? 'active' : 'invited', c.id);
    else {
      run(`UPDATE clients SET name=?, phone=?, size=?, bust=?, waist=?, height=?, preferences=?, notes=? WHERE id=?`,
        str(body.name ?? c.name, 80) || c.name, str(body.phone ?? c.phone, 20), str(body.size ?? c.size, 10), num(body.bust ?? c.bust), num(body.waist ?? c.waist),
        num(body.height ?? c.height), str(body.preferences ?? c.preferences, 400), str(body.notes ?? c.notes, 800), c.id);
    }
    const n = one('SELECT * FROM clients WHERE id = ?', c.id);
    return { ...clientRow(n), invite_url: `${origin(req)}/p/${n.invite_token}`, invite_message: inviteMessage(req.boutique, n, origin(req)) };
  }));

  // ---------- requests & matching
  owner.get('/requests', wrap((req) => all(`SELECT r.*, c.name AS client_name,
      (SELECT COUNT(*) FROM offers o WHERE o.request_id = r.id) AS offer_count,
      (SELECT COUNT(*) FROM offers o WHERE o.request_id = r.id AND o.status = 'declined') AS declined_count
      FROM requests r JOIN clients c ON c.id = r.client_id WHERE r.boutique_id = ? ORDER BY
      CASE r.status WHEN 'new' THEN 0 WHEN 'curating' THEN 1 WHEN 'sent' THEN 2 WHEN 'accepted' THEN 3 ELSE 4 END, r.event_date`, req.boutique.id).map(requestRow)));
  owner.post('/requests', wrap((req) => {
    const b = req.boutique, body = req.body || {};
    const c = one('SELECT * FROM clients WHERE id = ? AND boutique_id = ?', int(body.client_id), b.id) || fail(400, 'Choose a client.');
    const id = createRequest(b, c, body, 'owner');
    return { id };
  }));
  const ownRequest = (req) => one('SELECT * FROM requests WHERE id = ? AND boutique_id = ?', int(req.params.id), req.boutique.id) || fail(404, 'Request not found.');
  owner.get('/requests/:id', wrap((req) => {
    const b = req.boutique, r = requestRow(ownRequest(req));
    if (r.status === 'new') { run(`UPDATE requests SET status = 'curating' WHERE id = ?`, r.id); r.status = 'curating'; }
    const client = one('SELECT * FROM clients WHERE id = ?', r.client_id);
    const offers = all(`SELECT o.*, p.title, p.photos, p.styling_fee, p.size, p.category FROM offers o JOIN pieces p ON p.id = o.piece_id WHERE o.request_id = ? ORDER BY o.id`, r.id)
      .map((o) => ({ ...o, photos: parseJSON(o.photos, []) }));
    const offeredIds = new Set(offers.filter((o) => o.status !== 'withdrawn').map((o) => o.piece_id));
    const declinedBefore = new Set(all(`SELECT o.piece_id FROM offers o JOIN requests r2 ON r2.id = o.request_id WHERE r2.client_id = ? AND o.status = 'declined'`, client.id).map((x) => x.piece_id));
    const wornBefore = new Set(all(`SELECT piece_id FROM bookings WHERE client_id = ? AND status != 'cancelled'`, client.id).map((x) => x.piece_id));
    const { handover, returnDue } = windowFor(r.event_date, r.days_needed);
    const candidates = all(`SELECT * FROM pieces WHERE boutique_id = ? AND status NOT IN ('sold','marked_down','paused')`, b.id)
      .map((p) => {
        const piece = withAdvice(p, b);
        const m = scoreMatch(piece, r, client, { previouslyDeclined: declinedBefore.has(p.id), previouslyWorn: wornBefore.has(p.id) });
        const free = isFree(p.id, handover, addDays(returnDue, CLEANING_BUFFER_DAYS));
        return { ...piece, match: { ...m, free }, already_offered: offeredIds.has(p.id) };
      })
      .sort((x, y) => Number(y.match.free) - Number(x.match.free) || y.match.score - x.match.score);
    return { request: r, client: clientRow(client), offers, candidates, window: { handover, returnDue } };
  }));
  owner.post('/requests/:id/offers', wrap((req) => {
    const b = req.boutique, r = ownRequest(req), body = req.body || {};
    const ids = (Array.isArray(body.piece_ids) ? body.piece_ids : []).map((x) => int(x)).slice(0, 4);
    if (!ids.length) fail(400, 'Choose at least one piece.');
    const note = str(body.note, 600);
    for (const pid of ids) {
      const p = one(`SELECT * FROM pieces WHERE id = ? AND boutique_id = ? AND status NOT IN ('sold','marked_down','paused')`, pid, b.id);
      if (!p) fail(400, 'One of those pieces is no longer available.');
      if (one(`SELECT 1 FROM offers WHERE request_id = ? AND piece_id = ? AND status IN ('sent','accepted')`, r.id, pid)) continue;
      run('INSERT INTO offers (request_id, piece_id, note) VALUES (?,?,?)', r.id, pid, note);
    }
    run(`UPDATE requests SET status = 'sent' WHERE id = ? AND status IN ('new','curating','sent')`, r.id);
    const c = one('SELECT * FROM clients WHERE id = ?', r.client_id);
    log(b.id, 'selection', `${b.owner_name.split(' ')[0]} has set aside ${ids.length === 1 ? 'a piece' : `${ids.length} pieces`} for your ${r.occasion.toLowerCase()}`, { audience: 'client', clientId: c.id, link: `/salon/occasions/${r.id}` });
    log(b.id, 'selection', `Private selection sent to ${c.name} (${ids.length})`, { link: `/studio/requests/${r.id}` });
    const first = c.name.split(' ')[0];
    return { ok: true, nudge: `Hi ${first}, I've set aside ${ids.length === 1 ? 'something' : 'a few pieces'} for your ${r.occasion.toLowerCase()} — have a look whenever you're free: ${origin(req)}/p/${c.invite_token}` , phone: c.phone };
  }));
  owner.patch('/requests/:id', wrap((req) => {
    const r = ownRequest(req);
    if (req.body?.status === 'closed') { run(`UPDATE requests SET status = 'closed' WHERE id = ?`, r.id); run(`UPDATE offers SET status = 'withdrawn' WHERE request_id = ? AND status = 'sent'`, r.id); }
    else if (req.body?.status === 'curating') run(`UPDATE requests SET status = 'curating' WHERE id = ?`, r.id);
    return { ok: true };
  }));
  owner.patch('/offers/:id', wrap((req) => {
    const o = one(`SELECT o.* FROM offers o JOIN requests r ON r.id = o.request_id WHERE o.id = ? AND r.boutique_id = ?`, int(req.params.id), req.boutique.id) || fail(404, 'Not found.');
    if (req.body?.status === 'withdrawn' && o.status === 'sent') run(`UPDATE offers SET status = 'withdrawn' WHERE id = ?`, o.id);
    return { ok: true };
  }));

  // ---------- bookings
  owner.get('/bookings', wrap((req) => all(`SELECT bk.*, p.title AS piece_title, p.code AS piece_code, p.photos AS piece_photos, p.last_cleaned_at,
      c.name AS client_name, c.phone AS client_phone, c.discretion AS client_discretion,
      (SELECT 1 FROM cleanings cl WHERE cl.piece_id = p.id AND cl.completed_at IS NULL) AS piece_in_cleaning
      FROM bookings bk JOIN pieces p ON p.id = bk.piece_id JOIN clients c ON c.id = bk.client_id
      WHERE bk.boutique_id = ? ORDER BY CASE bk.status WHEN 'with_client' THEN 0 WHEN 'returned' THEN 1 WHEN 'confirmed' THEN 2 ELSE 3 END, bk.handover_date`, req.boutique.id)
    .map((x) => ({ ...x, piece_photos: parseJSON(x.piece_photos, []), client_discretion: parseJSON(x.client_discretion, {}) }))));
  owner.patch('/bookings/:id', wrap((req) => {
    const b = req.boutique, body = req.body || {};
    const bk = one('SELECT * FROM bookings WHERE id = ? AND boutique_id = ?', int(req.params.id), b.id) || fail(404, 'Booking not found.');
    const p = one('SELECT * FROM pieces WHERE id = ?', bk.piece_id);
    const c = one('SELECT * FROM clients WHERE id = ?', bk.client_id);
    const today = todayISO();
    switch (body.action) {
      case 'fitting': {
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.fitting_at || '')) fail(400, 'Pick a fitting date and time.');
        run('UPDATE bookings SET fitting_at = ?, fitting_mode = ? WHERE id = ?', body.fitting_at, body.fitting_mode === 'home' ? 'home' : 'boutique', bk.id);
        log(b.id, 'booking', `Your fitting for ${p.title} is set for ${body.fitting_at.replace('T', ' at ')}`, { audience: 'client', clientId: c.id, link: '/salon/wardrobe' });
        break;
      }
      case 'handover': {
        if (bk.status !== 'confirmed') fail(409, 'This booking is not waiting for handover.');
        if (one('SELECT 1 FROM cleanings WHERE piece_id = ? AND completed_at IS NULL', p.id)) fail(409, 'This piece is still at the cleaner. Mark the cleaning complete before handing it over.');
        if (!p.last_cleaned_at) fail(409, 'Log a professional cleaning for this piece before handing it over.');
        run(`UPDATE bookings SET status = 'with_client', deposit_status = 'held', handover_date = ? WHERE id = ?`, today < bk.handover_date ? today : bk.handover_date, bk.id);
        log(b.id, 'booking', `${p.title} is with you. Hand-back by ${nice(bk.return_due)}.`, { audience: 'client', clientId: c.id, link: '/salon/wardrobe' });
        break;
      }
      case 'returned': {
        if (bk.status !== 'with_client') fail(409, 'This piece is not out with a client.');
        run(`UPDATE bookings SET status = 'returned', returned_at = ?, condition_notes = ? WHERE id = ?`, today, str(body.condition_notes, 600), bk.id);
        run('INSERT INTO cleanings (piece_id, booking_id, partner, cost, sent_at) VALUES (?,?,?,?,?)', p.id, bk.id, b.cleaning_partner, b.cleaning_cost, today);
        log(b.id, 'booking', `${p.title} returned by ${c.name} and sent for cleaning`, { link: '/studio/care' });
        break;
      }
      case 'settle': {
        if (bk.status !== 'returned') fail(409, 'Mark the piece as returned first.');
        const dmg = Math.max(0, Math.min(bk.deposit, int(body.damage_charge)));
        run(`UPDATE bookings SET status = 'completed', damage_charge = ?, deposit_status = ?, condition_notes = ? WHERE id = ?`,
          dmg, dmg ? 'adjusted' : 'released', str(body.condition_notes ?? bk.condition_notes, 600), bk.id);
        log(b.id, 'booking', dmg ? `Your deposit for ${p.title} was settled (₹${fmt(bk.deposit - dmg)} returned).` : `Your full deposit of ₹${fmt(bk.deposit)} for ${p.title} has been released. Thank you!`, { audience: 'client', clientId: c.id, link: '/salon/wardrobe' });
        break;
      }
      case 'cancel': {
        if (!['confirmed'].includes(bk.status)) fail(409, 'Only upcoming bookings can be cancelled.');
        run(`UPDATE bookings SET status = 'cancelled', deposit_status = 'released' WHERE id = ?`, bk.id);
        if (bk.offer_id) run(`UPDATE offers SET status = 'withdrawn' WHERE id = ?`, bk.offer_id);
        log(b.id, 'booking', `Your reservation of ${p.title} was cancelled. ${b.owner_name.split(' ')[0]} will be in touch.`, { audience: 'client', clientId: c.id, link: '/salon/wardrobe' });
        break;
      }
      case 'payment': {
        run(`UPDATE bookings SET deposit_status = ? WHERE id = ?`, body.deposit_status === 'held' ? 'held' : bk.deposit_status, bk.id);
        break;
      }
      default: fail(400, 'Unknown action.');
    }
    recomputePieceStatus(p.id);
    return { ok: true };
  }));

  // ---------- care (cleaning log)
  owner.get('/cleanings', wrap((req) => all(`SELECT cl.*, p.title AS piece_title, p.code AS piece_code, p.photos AS piece_photos, c.name AS client_name
      FROM cleanings cl JOIN pieces p ON p.id = cl.piece_id LEFT JOIN bookings bk ON bk.id = cl.booking_id LEFT JOIN clients c ON c.id = bk.client_id
      WHERE p.boutique_id = ? ORDER BY cl.completed_at IS NOT NULL, cl.sent_at DESC, cl.id DESC LIMIT 200`, req.boutique.id)
    .map((x) => ({ ...x, piece_photos: parseJSON(x.piece_photos, []) }))));
  owner.post('/cleanings', wrap((req) => {
    const b = req.boutique;
    const p = one('SELECT * FROM pieces WHERE id = ? AND boutique_id = ?', int(req.body?.piece_id), b.id) || fail(404, 'Piece not found.');
    if (one('SELECT 1 FROM cleanings WHERE piece_id = ? AND completed_at IS NULL', p.id)) fail(409, 'This piece is already at the cleaner.');
    if (one(`SELECT 1 FROM bookings WHERE piece_id = ? AND status = 'with_client'`, p.id)) fail(409, 'This piece is with a client right now.');
    run('INSERT INTO cleanings (piece_id, partner, cost, sent_at) VALUES (?,?,?,?)', p.id, str(req.body?.partner, 80) || b.cleaning_partner, int(req.body?.cost, b.cleaning_cost), todayISO());
    recomputePieceStatus(p.id);
    return { ok: true };
  }));
  owner.patch('/cleanings/:id', wrap((req) => {
    const b = req.boutique;
    const cl = one(`SELECT cl.* FROM cleanings cl JOIN pieces p ON p.id = cl.piece_id WHERE cl.id = ? AND p.boutique_id = ?`, int(req.params.id), b.id) || fail(404, 'Not found.');
    if (cl.completed_at) fail(409, 'Already marked complete.');
    const date = isDate(req.body?.completed_at) ? req.body.completed_at : todayISO();
    const seal = str(req.body?.seal_ref, 40) || `SC-${String(cl.id).padStart(4, '0')}`;
    run('UPDATE cleanings SET completed_at = ?, seal_ref = ?, cost = ? WHERE id = ?', date, seal, int(req.body?.cost, cl.cost), cl.id);
    run('UPDATE pieces SET last_cleaned_at = ? WHERE id = ?', date, cl.piece_id);
    recomputePieceStatus(cl.piece_id);
    return { ok: true };
  }));

  // ---------- schedule
  owner.get('/schedule', wrap((req) => {
    const b = req.boutique;
    const rows = all(`SELECT bk.*, p.title AS piece_title, c.name AS client_name, c.phone AS client_phone FROM bookings bk JOIN pieces p ON p.id = bk.piece_id
      JOIN clients c ON c.id = bk.client_id WHERE bk.boutique_id = ? AND bk.status IN ('confirmed','with_client','returned')`, b.id);
    const items = [];
    for (const bk of rows) {
      if (bk.fitting_at && bk.status === 'confirmed') items.push({ date: bk.fitting_at.slice(0, 10), time: bk.fitting_at.slice(11, 16), kind: 'fitting', booking_id: bk.id, title: `Fitting — ${bk.client_name}`, detail: `${bk.piece_title} · ${bk.fitting_mode === 'home' ? 'at her home' : 'at the boutique'}`, phone: bk.client_phone });
      if (bk.status === 'confirmed') items.push({ date: bk.handover_date, kind: 'handover', booking_id: bk.id, title: `Handover — ${bk.client_name}`, detail: bk.piece_title, phone: bk.client_phone });
      items.push({ date: bk.event_date, kind: 'event', booking_id: bk.id, title: `${bk.occasion || 'Occasion'} — ${bk.client_name}`, detail: bk.piece_title });
      if (bk.status !== 'returned') items.push({ date: bk.return_due, kind: 'return', booking_id: bk.id, title: `Hand-back — ${bk.client_name}`, detail: bk.piece_title, phone: bk.client_phone, overdue: bk.status === 'with_client' && bk.return_due < todayISO() });
    }
    const req2 = all(`SELECT r.*, c.name AS client_name FROM requests r JOIN clients c ON c.id = r.client_id WHERE r.boutique_id = ? AND r.status IN ('new','curating','sent')`, b.id);
    for (const r of req2) items.push({ date: r.event_date, kind: 'request', request_id: r.id, title: `${r.occasion} — ${r.client_name}`, detail: 'Request still being curated' });
    items.sort((a, c) => (a.date + (a.time || '')).localeCompare(c.date + (c.time || '')));
    return items;
  }));

  // ---------- activity
  owner.get('/activity', wrap((req) => all(`SELECT * FROM activity WHERE boutique_id = ? AND audience = 'owner' ORDER BY id DESC LIMIT 60`, req.boutique.id)));
  owner.post('/activity/read', wrap((req) => { run(`UPDATE activity SET read = 1 WHERE boutique_id = ? AND audience = 'owner'`, req.boutique.id); return { ok: true }; }));

  // ---------- impact
  owner.get('/impact', wrap((req) => impactSummary(req.boutique, true)));
  owner.get('/export.csv', (req, res) => {
    const b = req.boutique;
    const rows = all('SELECT * FROM pieces WHERE boutique_id = ? ORDER BY id', b.id).map((p) => withAdvice(p, b));
    const head = ['Code', 'Piece', 'Category', 'Retail (₹)', 'Weeks unsold', 'Uses', 'Styling fees (₹)', 'Cleaning (₹)', 'Net recovered (₹)', `Markdown value @${b.markdown_pct}% off (₹)`, 'Difference (₹)', 'Status', 'Advisor'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [head.map(esc).join(',')];
    for (const p of rows) lines.push([p.code, p.title, p.category, p.retail_price, p.advice.weeksUnsold, p.stats.uses, p.stats.gross, p.stats.cleaning, p.stats.netRecovered, p.advice.markdownValue, p.stats.netRecovered - p.advice.markdownValue, p.status, p.advice.label].map(esc).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="silent-closet-impact-${todayISO()}.csv"`);
    res.send('\uFEFF' + lines.join('\n'));
  });

  app.use('/api/owner', owner);

  // ================================================= CLIENT API
  const client = express.Router();
  client.use(requireClient);

  const clientSelf = (c) => {
    const x = clientRow(c);
    delete x.notes; delete x.invite_token;
    return x;
  };
  const boutiqueForClient = (b) => ({ name: b.name, area: b.area, city: b.city, owner_name: b.owner_name, phone: b.phone, cleaning_partner: b.cleaning_partner, welcome_note: b.welcome_note });

  client.post('/logout', wrap((req, res) => { endSession(req, res, 'client'); return { ok: true }; }));
  client.get('/me', wrap((req) => ({ client: clientSelf(req.client), boutique: boutiqueForClient(req.boutique) })));
  client.patch('/me', wrap((req) => {
    const c = req.client, body = req.body || {};
    const d = parseJSON(c.discretion, {});
    const nd = body.discretion ? {
      discreet_packaging: !!body.discretion.discreet_packaging,
      no_social: !!body.discretion.no_social,
      plain_messages: !!body.discretion.plain_messages,
      contact_window: str(body.discretion.contact_window, 40) || d.contact_window || 'Any time',
    } : d;
    run('UPDATE clients SET size=?, bust=?, waist=?, height=?, discretion=? WHERE id=?',
      str(body.size ?? c.size, 10), num(body.bust ?? c.bust), num(body.waist ?? c.waist), num(body.height ?? c.height), JSON.stringify(nd), c.id);
    return clientSelf(one('SELECT * FROM clients WHERE id = ?', c.id));
  }));
  client.post('/pin', wrap((req) => {
    if (!verifySecret(req.body?.current ?? '', req.client.pin_hash)) fail(400, 'Your current PIN is not right.');
    if (!/^\d{4}$/.test(str(req.body?.next))) fail(400, 'Choose a 4-digit PIN.');
    run('UPDATE clients SET pin_hash = ? WHERE id = ?', hashSecret(req.body.next), req.client.id);
    return { ok: true };
  }));

  const clientOffers = (c, b, where = '', ...args) => all(`SELECT o.*, r.occasion, r.event_date, r.days_needed FROM offers o JOIN requests r ON r.id = o.request_id
      WHERE r.client_id = ? ${where} ORDER BY o.id DESC`, c.id, ...args)
    .map((o) => ({ ...o, piece: pieceForClient(one('SELECT * FROM pieces WHERE id = ?', o.piece_id), b) }));
  const clientBookings = (c, b) => all(`SELECT * FROM bookings WHERE client_id = ? AND status != 'cancelled' ORDER BY event_date DESC`, c.id)
    .map((bk) => ({ id: bk.id, occasion: bk.occasion, fitting_mode: bk.fitting_mode, fitting_at: bk.fitting_at, handover_date: bk.handover_date, event_date: bk.event_date, return_due: bk.return_due, returned_at: bk.returned_at, fee: bk.fee, deposit: bk.deposit, deposit_status: bk.deposit_status, damage_charge: bk.damage_charge, status: bk.status, piece: pieceForClient(one('SELECT * FROM pieces WHERE id = ?', bk.piece_id), b) }));

  client.get('/home', wrap((req) => {
    const c = req.client, b = req.boutique;
    return {
      client: clientSelf(c),
      boutique: boutiqueForClient(b),
      selections: clientOffers(c, b, `AND o.status = 'sent'`),
      requests: all(`SELECT r.*, (SELECT COUNT(*) FROM offers o WHERE o.request_id = r.id AND o.status = 'sent') AS waiting FROM requests r WHERE client_id = ? AND status != 'closed' ORDER BY event_date`, c.id).map(requestRow),
      bookings: clientBookings(c, b).filter((x) => x.status !== 'completed'),
      unread: one(`SELECT COUNT(*) n FROM activity WHERE client_id = ? AND audience = 'client' AND read = 0`, c.id).n,
    };
  }));
  client.post('/requests', wrap((req) => ({ id: createRequest(req.boutique, req.client, req.body || {}, 'client') })));
  client.get('/requests', wrap((req) => all('SELECT * FROM requests WHERE client_id = ? ORDER BY created_at DESC', req.client.id).map(requestRow)));
  client.get('/requests/:id', wrap((req) => {
    const r = one('SELECT * FROM requests WHERE id = ? AND client_id = ?', int(req.params.id), req.client.id) || fail(404, 'Not found.');
    return { request: requestRow(r), selections: clientOffers(req.client, req.boutique, `AND o.request_id = ? AND o.status != 'withdrawn'`, r.id) };
  }));
  client.patch('/requests/:id', wrap((req) => {
    const r = one('SELECT * FROM requests WHERE id = ? AND client_id = ?', int(req.params.id), req.client.id) || fail(404, 'Not found.');
    if (req.body?.status === 'closed' && r.status !== 'accepted') {
      run(`UPDATE requests SET status = 'closed' WHERE id = ?`, r.id);
      run(`UPDATE offers SET status = 'withdrawn' WHERE request_id = ? AND status = 'sent'`, r.id);
      log(req.boutique.id, 'request', `${req.client.name} no longer needs a look for her ${r.occasion.toLowerCase()}`, { link: `/studio/requests/${r.id}` });
    }
    return { ok: true };
  }));
  const ownOffer = (req) => {
    const o = one(`SELECT o.*, r.client_id, r.occasion, r.event_date, r.days_needed, r.id AS rid FROM offers o JOIN requests r ON r.id = o.request_id WHERE o.id = ? AND r.client_id = ?`, int(req.params.id), req.client.id);
    if (!o || o.status === 'withdrawn') fail(404, 'This selection is no longer available.');
    return o;
  };
  client.get('/selections/:id', wrap((req) => {
    const o = ownOffer(req);
    const p = one('SELECT * FROM pieces WHERE id = ?', o.piece_id);
    const { handover, returnDue } = windowFor(o.event_date, o.days_needed);
    const booking = one(`SELECT * FROM bookings WHERE offer_id = ? AND status != 'cancelled'`, o.id);
    return {
      selection: { id: o.id, note: o.note, status: o.status, occasion: o.occasion, event_date: o.event_date, days_needed: o.days_needed, request_id: o.rid, created_at: o.created_at },
      piece: pieceForClient(p, req.boutique),
      window: { handover, returnDue },
      available: o.status !== 'sent' || isFree(p.id, handover, addDays(returnDue, CLEANING_BUFFER_DAYS)),
      booking: booking ? { id: booking.id, status: booking.status } : null,
      boutique: boutiqueForClient(req.boutique),
    };
  }));
  client.post('/selections/:id/accept', wrap((req) => {
    const o = ownOffer(req), b = req.boutique, c = req.client, body = req.body || {};
    if (o.status !== 'sent') fail(409, 'You have already responded to this selection.');
    const p = one('SELECT * FROM pieces WHERE id = ?', o.piece_id);
    if (['sold', 'marked_down', 'paused'].includes(p.status)) fail(409, 'Sorry — this piece is no longer available.');
    const { handover, returnDue } = windowFor(o.event_date, o.days_needed);
    if (!isFree(p.id, handover, addDays(returnDue, CLEANING_BUFFER_DAYS))) fail(409, 'This piece was just reserved for those dates. Your boutique will suggest another.');
    const mode = body.fitting_mode === 'home' ? 'home' : 'boutique';
    const fittingAt = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(body.fitting_at || '') ? body.fitting_at : null;
    if (fittingAt && fittingAt.slice(0, 10) > handover) fail(400, 'Please choose a fitting on or before ' + handover + '.');
    const r = run(`INSERT INTO bookings (boutique_id, piece_id, client_id, offer_id, occasion, fitting_mode, fitting_at, handover_date, event_date, return_due, fee, deposit)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, b.id, p.id, c.id, o.id, o.occasion, mode, fittingAt, handover, o.event_date, returnDue, p.styling_fee, p.deposit);
    run(`UPDATE offers SET status = 'accepted', responded_at = datetime('now') WHERE id = ?`, o.id);
    run(`UPDATE offers SET status = 'withdrawn' WHERE request_id = ? AND id != ? AND status = 'sent'`, o.rid, o.id);
    run(`UPDATE requests SET status = 'accepted' WHERE id = ?`, o.rid);
    recomputePieceStatus(p.id);
    log(b.id, 'booking', `${c.name} reserved ${p.title} for her ${o.occasion.toLowerCase()}${fittingAt ? ` — fitting ${fittingAt.replace('T', ' ')}` : ''}`, { link: '/studio/bookings' });
    return { booking_id: Number(r.lastInsertRowid) };
  }));
  client.post('/selections/:id/decline', wrap((req) => {
    const o = ownOffer(req);
    if (o.status !== 'sent') fail(409, 'You have already responded to this selection.');
    const reason = str(req.body?.reason, 200) || 'Not for me';
    run(`UPDATE offers SET status = 'declined', decline_reason = ?, responded_at = datetime('now') WHERE id = ?`, reason, o.id);
    const left = one(`SELECT COUNT(*) n FROM offers WHERE request_id = ? AND status = 'sent'`, o.rid).n;
    if (!left) run(`UPDATE requests SET status = 'curating' WHERE id = ? AND status = 'sent'`, o.rid);
    const p = one('SELECT title FROM pieces WHERE id = ?', o.piece_id);
    log(req.boutique.id, 'selection', `${req.client.name} passed on ${p.title} — “${reason}”${left ? '' : '. She may need another option.'}`, { link: `/studio/requests/${o.rid}` });
    return { ok: true };
  }));
  client.get('/wardrobe', wrap((req) => clientBookings(req.client, req.boutique)));
  client.get('/notifications', wrap((req) => {
    const rows = all(`SELECT * FROM activity WHERE client_id = ? AND audience = 'client' ORDER BY id DESC LIMIT 40`, req.client.id);
    run(`UPDATE activity SET read = 1 WHERE client_id = ? AND audience = 'client'`, req.client.id);
    return rows;
  }));
  client.post('/forget', wrap((req, res) => {
    const c = req.client;
    if (one(`SELECT 1 FROM bookings WHERE client_id = ? AND status IN ('confirmed','with_client','returned')`, c.id)) fail(409, 'You have a reservation in progress. Once it is complete you can erase your details.');
    const b = req.boutique;
    run('DELETE FROM clients WHERE id = ?', c.id);
    run(`DELETE FROM sessions WHERE kind = 'client' AND subject_id = ?`, c.id);
    log(b.id, 'client', 'A client erased her private styling room and its history', {});
    endSession(req, res, 'client');
    return { ok: true };
  }));

  app.use('/api/client', client);

  app.get('/api/health', (_req, res) => { db.prepare('SELECT 1').get(); res.json({ ok: true }); });
  app.get('/api/demo', (_req, res) => res.json(process.env.SEED_DEMO === 'false' ? {} : DEMO));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
  return app;
}

// ---------------------------------------------------------------- shared
function createRequest(b, c, body, source) {
  const occasion = str(body.occasion, 60);
  if (!occasion) fail(400, 'Tell us the occasion.');
  if (!isDate(body.event_date)) fail(400, 'Add the date of the occasion.');
  if (body.event_date < addDays(todayISO(), 2)) fail(400, 'Please give the boutique at least two days before the occasion.');
  const days = Math.min(7, Math.max(1, int(body.days_needed, 3)));
  const r = run(`INSERT INTO requests (boutique_id, client_id, occasion, event_date, days_needed, budget_max, categories, colours, size, notes, source)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`, b.id, c.id, occasion, body.event_date, days, Math.max(0, int(body.budget_max)),
    JSON.stringify(arr(body.categories)), JSON.stringify(arr(body.colours)), str(body.size, 10) || c.size, str(body.notes, 800), source);
  const id = Number(r.lastInsertRowid);
  if (source === 'client') log(b.id, 'request', `${c.name} asked for a look for her ${occasion.toLowerCase()} on ${nice(body.event_date)}`, { link: `/studio/requests/${id}` });
  return id;
}

function impactSummary(b, detailed = false) {
  const pieces = all('SELECT * FROM pieces WHERE boutique_id = ?', b.id).map((p) => withAdvice(p, b));
  const worn = pieces.filter((p) => p.stats.uses > 0);
  const gross = pieces.reduce((s, p) => s + p.stats.gross, 0);
  const cleaning = pieces.reduce((s, p) => s + p.stats.cleaning, 0);
  const netRecovered = gross - cleaning;
  const markdownBaseline = worn.reduce((s, p) => s + p.advice.markdownValue, 0);
  const clients = all('SELECT c.*, (SELECT COUNT(*) FROM requests r WHERE r.client_id = c.id) rq, (SELECT COUNT(*) FROM bookings bk WHERE bk.client_id = c.id AND bk.status != \'cancelled\') bk FROM clients c WHERE boutique_id = ?', b.id);
  const funnel = { invited: clients.length, activated: clients.filter((c) => c.pin_hash).length, requested: clients.filter((c) => c.rq > 0).length, booked: clients.filter((c) => c.bk > 0).length };
  const summary = { gross, cleaning, netRecovered, markdownBaseline, funnel, worn: worn.length, enrolled: pieces.length, uses: worn.reduce((s, p) => s + p.stats.uses, 0) };
  if (!detailed) return summary;

  const offers = all(`SELECT o.status, o.decline_reason FROM offers o JOIN requests r ON r.id = o.request_id WHERE r.boutique_id = ?`, b.id);
  const reasons = {};
  for (const o of offers) if (o.status === 'declined') reasons[o.decline_reason || 'Other'] = (reasons[o.decline_reason || 'Other'] || 0) + 1;
  const responseTimes = all(`SELECT r.created_at, MIN(o.created_at) AS first FROM requests r JOIN offers o ON o.request_id = r.id WHERE r.boutique_id = ? GROUP BY r.id`, b.id)
    .map((x) => (new Date(x.first.replace(' ', 'T') + 'Z') - new Date(x.created_at.replace(' ', 'T') + 'Z')) / 3600000).filter((h) => h >= 0).sort((a, c) => a - c);
  const median = responseTimes.length ? responseTimes[Math.floor(responseTimes.length / 2)] : null;

  // monthly fees (last 6 months, by handover month)
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleString('en-IN', { month: 'short' }), fees: 0, uses: 0 });
  }
  for (const bk of all(`SELECT fee, damage_charge, handover_date FROM bookings WHERE boutique_id = ? AND status IN ('with_client','returned','completed')`, b.id)) {
    const m = months.find((x) => x.key === bk.handover_date.slice(0, 7));
    if (m) { m.fees += bk.fee + bk.damage_charge; m.uses += 1; }
  }
  const closed = pieces.filter((p) => ['sold', 'marked_down'].includes(p.status));
  return {
    ...summary,
    offers: { sent: offers.length, accepted: offers.filter((o) => o.status === 'accepted').length, declined: offers.filter((o) => o.status === 'declined').length, waiting: offers.filter((o) => o.status === 'sent').length },
    declineReasons: Object.entries(reasons).map(([reason, n]) => ({ reason, n })).sort((a, c) => c.n - a.n),
    medianHoursToSelection: median,
    months,
    stillOwnedRetail: pieces.filter((p) => !['sold', 'marked_down'].includes(p.status)).reduce((s, p) => s + p.retail_price, 0),
    closed: closed.map((p) => ({ id: p.id, title: p.title, status: p.status, sold_price: p.sold_price, recovered: p.stats.netRecovered, markdownValue: p.advice.markdownValue })),
    pieces: pieces.map((p) => ({ id: p.id, code: p.code, title: p.title, category: p.category, photo: p.photos[0], retail_price: p.retail_price, uses: p.stats.uses, recovered: p.stats.netRecovered, markdownValue: p.advice.markdownValue, verdict: p.advice.verdict, label: p.advice.label, tone: p.advice.tone, status: p.status }))
      .sort((a, c) => c.recovered - a.recovered),
    settings: { markdown_pct: b.markdown_pct, cleaning_cost: b.cleaning_cost },
  };
}
