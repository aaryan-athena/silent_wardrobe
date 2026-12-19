import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, Check, Home, Ruler, ShieldCheck, Store, X } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { addDays, cx, dateFull, dateLong, firstName, inr, todayISO } from '../lib/format';
import type { ClientPiece } from '../lib/types';
import { Button, ButtonLink, Chip, ErrorNote, Modal, Photo, Spinner } from '../components/ui';
import { useSalon } from './SalonLayout';

interface Detail {
  selection: { id: number; note: string; status: string; occasion: string; event_date: string; days_needed: number; request_id: number };
  piece: ClientPiece; window: { handover: string; returnDue: string }; available: boolean; booking: { id: number; status: string } | null;
}
const REASONS = ['Not quite my style', 'Colour isn’t quite me', 'Not quite my size', 'Over my budget', 'Found something else'];
const SLOTS = ['11:00', '13:00', '16:00', '18:30'];

export default function Selection() {
  const { id } = useParams();
  const nav = useNavigate();
  const { me } = useSalon();
  const { data, loading, reload } = useApi<Detail>(`/client/selections/${id}`, [id]);
  const [photo, setPhoto] = useState(0);
  const [reserve, setReserve] = useState(false);
  const [decline, setDecline] = useState(false);
  const [mode, setMode] = useState<'boutique' | 'home'>('boutique');
  const [day, setDay] = useState('');
  const [slot, setSlot] = useState('16:00');
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const fittingDays = useMemo(() => {
    if (!data) return [];
    const out: string[] = [];
    const start = addDays(todayISO(), 1);
    for (let d = start; d <= data.window.handover; d = addDays(d, 1)) out.push(d);
    return out.slice(-7);
  }, [data]);

  if (loading) return <Spinner />;
  if (!data) return (
    <div className="py-16 text-center"><h1 className="display text-3xl">This selection is no longer available</h1><ButtonLink to="/salon" variant="secondary" className="mt-6">Back to my room</ButtonLink></div>
  );
  const { piece: p, selection: s } = data;
  const owner = firstName(me.boutique.owner_name);
  const fitDiff = me.client.bust && p.bust ? Math.abs(me.client.bust - p.bust) : null;

  async function confirmReserve() {
    setBusy(true); setError('');
    try {
      await api(`/client/selections/${s.id}/accept`, { body: { fitting_mode: mode, fitting_at: day ? `${day}T${slot}` : null } });
      setReserve(false); setDone(true); reload();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function confirmDecline() {
    setBusy(true);
    try { await api(`/client/selections/${s.id}/decline`, { body: { reason: reason === 'Other' ? other || 'Not for me' : reason } }); nav('/salon'); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }

  if (done) return (
    <div className="mx-auto max-w-lg py-8 text-center animate-rise">
      <div className="mx-auto mb-6 w-48 overflow-hidden rounded-[20px] shadow-[var(--shadow-lift)]"><Photo src={p.photos[0]} alt="" /></div>
      <h1 className="display text-[34px] leading-tight">It’s yours for the {s.occasion.toLowerCase()}.</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-taupe">
        {day ? `Your fitting is on ${dateLong(day)}${mode === 'home' ? ' at your home' : ' in the private trial room'}.` : `${owner} will message you to set a fitting time.`} It will be cleaned, sealed and ready for you on {dateLong(data.window.handover)}, in plain packaging.
      </p>
      <ButtonLink to="/salon/wardrobe" className="mt-8">See my occasions</ButtonLink>
    </div>
  );

  return (
    <div className="pb-24 md:pb-0">
      <Link to="/salon" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-taupe hover:text-ink"><ArrowLeft className="size-4" /> My room</Link>
      <div className="grid gap-8 md:grid-cols-[1fr_1fr] md:gap-12">
        <div className="md:sticky md:top-24 md:self-start">
          <Photo src={p.photos[photo]} alt={p.title} className="-mx-5 md:mx-0 md:rounded-[24px]" />
          {p.photos.length > 1 && (
            <div className="mt-3 flex gap-2">
              {p.photos.map((u, i) => (
                <button key={u} onClick={() => setPhoto(i)} className={cx('w-16 overflow-hidden rounded-xl ring-2 transition', i === photo ? 'ring-espresso' : 'ring-transparent opacity-70')} aria-label={`Photo ${i + 1}`}><Photo src={u} alt="" /></button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="eyebrow">Set aside for your {s.occasion.toLowerCase()} · {dateLong(s.event_date)}</div>
          <h1 className="display mt-2 text-[34px] leading-tight md:text-[42px]">{p.title}</h1>
          <p className="mt-2 text-taupe">{[p.colour, p.fabric].filter(Boolean).join(' · ')}</p>

          {s.note && (
            <figure className="mt-6 rounded-2xl bg-parchment p-5">
              <blockquote className="font-display text-[18px] italic leading-relaxed text-espresso">“{s.note}”</blockquote>
              <figcaption className="mt-2 text-[12.5px] text-taupe">— {me.boutique.owner_name}</figcaption>
            </figure>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="text-[12px] text-taupe">Styling for {s.days_needed} day{s.days_needed > 1 ? 's' : ''}</div>
              <div className="display mt-1 text-[28px]">{inr(p.styling_fee)}</div>
              <div className="text-[11.5px] text-taupe">Boutique price {inr(p.retail_price)}</div>
            </div>
            <div className="rounded-2xl border border-line bg-white p-4">
              <div className="text-[12px] text-taupe">Refundable deposit</div>
              <div className="display mt-1 text-[28px]">{inr(p.deposit)}</div>
              <div className="text-[11.5px] text-taupe">Returned after hand-back</div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-good/20 bg-good-soft/60 p-5">
            <div className="flex items-center gap-2 font-medium text-good"><ShieldCheck className="size-5" /> Professionally cleaned & sealed</div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink/80">
              {p.last_cleaned_at ? <>Last dry-cleaned on <strong>{dateFull(p.last_cleaned_at)}</strong></> : 'Will be dry-cleaned before it reaches you'} by {p.cleaning_partner || 'our cleaning partner'}, then sealed in a fresh garment bag.
              It’s cleaned again after you hand it back — every single time.
            </p>
          </div>

          <div className="mt-4 rounded-2xl border border-line bg-white p-5">
            <div className="mb-3 flex items-center gap-2 font-medium"><Ruler className="size-4 text-umber" /> Fit</div>
            <dl className="grid grid-cols-3 gap-3 text-center text-[13px]">
              {([['Size', p.size], ['Bust', p.bust ? `${p.bust}″` : ''], ['Waist', p.waist ? `${p.waist}″` : '']] as string[][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="rounded-xl bg-parchment py-2.5"><dt className="text-[11px] text-taupe">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
            {fitDiff != null && <p className="mt-3 text-[13px] text-taupe">{fitDiff <= 1.5 ? 'Very close to your measurements.' : `About ${fitDiff.toFixed(1)}″ from your measurements — ${owner} will adjust at your fitting.`}</p>}
          </div>

          {p.description && <p className="mt-6 text-[15px] leading-relaxed text-ink/80">{p.description}</p>}

          <div className="mt-6 rounded-2xl bg-parchment/70 p-5 text-[13.5px] leading-relaxed text-ink/80">
            <div className="mb-1 font-medium text-ink">How it works</div>
            Fitting in a private trial room or at your home → ready for you {dateLong(data.window.handover)} in plain packaging → hand back by {dateLong(data.window.returnDue)}.
            You pay the styling fee and deposit to {owner} at handover (UPI or cash).
          </div>

          {/* actions */}
          <div className="fixed inset-x-3 bottom-[92px] z-20 rounded-2xl border border-line bg-ivory/95 p-3 shadow-[var(--shadow-lift)] backdrop-blur md:static md:mt-8 md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none">
            {s.status === 'sent' ? (
              data.available ? (
                <div className="flex gap-3">
                  <Button variant="secondary" size="lg" className="flex-1 md:flex-none" onClick={() => setDecline(true)}>Not for me</Button>
                  <Button size="lg" className="flex-[2] md:flex-none md:px-10" onClick={() => { setReserve(true); setDay(fittingDays[Math.max(0, fittingDays.length - 3)] || ''); }}><CalendarCheck className="size-4" /> Reserve for my {s.occasion.toLowerCase()}</Button>
                </div>
              ) : <p className="rounded-xl bg-warn-soft p-4 text-[14px] text-warn">This piece was just reserved for those dates. {owner} will suggest something else.</p>
            ) : s.status === 'accepted' ? (
              <div className="flex items-center gap-2 rounded-xl bg-good-soft p-4 text-[14px] font-medium text-good"><Check className="size-4" /> Reserved for your {s.occasion.toLowerCase()}. <Link to="/salon/wardrobe" className="ml-auto underline">Details</Link></div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-linen p-4 text-[14px] text-umber"><X className="size-4" /> You passed on this one.</div>
            )}
          </div>
        </div>
      </div>

      <Modal open={reserve} onClose={() => setReserve(false)} title="Reserve this piece">
        <div className="space-y-6">
          <div>
            <span className="label">Where would you like your fitting?</span>
            <div className="grid grid-cols-2 gap-3">
              {([['boutique', 'Private trial room', `${me.boutique.name}, ${me.boutique.area}`, Store], ['home', 'At my home', `${owner} brings it to you`, Home]] as const).map(([k, t, sub, Icon]) => (
                <button key={k} type="button" onClick={() => setMode(k)} className={cx('rounded-2xl border p-4 text-left transition', mode === k ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-white')}>
                  <Icon className={cx('mb-2 size-5', mode === k ? 'text-sand' : 'text-umber')} />
                  <div className="text-[14px] font-medium">{t}</div><div className={cx('text-[12px]', mode === k ? 'text-ivory/60' : 'text-taupe')}>{sub}</div>
                </button>
              ))}
            </div>
          </div>
          {fittingDays.length > 0 ? (
            <div>
              <span className="label">Fitting day</span>
              <div className="scroll-x -mx-1 flex gap-2 px-1">
                {fittingDays.map((d) => {
                  const dt = new Date(d + 'T00:00');
                  return (
                    <button key={d} type="button" onClick={() => setDay(d)} className={cx('flex w-14 shrink-0 flex-col items-center rounded-2xl border py-2', day === d ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-white')}>
                      <span className="text-[10.5px] font-semibold uppercase opacity-70">{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                      <span className="display text-[19px] text-inherit">{dt.getDate()}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">{SLOTS.map((t) => <Chip key={t} active={slot === t} onClick={() => setSlot(t)}>{Number(t.slice(0, 2)) > 12 ? `${Number(t.slice(0, 2)) - 12}:${t.slice(3)} pm` : `${Number(t.slice(0, 2))}:${t.slice(3)} ${Number(t.slice(0, 2)) === 12 ? 'pm' : 'am'}`}</Chip>)}</div>
              <p className="mt-2 text-[12px] text-taupe">{owner} will confirm the time with you.</p>
            </div>
          ) : <p className="text-[13.5px] text-taupe">Your occasion is close — {owner} will message you to arrange a quick fitting.</p>}
          <div className="divide-y divide-line rounded-2xl border border-line bg-white text-[14px]">
            {[['Ready for you', dateLong(data.window.handover)], ['Hand back by', dateLong(data.window.returnDue)], ['Styling fee', inr(p.styling_fee)], ['Refundable deposit', inr(p.deposit)]]
              .map(([k, v]) => <div key={k} className="flex justify-between px-4 py-2.5"><span className="text-taupe">{k}</span><span className="font-medium">{v}</span></div>)}
          </div>
          <ErrorNote>{error}</ErrorNote>
          <Button size="lg" className="w-full" loading={busy} onClick={confirmReserve}>Confirm reservation</Button>
          <p className="text-center text-[12px] text-taupe">Nothing to pay now. Settle with {owner} at handover.</p>
        </div>
      </Modal>

      <Modal open={decline} onClose={() => setDecline(false)} title="Not quite right?">
        <p className="mb-4 text-[14px] text-taupe">No problem at all. A quick reason helps {owner} find something better — it stays between you two.</p>
        <div className="flex flex-wrap gap-2">{[...REASONS, 'Other'].map((r) => <Chip key={r} active={reason === r} onClick={() => setReason(r)}>{r}</Chip>)}</div>
        {reason === 'Other' && <input className="input mt-3" placeholder="Tell her a little more" value={other} onChange={(e) => setOther(e.target.value)} />}
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDecline(false)}>Keep it</Button><Button loading={busy} disabled={!reason} onClick={confirmDecline}>Pass on this piece</Button></div>
      </Modal>
    </div>
  );
}
