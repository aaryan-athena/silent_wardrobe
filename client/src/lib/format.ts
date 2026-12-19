export const inr = (n: number | null | undefined) => (n == null ? '—' : `₹${Math.round(n).toLocaleString('en-IN')}`);
export const inrShort = (n: number) => {
  const a = Math.abs(n);
  if (a >= 100000) return `₹${(n / 100000).toFixed(a >= 1000000 ? 0 : 1).replace(/\.0$/, '')}L`;
  if (a >= 1000) return `₹${(n / 1000).toFixed(a >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return `₹${n}`;
};

export const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const daysUntil = (iso: string) => Math.round((new Date(iso + 'T00:00:00').getTime() - new Date(todayISO() + 'T00:00:00').getTime()) / 86400000);

const parse = (s: string) => new Date(s.length === 10 ? s + 'T00:00:00' : s.replace(' ', 'T'));
export const dateLong = (s?: string | null) => (s ? parse(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '—');
export const dateShort = (s?: string | null) => (s ? parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');
export const dateFull = (s?: string | null) => (s ? parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
export const time12 = (hhmm?: string | null) => {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`;
};
export const dateTime = (s?: string | null) => (s ? `${dateLong(s.slice(0, 10))} · ${time12(s.slice(11, 16))}` : '—');

export function relative(s?: string | null) {
  if (!s) return '';
  const t = new Date(s.includes('T') || s.length === 10 ? s : s.replace(' ', 'T') + 'Z').getTime();
  const diff = (Date.now() - t) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  return dateShort(s.slice(0, 10));
}

export function inDays(iso: string) {
  const n = daysUntil(iso);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

export const firstName = (n: string) => n.split(' ')[0];
export const initials = (n: string) => n.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();

/** WhatsApp click-to-chat link. Phone is optional (falls back to contact picker). */
export function whatsapp(text: string, phone?: string) {
  const p = (phone || '').replace(/\D/g, '');
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
