import crypto from 'node:crypto';

// ---------- ids & secrets ----------
export const randomToken = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

export function hashSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}
export function verifySecret(secret, stored) {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(String(secret), salt, 32);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === test.length && crypto.timingSafeEqual(ref, test);
}

// ---------- dates (all calendar dates are YYYY-MM-DD strings) ----------
export const todayISO = () => toISO(new Date());
export function toISO(d) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}
export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}

export const CLEANING_BUFFER_DAYS = 3;

export function parseJSON(v, fallback) {
  try { return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}

// ---------- matching ----------
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function sizeScore(reqSize, piece, client) {
  const reasons = [];
  let score = 0;
  // Measurements beat labels when both sides have them.
  if (client && client.bust && piece.bust) {
    const diff = Math.abs(client.bust - piece.bust);
    if (diff <= 1.5) { score = 30; reasons.push(diff <= 0.5 ? 'Fits her measurements' : `Bust within ${diff.toFixed(1)}″ of hers`); }
    else if (diff <= 3) { score = 18; reasons.push(`Bust ${diff.toFixed(1)}″ off — alterable`); }
    else { score = 0; reasons.push(`Bust ${diff.toFixed(1)}″ off her measurements`); }
    return { score, reasons };
  }
  const ps = (piece.size || '').toUpperCase();
  const rs = (reqSize || client?.size || '').toUpperCase();
  if (!rs) return { score: 12, reasons: ['No size given'] };
  if (ps === 'FREE' || ps === 'FREE SIZE') return { score: 26, reasons: ['Free size drape'] };
  if (ps === rs) return { score: 30, reasons: [`Size ${ps} matches`] };
  const i = SIZE_ORDER.indexOf(ps), j = SIZE_ORDER.indexOf(rs);
  if (i >= 0 && j >= 0 && Math.abs(i - j) === 1) return { score: 14, reasons: [`Size ${ps} vs ${rs} — one size off`] };
  return { score: 0, reasons: [`Size ${ps || '—'} vs ${rs}`] };
}

/** Score a piece against a request (0–100) with human-readable reasons. */
export function scoreMatch(piece, request, client, opts = {}) {
  const reasons = [];
  let score = 0;

  const s = sizeScore(request.size, piece, client);
  score += s.score; reasons.push(...s.reasons);

  const cats = request.categories || [];
  if (!cats.length || cats.includes(piece.category)) { score += 25; if (cats.length) reasons.push(`${piece.category} as requested`); }
  else reasons.push(`She asked for ${cats.join(' / ')}`);

  if (request.budget_max) {
    if (piece.styling_fee <= request.budget_max) { score += 20; reasons.push('Within her budget'); }
    else if (piece.styling_fee <= request.budget_max * 1.15) { score += 8; reasons.push('Slightly above budget'); }
    else reasons.push('Above her budget');
  } else score += 12;

  const colours = (request.colours || []).map((c) => c.toLowerCase());
  if (colours.length) {
    const pc = `${piece.colour} ${piece.title}`.toLowerCase();
    if (colours.some((c) => pc.includes(c))) { score += 15; reasons.push('Colour she likes'); }
  } else score += 8;

  const occ = piece.occasions || [];
  if (occ.includes(request.occasion)) { score += 10; reasons.push(`Suits a ${request.occasion.toLowerCase()}`); }

  if (opts.previouslyDeclined) { score -= 25; reasons.push('She passed on this piece before'); }
  if (opts.previouslyWorn) { score -= 10; reasons.push('She has worn this before'); }

  return { score: Math.max(0, Math.min(100, Math.round(score))), reasons };
}

// ---------- rent-vs-markdown advisor ----------
/**
 * A deliberately simple, explainable decision aid (not a black box).
 * Inputs: the piece, boutique defaults, its completed/active bookings and recent interest.
 */
export function advise(piece, boutique, stats, today = todayISO()) {
  const markdownValue = Math.round(piece.retail_price * (1 - boutique.markdown_pct / 100));
  const cleaning = boutique.cleaning_cost;
  const netPerUse = piece.styling_fee - cleaning;
  const recovered = stats.netRecovered;
  const weeksUnsold = Math.max(0, Math.floor(daysBetween(piece.received_date, today) / 7));
  const weeksEnrolled = Math.max(0, Math.floor(daysBetween(piece.enrolled_date, today) / 7));
  const usesToBeat = netPerUse > 0 ? Math.max(0, Math.ceil((markdownValue - recovered) / netPerUse)) : null;
  const interest = stats.recentOffers + stats.recentBookings * 2;
  const reasons = [];
  let verdict, label, tone;

  if (['sold', 'marked_down'].includes(piece.status)) {
    verdict = 'closed'; label = piece.status === 'sold' ? 'Sold' : 'Marked down'; tone = 'neutral';
    reasons.push('This piece has left the private edit.');
  } else if (recovered >= markdownValue) {
    verdict = 'beyond'; label = 'Beyond markdown'; tone = 'good';
    reasons.push(`Already recovered ₹${fmt(recovered)} — more than the ₹${fmt(markdownValue)} a ${boutique.markdown_pct}% clearance sale would bring.`);
    reasons.push('You still own it. Keep offering it, or sell at a fair price whenever a buyer appears.');
  } else if (netPerUse <= 0) {
    verdict = 'markdown'; label = 'Fee too low'; tone = 'bad';
    reasons.push(`The styling fee (₹${fmt(piece.styling_fee)}) does not cover a ₹${fmt(cleaning)} cleaning cycle.`);
    reasons.push('Raise the fee or treat this as a markdown piece.');
  } else if (stats.uses > 0 && interest === 0 && weeksEnrolled >= 8) {
    verdict = 'cooling'; label = 'Cooling off'; tone = 'warn';
    reasons.push(`Worn ${stats.uses} time${stats.uses > 1 ? 's' : ''} (₹${fmt(recovered)} recovered), but no client has seen it in 60 days.`);
    reasons.push(`Suggest it for the next request that fits — ${usesToBeat} more occasion${usesToBeat === 1 ? '' : 's'} beats markdown.`);
  } else if (stats.uses === 0 && ((weeksEnrolled >= 12 && interest === 0) || (weeksUnsold >= 40 && interest <= 1))) {
    verdict = 'markdown'; label = 'Markdown territory'; tone = 'bad';
    reasons.push(weeksEnrolled >= 12 && interest === 0
      ? `${weeksEnrolled} weeks in the private edit with no interest from clients.`
      : `Unsold for ${weeksUnsold} weeks and barely any interest.`);
    reasons.push('Markdown is the sensible fallback now — that is what it is there for.');
  } else if (stats.uses >= 1 || interest >= 3) {
    verdict = 'strong'; label = 'Strong candidate'; tone = 'good';
    reasons.push(stats.uses ? `Worn ${stats.uses} time${stats.uses > 1 ? 's' : ''}, ₹${fmt(recovered)} recovered so far.` : `${stats.recentOffers} clients shown it recently.`);
    reasons.push(`${usesToBeat} more occasion${usesToBeat === 1 ? '' : 's'} and it beats a markdown sale.`);
  } else {
    verdict = 'watch'; label = 'Give it time'; tone = 'warn';
    reasons.push(stats.recentOffers ? `Shown to ${stats.recentOffers} client${stats.recentOffers > 1 ? 's' : ''}, no bookings yet.` : 'Not shown to any client yet.');
    reasons.push(`Needs ${usesToBeat} occasion${usesToBeat === 1 ? '' : 's'} to beat markdown. Suggest it to 2–3 clients whose size fits.`);
  }

  return {
    verdict, label, tone, reasons,
    markdownValue, netPerUse, recovered, usesToBeat,
    weeksUnsold, weeksEnrolled, uses: stats.uses, interest,
  };
}

export const fmt = (n) => Math.round(n).toLocaleString('en-IN');
