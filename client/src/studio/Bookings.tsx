import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, EyeOff, HandHeart, MessageCircle, Package, PackageCheck, ShieldCheck, Wallet } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { cx, dateShort, dateTime, firstName, inr, todayISO, whatsapp } from '../lib/format';
import type { Booking } from '../lib/types';
import { Badge, Button, Card, Empty, ErrorNote, Field, Modal, PageHeader, Photo, Spinner, useToast } from '../components/ui';
import { useStudio } from './StudioLayout';

type Act = { kind: 'fitting' | 'returned' | 'settle'; b: Booking } | null;

function Timeline({ b }: { b: Booking }) {
  const today = todayISO();
  const steps = [
    b.fitting_at && { label: 'Fitting', date: b.fitting_at.slice(0, 10) },
    { label: 'Handover', date: b.handover_date },
    { label: b.occasion || 'Occasion', date: b.event_date },
    { label: 'Hand-back', date: b.returned_at?.slice(0, 10) || b.return_due },
  ].filter(Boolean) as { label: string; date: string }[];
  return (
    <ol className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0,1fr))` }}>
      {steps.map((s) => {
        const done = s.date < today || (s.label === 'Hand-back' && !!b.returned_at) || (s.label === 'Handover' && b.status !== 'confirmed');
        return (
          <li key={s.label} className="min-w-0">
            <div className={cx('h-1 rounded-full', done ? 'bg-umber' : 'bg-linen')} />
            <div className="mt-1.5 truncate text-[11px] font-medium text-taupe">{s.label}</div>
            <div className="text-[12.5px] font-medium">{dateShort(s.date)}</div>
          </li>
        );
      })}
    </ol>
  );
}

export default function Bookings() {
  const { boutique } = useStudio();
  const toast = useToast();
  const { data, loading, reload } = useApi<Booking[]>('/owner/bookings');
  const [act, setAct] = useState<Act>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPast, setShowPast] = useState(false);

  if (loading || !data) return <Spinner />;
  const today = todayISO();
  const groups = [
    { key: 'out', title: 'With clients now', items: data.filter((b) => b.status === 'with_client') },
    { key: 'returned', title: 'Back — settle the deposit', items: data.filter((b) => b.status === 'returned') },
    { key: 'upcoming', title: 'Reserved & upcoming', items: data.filter((b) => b.status === 'confirmed') },
  ];
  const past = data.filter((b) => b.status === 'completed' || b.status === 'cancelled').sort((a, b) => b.handover_date.localeCompare(a.handover_date));

  async function run(b: Booking, body: object, msg: string) {
    setBusy(true); setError('');
    try { await api(`/owner/bookings/${b.id}`, { method: 'PATCH', body }); toast(msg); setAct(null); reload(); }
    catch (e) { setError((e as Error).message); if (!act) toast((e as Error).message); }
    finally { setBusy(false); }
  }

  const reminder = (b: Booking) => {
    const vague = b.client_discretion?.plain_messages;
    const f = firstName(b.client_name);
    if (b.status === 'with_client') return vague ? `Hi ${f}, just a gentle reminder about ${dateShort(b.return_due)}. Let me know a time that suits you.` : `Hi ${f}, hope the ${b.occasion.toLowerCase()} was lovely! Just a reminder the ${b.piece_title.toLowerCase()} is due back ${dateShort(b.return_due)}. Shall I arrange a pickup?`;
    return vague ? `Hi ${f}, all set for ${dateShort(b.handover_date)}. See you soon!` : `Hi ${f}, your ${b.piece_title.toLowerCase()} is cleaned, sealed and ready for ${dateShort(b.handover_date)}.${b.fitting_at ? ` Fitting on ${dateTime(b.fitting_at)}.` : ''}`;
  };

  const card = (b: Booking) => {
    const overdue = b.status === 'with_client' && b.return_due < today;
    const notClean = b.status === 'confirmed' && (!!b.piece_in_cleaning || !b.last_cleaned_at);
    return (
      <Card key={b.id} className="flex flex-col p-5">
        <div className="flex gap-4">
          <Link to={`/studio/pieces/${b.piece_id}`}><Photo src={b.piece_photos[0]} alt="" className="w-20 shrink-0 rounded-xl" /></Link>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link to={`/studio/clients/${b.client_id}`} className="font-medium hover:underline">{b.client_name}</Link>
                <div className="truncate font-display text-[17px] leading-snug">{b.piece_title}</div>
              </div>
              {overdue && <Badge tone="bad">Overdue</Badge>}
            </div>
            <div className="mt-1 text-[12.5px] text-taupe">{inr(b.fee)} fee · deposit {inr(b.deposit)} <span className="capitalize">({b.deposit_status})</span></div>
            <div className="mt-1.5 flex gap-3 text-taupe">
              {b.client_discretion?.discreet_packaging !== false && <span title="Plain packaging"><Package className="size-3.5" /></span>}
              {b.client_discretion?.no_social !== false && <span title="No photos or posts"><EyeOff className="size-3.5" /></span>}
              <span className="text-[11.5px]">{b.fitting_mode === 'home' ? 'Fitting at her home' : 'Fitting at boutique'}</span>
            </div>
          </div>
        </div>
        <Timeline b={b} />
        {notClean && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-[12.5px] text-warn">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {b.piece_in_cleaning ? 'Still at the cleaner — collect before handover.' : 'No cleaning logged — required before handover.'}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          {b.status === 'confirmed' && <>
            <Button size="sm" onClick={() => run(b, { action: 'handover' }, 'Handed over — enjoy the occasion!')} disabled={notClean}><HandHeart className="size-3.5" /> Hand over</Button>
            <Button size="sm" variant="secondary" onClick={() => { setForm({ date: b.fitting_at?.slice(0, 10) || b.handover_date, time: b.fitting_at?.slice(11, 16) || '16:00', mode: b.fitting_mode }); setAct({ kind: 'fitting', b }); }}><CalendarClock className="size-3.5" /> {b.fitting_at ? 'Move fitting' : 'Set fitting'}</Button>
          </>}
          {b.status === 'with_client' && <Button size="sm" onClick={() => { setForm({ notes: '' }); setAct({ kind: 'returned', b }); }}><PackageCheck className="size-3.5" /> Mark returned</Button>}
          {b.status === 'returned' && <Button size="sm" onClick={() => { setForm({ damage: '0', notes: b.condition_notes }); setAct({ kind: 'settle', b }); }}><Wallet className="size-3.5" /> Settle deposit</Button>}
          {(b.status === 'confirmed' || b.status === 'with_client') && (
            <a href={whatsapp(reminder(b), b.client_phone)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#1f7a4d] hover:bg-good-soft">
              <MessageCircle className="size-3.5" /> Message
            </a>
          )}
          {b.status === 'confirmed' && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => confirm('Cancel this reservation? She will be notified in her private room.') && run(b, { action: 'cancel' }, 'Reservation cancelled')}>Cancel</Button>}
        </div>
      </Card>
    );
  };

  return (
    <div>
      <PageHeader eyebrow="Bookings" title="Occasions in motion"
        subtitle={`Fittings, handovers and hand-backs. Every piece goes to ${boutique.cleaning_partner || 'your cleaner'} automatically when it comes back.`} />

      {groups.every((g) => !g.items.length) && !past.length && (
        <Empty icon={<HandHeart className="size-5" />} title="No bookings yet">When a client reserves a piece from her private selection, it appears here.</Empty>
      )}

      {groups.map((g) => g.items.length > 0 && (
        <section key={g.key} className="mb-10">
          <h2 className="display mb-4 text-[22px]">{g.title} <span className="text-taupe">· {g.items.length}</span></h2>
          <div className="grid gap-4 md:grid-cols-2">{g.items.map(card)}</div>
        </section>
      ))}

      {past.length > 0 && (
        <section>
          <button onClick={() => setShowPast((s) => !s)} className="display mb-4 text-[22px] hover:underline">Past occasions <span className="text-taupe">· {past.length}</span></button>
          {showPast && (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13.5px]">
                <thead className="border-b border-line bg-parchment/60 text-[12px] text-taupe"><tr><th className="px-5 py-3 font-medium">Client</th><th className="px-3 py-3 font-medium">Piece</th><th className="px-3 py-3 font-medium">Dates</th><th className="px-3 py-3 text-right font-medium">Fee</th><th className="px-5 py-3 font-medium">Deposit</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {past.map((b) => (
                    <tr key={b.id} className={cx(b.status === 'cancelled' && 'opacity-50')}>
                      <td className="px-5 py-3 font-medium">{b.client_name}</td><td className="px-3 py-3">{b.piece_title}</td>
                      <td className="px-3 py-3 text-taupe">{dateShort(b.handover_date)} – {dateShort(b.return_due)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{b.status === 'cancelled' ? '—' : inr(b.fee + b.damage_charge)}</td>
                      <td className="px-5 py-3 capitalize text-taupe">{b.status === 'cancelled' ? 'cancelled' : b.deposit_status}{b.damage_charge ? ` (−${inr(b.damage_charge)})` : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </section>
      )}

      <Modal open={act?.kind === 'fitting'} onClose={() => setAct(null)} title="Fitting">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><input className="input" type="date" min={today} max={act?.b.handover_date} value={form.date || ''} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Time"><input className="input" type="time" value={form.time || ''} onChange={(e) => setForm({ ...form, time: e.target.value })} /></Field>
          </div>
          <Field label="Where">
            <select className="input" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}><option value="boutique">At the boutique (private trial room)</option><option value="home">At her home</option></select>
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button loading={busy} onClick={() => act && run(act.b, { action: 'fitting', fitting_at: `${form.date}T${form.time}`, fitting_mode: form.mode }, 'Fitting saved — she’s been told')}>Save fitting</Button></div>
        </div>
      </Modal>

      <Modal open={act?.kind === 'returned'} onClose={() => setAct(null)} title="Piece returned">
        <p className="mb-4 text-[14px] text-taupe">It will be logged as sent to {boutique.cleaning_partner || 'your cleaner'} today. You can settle the deposit once you’ve checked it.</p>
        <Field label="Condition notes (optional)"><textarea className="input min-h-[80px]" placeholder="e.g. Returned on time, all hooks intact" value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button loading={busy} onClick={() => act && run(act.b, { action: 'returned', condition_notes: form.notes }, 'Returned & sent for cleaning')}><ShieldCheck className="size-4" /> Returned — send to cleaner</Button></div>
      </Modal>

      <Modal open={act?.kind === 'settle'} onClose={() => setAct(null)} title="Settle deposit">
        {act && <p className="mb-4 text-[14px] text-taupe">Deposit held: <strong className="text-ink">{inr(act.b.deposit)}</strong>. Deduct only for real damage — clients told us complicated returns put them off.</p>}
        <div className="space-y-4">
          <Field label="Deduction for damage (₹)" hint="Leave at 0 to release the full deposit."><input className="input" inputMode="numeric" value={form.damage || ''} onChange={(e) => setForm({ ...form, damage: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="Notes"><textarea className="input min-h-[70px]" value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        </div>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button loading={busy} onClick={() => act && run(act.b, { action: 'settle', damage_charge: Number(form.damage || 0), condition_notes: form.notes }, Number(form.damage) ? 'Deposit settled' : 'Full deposit released')}>
          {Number(form.damage) ? `Return ${inr((act?.b.deposit || 0) - Number(form.damage))}` : 'Release full deposit'}</Button></div>
      </Modal>
    </div>
  );
}
