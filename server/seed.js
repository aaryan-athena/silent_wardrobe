// Seeds a realistic demo boutique mid-pilot. Dates are relative to today so the demo never goes stale.
// Usage: node server/seed.js --reset
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_PATH, UPLOAD_DIR } from './db.js';
import { hashSecret, todayISO, addDays } from './lib.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export const DEMO = {
  email: 'demo@silentcloset.in',
  password: 'silentcloset',
  clientToken: 'demo-tara',
  clientPin: '2580',
};

export function seed(db) {
  const T = todayISO();
  const d = (n) => addDays(T, n);
  const ts = (n, hh = '11:00') => `${d(n)} ${hh}:00`;
  const run = (sql, ...a) => Number(db.prepare(sql).run(...a).lastInsertRowid);

  // photos
  const photo = (name) => {
    const src = path.join(here, 'seed', 'photos', `${name}.jpg`);
    const dst = path.join(UPLOAD_DIR, `seed-${name}.jpg`);
    if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
    return `/uploads/seed-${name}.jpg`;
  };

  const CLEAN = 650;
  const B = run(`INSERT INTO boutiques (name, area, city, owner_name, email, phone, password_hash, cleaning_partner, cleaning_cost, markdown_pct, fee_pct, deposit_pct, welcome_note)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, 'Ivory Thread', 'Koregaon Park', 'Pune', 'Meera Kulkarni', DEMO.email, '+91 98220 00000',
  hashSecret(DEMO.password), 'Pristine Fabricare, Kalyani Nagar', CLEAN, 55, 15, 25,
  'Everything here stays between us — no public listings, no tags, plain packaging. Every piece is professionally dry-cleaned and sealed by Pristine Fabricare before it reaches you, and again after.');

  // ---------------- pieces
  const P = {};
  const piece = (key, o) => {
    P[key] = run(`INSERT INTO pieces (boutique_id, code, title, category, size, bust, waist, length, colour, fabric, description, occasions, retail_price, cost_price,
      styling_fee, deposit, received_date, enrolled_date, status, photos, last_cleaned_at, sold_price, closed_at, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, o.code, o.title, o.category, o.size, o.bust ?? null, o.waist ?? null, o.length ?? null,
    o.colour, o.fabric, o.description, JSON.stringify(o.occasions), o.retail, o.cost ?? null, o.fee, o.deposit ?? Math.round(o.retail * 0.25 / 100) * 100,
    d(-o.receivedWeeks * 7), d(-(o.enrolledWeeks ?? Math.min(o.receivedWeeks, 12)) * 7), o.status || 'available',
    JSON.stringify(o.photos.map(photo)), o.cleaned ?? d(-20), o.sold ?? null, o.closed ?? null, ts(-(o.enrolledWeeks ?? Math.min(o.receivedWeeks, 12)) * 7));
  };

  piece('organza', { code: 'LH-101', title: 'Ivory organza pearl lehenga', category: 'Lehenga', size: 'M', bust: 36, waist: 30, length: 43.5, colour: 'Ivory', fabric: 'Silk organza, pearl & zari', description: 'Hand-embroidered pearl and zari scallops on a floating organza skirt with a sheer, scalloped dupatta. Blouse has 2″ margin on both side seams.', occasions: ['Wedding', 'Reception', 'Engagement'], retail: 48000, cost: 26000, fee: 6500, receivedWeeks: 26, enrolledWeeks: 22, photos: ['ivory-organza-1', 'ivory-organza-2', 'ivory-organza-3'] });
  piece('champagne', { code: 'SR-102', title: 'Champagne tissue saree', category: 'Saree', size: 'Free', colour: 'Champagne', fabric: 'Silk tissue', description: 'Feather-light tissue with a hand-finished zari border. Comes with a stitched blouse (34, alterable to 38).', occasions: ['Sangeet', 'Festival', 'Reception'], retail: 18500, cost: 9500, fee: 2600, receivedWeeks: 30, enrolledWeeks: 24, photos: ['champagne-saree-1', 'champagne-saree-2'] });
  piece('maroon', { code: 'LH-103', title: 'Maroon zardozi bridal lehenga', category: 'Lehenga', size: 'L', bust: 38, waist: 33, length: 42, colour: 'Maroon & gold', fabric: 'Raw silk, zardozi', description: 'Heavy zardozi kalis with a double dupatta. A showstopper for a family wedding or a reception.', occasions: ['Wedding', 'Reception'], retail: 65000, cost: 38000, fee: 9500, receivedWeeks: 34, enrolledWeeks: 10, photos: ['maroon-lehenga-1'] });
  piece('emerald', { code: 'SR-104', title: 'Emerald Banarasi silk saree', category: 'Saree', size: 'Free', colour: 'Emerald green', fabric: 'Katan silk Banarasi', description: 'Pure katan silk with antique-gold jaal and a heavy pallu. Matching potli included.', occasions: ['Wedding', 'Festival', 'Pooja'], retail: 24000, cost: 13000, fee: 3400, receivedWeeks: 22, enrolledWeeks: 21, photos: ['emerald-banarasi-1', 'emerald-banarasi-2'] });
  piece('gold', { code: 'LH-105', title: 'Antique gold tissue lehenga', category: 'Lehenga', size: 'S', bust: 34, waist: 28, length: 42, colour: 'Gold', fabric: 'Tissue, sequin & dabka', description: 'A light tissue lehenga that photographs beautifully under evening lights. Can-can included.', occasions: ['Sangeet', 'Reception', 'Engagement'], retail: 38000, cost: 21000, fee: 5200, receivedWeeks: 18, enrolledWeeks: 12, photos: ['gold-lehenga-1', 'gold-lehenga-2'], status: 'with_client', cleaned: d(-4) });
  piece('gown', { code: 'IW-106', title: 'Ivory cape drape gown', category: 'Indo-western', size: 'M', bust: 36, waist: 30, length: 58, colour: 'Ivory', fabric: 'Crepe & georgette', description: 'A sculpted cape drape — clean lines for a cocktail or reception. Concealed side zip.', occasions: ['Cocktail', 'Reception'], retail: 29000, cost: 15500, fee: 4000, receivedWeeks: 14, enrolledWeeks: 6, photos: ['drape-gown-1'], status: 'reserved' });
  piece('kanjeevaram', { code: 'SR-107', title: 'Gold Kanjeevaram saree', category: 'Saree', size: 'Free', colour: 'Gold', fabric: 'Pure Kanjeevaram silk', description: 'Temple border in pure zari. Heirloom weight, drapes beautifully.', occasions: ['Wedding', 'Pooja', 'Festival'], retail: 32000, cost: 18000, fee: 4500, receivedWeeks: 34, enrolledWeeks: 20, photos: ['kanjeevaram-1'], status: 'cleaning', cleaned: d(-30) });
  piece('anarkali', { code: 'AN-108', title: 'Ivory chikankari anarkali', category: 'Anarkali', size: 'M', bust: 36, waist: 31, length: 52, colour: 'Ivory', fabric: 'Georgette, chikankari', description: 'Floor-length kalidar anarkali with mukaish highlights. Comfortable for long evenings.', occasions: ['Festival', 'Mehendi', 'Pooja'], retail: 16000, cost: 8000, fee: 2300, receivedWeeks: 10, enrolledWeeks: 5, photos: ['anarkali-1'] });
  piece('red', { code: 'SR-109', title: 'Red Banarasi saree', category: 'Saree', size: 'Free', colour: 'Red', fabric: 'Banarasi silk', description: 'Classic red Banarasi with a gold buta body.', occasions: ['Wedding', 'Festival'], retail: 21000, cost: 11000, fee: 3000, receivedWeeks: 48, enrolledWeeks: 16, photos: ['red-banarasi-1'] });
  piece('pearl', { code: 'LH-110', title: 'Pearl-work ivory lehenga', category: 'Lehenga', size: 'M', bust: 36.5, waist: 30, length: 43, colour: 'Ivory & champagne', fabric: 'Net, pearl & sequin', description: 'All-over pearl and sequin vines on soft net, with a matching pearl-edged dupatta.', occasions: ['Sangeet', 'Engagement', 'Reception'], retail: 54000, cost: 30000, fee: 7000, receivedWeeks: 20, enrolledWeeks: 12, photos: ['pearl-lehenga-1', 'pearl-lehenga-2'] });
  piece('chanderi', { code: 'SR-111', title: 'Ivory Chanderi festive saree', category: 'Saree', size: 'Free', colour: 'Ivory & gold', fabric: 'Chanderi silk-cotton', description: 'Light, breathable Chanderi with a gold border — ideal for day functions.', occasions: ['Festival', 'Pooja', 'Mehendi'], retail: 12000, cost: 6000, fee: 1800, receivedWeeks: 12, enrolledWeeks: 9, photos: ['chanderi-1'] });
  piece('velvet', { code: 'FS-112', title: 'Emerald velvet dupatta set', category: 'Festive set', size: 'M', bust: 36, colour: 'Emerald green', fabric: 'Velvet, zari', description: 'Straight kurta and palazzo with a heavy embroidered velvet dupatta. Great for winter weddings.', occasions: ['Festival', 'Sangeet', 'Wedding'], retail: 14500, cost: 7000, fee: 2100, receivedWeeks: 9, enrolledWeeks: 4, photos: ['velvet-set-1'] });
  piece('dori', { code: 'LH-113', title: 'Antique gold dori lehenga', category: 'Lehenga', size: 'L', bust: 38, waist: 32, length: 42, colour: 'Gold & rust', fabric: 'Silk, dori & mirror', description: 'Dori and mirror-work kalis with a rust-edged dupatta. Generous seam allowance.', occasions: ['Wedding', 'Sangeet', 'Reception'], retail: 42000, cost: 23000, fee: 5800, receivedWeeks: 28, enrolledWeeks: 20, photos: ['antique-lehenga-1'] });
  piece('kurta', { code: 'FS-114', title: 'Chikankari kurta set', category: 'Festive set', size: 'M', bust: 36, colour: 'Ivory', fabric: 'Cotton, chikankari', description: 'Everyday-festive cotton kurta set.', occasions: ['Festival', 'Pooja'], retail: 2400, cost: 1100, fee: 400, deposit: 500, receivedWeeks: 30, enrolledWeeks: 8, photos: ['kurta-set-1'] });
  piece('tissue', { code: 'SR-115', title: 'Ivory tissue saree', category: 'Saree', size: 'Free', colour: 'Ivory', fabric: 'Tissue silk', description: 'Ivory tissue with a fine zari edge.', occasions: ['Reception', 'Festival'], retail: 19000, cost: 10000, fee: 2700, receivedWeeks: 50, enrolledWeeks: 40, photos: ['tissue-saree-1'], status: 'sold', sold: 14000, closed: d(-30) });
  piece('festive', { code: 'SR-116', title: 'Champagne gota-patti saree', category: 'Saree', size: 'Free', colour: 'Champagne', fabric: 'Georgette, gota-patti', description: 'Soft georgette with hand-applied gota-patti — easy to carry through a long sangeet.', occasions: ['Sangeet', 'Mehendi', 'Festival'], retail: 15500, cost: 8000, fee: 2200, receivedWeeks: 16, enrolledWeeks: 7, photos: ['festive-saree-1'] });

  // ---------------- clients
  const C = {};
  const client = (key, o) => {
    C[key] = run(`INSERT INTO clients (boutique_id, name, phone, size, bust, waist, height, preferences, notes, invite_token, pin_hash, status, discretion, last_seen_at, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, o.name, o.phone, o.size, o.bust ?? null, o.waist ?? null, o.height ?? null, o.prefs, o.notes,
    o.token || `inv-${key}-${Math.random().toString(36).slice(2, 10)}`, o.pin ? hashSecret(o.pin) : null, o.pin ? 'active' : 'invited',
    JSON.stringify({ discreet_packaging: true, no_social: true, plain_messages: !!o.plain, contact_window: o.window || 'Any time' }), o.pin ? ts(-1) : null, ts(-200));
  };
  client('tara', { name: 'Tara Somvanshi', phone: '+91 98230 11111', size: 'M', bust: 36, waist: 30, height: 168, prefs: 'Ivory, champagne, pastels. Minimal embroidery. Prefers home fittings.', notes: 'In-laws visit often — always plain bags, message only after 11 am.', token: DEMO.clientToken, pin: DEMO.clientPin, plain: true, window: 'After 11 am' });
  client('ananya', { name: 'Ananya Deshpande', phone: '+91 98500 22222', size: 'S', bust: 34, waist: 28, height: 160, prefs: 'Metallics, evening looks.', notes: 'Pays by UPI on handover.', pin: '1111' });
  client('ritu', { name: 'Ritu Malhotra', phone: '+91 99220 33333', size: 'M', bust: 36, waist: 30, height: 165, prefs: 'Indo-western, clean silhouettes.', notes: '', pin: '1111' });
  client('kavya', { name: 'Kavya Joshi', phone: '+91 97640 44444', size: 'L', bust: 38, waist: 32, height: 170, prefs: 'Deep reds, gold, heavier work.', notes: 'Large family wedding season Nov–Feb.', pin: '1111' });
  client('neha', { name: 'Neha Bhosale', phone: '+91 98810 55555', size: 'M', bust: 35, waist: 30, height: 163, prefs: 'Sarees only — silk, Kanjeevaram, Banarasi.', notes: '', pin: '1111', window: 'Evenings' });
  client('shalini', { name: 'Shalini Rao', phone: '+91 90110 66666', size: 'M', bust: 36, waist: 31, height: 162, prefs: 'Soft colours, light fabrics.', notes: 'Husband\u2019s family very traditional — never call, WhatsApp only.', pin: '1111', plain: true });
  client('priya', { name: 'Priya Kapoor', phone: '+91 98900 77777', size: 'S', prefs: 'Pastels.', notes: 'Met at the Diwali trunk show. Invite sent.' });
  client('sunita', { name: 'Sunita Patil', phone: '+91 94220 88888', size: 'M', bust: 37, waist: 32, height: 158, prefs: 'Classic silks.', notes: '', pin: '1111' });
  client('meghna', { name: 'Meghna Iyer', phone: '+91 99700 99999', size: 'M', prefs: '', notes: 'Sister-in-law of Ritu.' });

  // ---------------- requests, offers, bookings
  const request = (c, o) => run(`INSERT INTO requests (boutique_id, client_id, occasion, event_date, days_needed, budget_max, categories, colours, size, notes, source, status, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, C[c], o.occasion, d(o.event), o.days ?? 3, o.budget ?? 0, JSON.stringify(o.cats || []), JSON.stringify(o.colours || []),
  o.size || '', o.notes || '', o.source || 'client', o.status, ts(o.created, o.at || '10:15'));
  const offer = (r, p, o) => run(`INSERT INTO offers (request_id, piece_id, note, status, decline_reason, created_at, responded_at) VALUES (?,?,?,?,?,?,?)`,
    r, P[p], o.note || '', o.status, o.reason || null, ts(o.created, o.at || '18:40'), o.responded != null ? ts(o.responded, '21:05') : null);
  const piecePrice = (p) => db.prepare('SELECT styling_fee, deposit FROM pieces WHERE id = ?').get(P[p]);

  /** A finished, real-looking past occasion. */
  const past = (c, p, handover, occasion, extra = {}) => {
    const r = request(c, { occasion, event: handover + 1, status: 'accepted', created: handover - 14, budget: extra.budget || 0 });
    if (extra.declined) offer(r, extra.declined, { status: 'declined', reason: extra.reason, created: handover - 13, responded: handover - 12 });
    const o = offer(r, p, { status: 'accepted', created: handover - 13, responded: handover - 12 });
    const pr = piecePrice(p);
    const bk = run(`INSERT INTO bookings (boutique_id, piece_id, client_id, offer_id, occasion, fitting_mode, fitting_at, handover_date, event_date, return_due, returned_at, fee, deposit, deposit_status, damage_charge, condition_notes, status, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, P[p], C[c], o, occasion, extra.home ? 'home' : 'boutique', `${d(handover - 4)}T16:00`, d(handover), d(handover + 1), d(handover + 3), d(handover + 3),
    pr.styling_fee, pr.deposit, extra.damage ? 'adjusted' : 'released', extra.damage || 0, extra.condition || 'Returned in good condition.', 'completed', ts(handover - 12));
    run(`INSERT INTO cleanings (piece_id, booking_id, partner, cost, sent_at, completed_at, seal_ref) VALUES (?,?,?,?,?,?,?)`, P[p], bk, 'Pristine Fabricare, Kalyani Nagar', CLEAN, d(handover + 3), d(handover + 6), `PF-${1000 + bk}`);
  };

  past('shalini', 'organza', -120, 'Reception');
  past('tara', 'organza', -70, 'Reception', { home: true });
  past('sunita', 'organza', -40, 'Wedding', { declined: 'maroon', reason: 'Too heavy for me' });
  past('ananya', 'champagne', -150, 'Sangeet');
  past('neha', 'champagne', -100, 'Festival');
  past('sunita', 'champagne', -60, 'Sangeet');
  past('shalini', 'champagne', -25, 'Festival', { declined: 'chanderi', reason: 'Colour isn\u2019t quite me' });
  past('tara', 'emerald', -130, 'Wedding', { home: true });
  past('neha', 'emerald', -80, 'Pooja');
  past('shalini', 'emerald', -50, 'Festival');
  past('sunita', 'emerald', -20, 'Wedding', { damage: 300, condition: 'Small wax mark on pallu — cleaned out, ₹300 adjusted.' });
  past('ritu', 'gold', -45, 'Reception', { declined: 'velvet', reason: 'Over my budget' });
  past('kavya', 'kanjeevaram', -90, 'Wedding');
  past('neha', 'kanjeevaram', -32, 'Pooja');
  past('kavya', 'pearl', -35, 'Engagement', { declined: 'anarkali', reason: 'Not quite my size' });
  past('kavya', 'dori', -110, 'Wedding');
  past('ananya', 'tissue', -200, 'Reception');
  past('ritu', 'tissue', -160, 'Festival');

  // Ananya: gold lehenga with her right now
  {
    const r = request('ananya', { occasion: 'Reception', event: 0, status: 'accepted', created: -12, budget: 6000, cats: ['Lehenga'], colours: ['Gold'] });
    const o = offer(r, 'gold', { status: 'accepted', created: -11, responded: -10, note: 'This one will catch the evening light beautifully.' });
    const pr = piecePrice('gold');
    run(`INSERT INTO bookings (boutique_id, piece_id, client_id, offer_id, occasion, fitting_mode, fitting_at, handover_date, event_date, return_due, fee, deposit, deposit_status, status, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, P.gold, C.ananya, o, 'Reception', 'boutique', `${d(-5)}T17:30`, d(-1), d(0), d(2), pr.styling_fee, pr.deposit, 'held', 'with_client', ts(-10));
  }
  // Ritu: gown reserved, fitting in 3 days
  {
    const r = request('ritu', { occasion: 'Cocktail', event: 8, status: 'accepted', created: -6, budget: 4500, cats: ['Indo-western', 'Gown'], colours: ['Ivory', 'Black'] });
    const o = offer(r, 'gown', { status: 'accepted', created: -5, responded: -4, note: 'Clean, sculpted, very you.' });
    offer(r, 'anarkali', { status: 'withdrawn', created: -5 });
    const pr = piecePrice('gown');
    run(`INSERT INTO bookings (boutique_id, piece_id, client_id, offer_id, occasion, fitting_mode, fitting_at, handover_date, event_date, return_due, fee, deposit, status, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, P.gown, C.ritu, o, 'Cocktail', 'boutique', `${d(3)}T15:00`, d(7), d(8), d(10), pr.styling_fee, pr.deposit, 'confirmed', ts(-4));
  }
  // Neha: kanjeevaram just returned, at the cleaner, deposit to settle
  {
    const r = request('neha', { occasion: 'Wedding', event: -4, status: 'accepted', created: -20, budget: 5000, cats: ['Saree'] });
    const o = offer(r, 'kanjeevaram', { status: 'accepted', created: -19, responded: -18 });
    const pr = piecePrice('kanjeevaram');
    const bk = run(`INSERT INTO bookings (boutique_id, piece_id, client_id, offer_id, occasion, fitting_mode, handover_date, event_date, return_due, returned_at, fee, deposit, deposit_status, status, condition_notes, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, B, P.kanjeevaram, C.neha, o, 'Wedding', 'boutique', d(-5), d(-4), d(-2), d(-2), pr.styling_fee, pr.deposit, 'held', 'returned', 'Returned on time, folded in its muslin.', ts(-18));
    run(`INSERT INTO cleanings (piece_id, booking_id, partner, cost, sent_at) VALUES (?,?,?,?,?)`, P.kanjeevaram, bk, 'Pristine Fabricare, Kalyani Nagar', CLEAN, d(-2));
  }
  // Tara: sangeet request with two selections waiting for her
  {
    const r = request('tara', { occasion: 'Sangeet', event: 18, days: 3, status: 'sent', created: -2, at: '09:20', budget: 7000, cats: ['Lehenga', 'Indo-western'], colours: ['Ivory', 'Champagne'], notes: 'My cousin\u2019s sangeet at a farmhouse in Mulshi. Lots of dancing — something light that moves. Nothing too bridal.' });
    offer(r, 'pearl', { status: 'sent', created: -1, at: '13:10', note: 'Tara — the pearl lehenga is light net and moves beautifully. It\u2019s your exact measurements; we\u2019d only need to take in the blouse a touch.' });
    offer(r, 'festive', { status: 'sent', created: -1, at: '13:10', note: 'And if you\u2019d rather drape — this gota-patti saree is made for dancing.' });
  }
  // Kavya: new request, not yet curated
  request('kavya', { occasion: 'Wedding', event: 12, days: 3, status: 'new', created: 0, at: '08:05', budget: 6000, cats: ['Lehenga', 'Saree'], colours: ['Maroon', 'Red', 'Gold'], size: 'L', notes: 'Close friend\u2019s wedding in Baner. Evening pheras. I like heavier work.' });
  // Shalini: Diwali party request
  request('shalini', { occasion: 'Festival', event: 25, days: 2, status: 'new', created: -1, at: '19:45', budget: 3000, cats: ['Saree', 'Anarkali'], colours: ['Ivory', 'Pastel'], notes: 'Diwali card party at my in-laws\u2019. Elegant but understated please.' });
  // Sunita: closed request
  request('sunita', { occasion: 'Engagement', event: -8, status: 'closed', created: -30, notes: 'Plans changed.' });

  // last professional clean = most recent completed cleaning (when later than the intake clean)
  db.exec(`UPDATE pieces SET last_cleaned_at = (SELECT MAX(completed_at) FROM cleanings c WHERE c.piece_id = pieces.id)
    WHERE (SELECT MAX(completed_at) FROM cleanings c WHERE c.piece_id = pieces.id) > COALESCE(last_cleaned_at, '')`);

  // ---------------- activity
  const act = (text, kind, link, n, audience = 'owner', client = null) => run(`INSERT INTO activity (boutique_id, client_id, audience, kind, text, link, read, created_at) VALUES (?,?,?,?,?,?,?,?)`, B, client, audience, kind, text, link, n < -1 ? 1 : 0, ts(n, '12:00'));
  act('Neha Bhosale returned Gold Kanjeevaram saree — sent to Pristine Fabricare', 'booking', '/studio/care', -2);
  act('Ritu Malhotra reserved Ivory cape drape gown for her cocktail', 'booking', '/studio/bookings', -4);
  act('Private selection sent to Tara Somvanshi (2)', 'selection', '/studio/requests', -1);
  act('Shalini Rao asked for a look for her festival', 'request', '/studio/requests', -1);
  act('Kavya Joshi asked for a look for her wedding', 'request', '/studio/requests', 0);
  act('Meera has set aside 2 pieces for your sangeet', 'selection', '/salon', -1, 'client', C.tara);
  act('Your full deposit for Ivory organza pearl lehenga has been released. Thank you!', 'booking', '/salon/wardrobe', -64, 'client', C.tara);

  return B;
}

// CLI
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--reset')) {
    for (const f of [DB_PATH, DB_PATH + '-wal', DB_PATH + '-shm']) if (fs.existsSync(f)) fs.rmSync(f);
  }
  const { openDb } = await import('./db.js');
  const db = openDb();
  if (db.prepare('SELECT COUNT(*) n FROM boutiques').get().n) {
    console.log('Database already has data. Use --reset to start over.');
  } else {
    seed(db);
    console.log(`Seeded demo boutique.\n  Studio login: ${DEMO.email} / ${DEMO.password}\n  Client link:  /p/${DEMO.clientToken}  (PIN ${DEMO.clientPin})`);
  }
}
