import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pause, Pencil, Play, ShieldCheck, Tag, Trash2, TrendingDown, Waves } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { cx, dateFull, dateShort, inr } from '../lib/format';
import type { Piece } from '../lib/types';
import { Badge, Button, ButtonLink, Card, ErrorNote, Field, Modal, Photo, Spinner, StatusDot, VerdictBadge, useToast } from '../components/ui';
import { RecoveryProjection } from '../components/charts';
import { useStudio } from './StudioLayout';

interface Detail {
  piece: Piece;
  bookings: { id: number; client_name: string; occasion: string; handover_date: string; return_due: string; fee: number; status: string; damage_charge: number }[];
  offers: { id: number; client_name: string; occasion: string; event_date: string; status: string; decline_reason: string | null; created_at: string }[];
  cleanings: { id: number; partner: string; cost: number; sent_at: string; completed_at: string | null; seal_ref: string | null; booking_id: number | null }[];
  blocked: { from: string; to: string }[];
}

const offerTone: Record<string, 'good' | 'bad' | 'neutral' | 'warn'> = { accepted: 'good', declined: 'bad', sent: 'warn', withdrawn: 'neutral' };
const offerLabel: Record<string, string> = { accepted: 'Reserved', declined: 'Passed', sent: 'Awaiting reply', withdrawn: 'Withdrawn' };

export default function PieceDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { boutique } = useStudio();
  const { data, loading, reload } = useApi<Detail>(`/owner/pieces/${id}`, [id]);
  const [photo, setPhoto] = useState(0);
  const [closeMode, setCloseMode] = useState<'sold' | 'marked_down' | null>(null);
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading || !data) return <Spinner />;
  const { piece: p } = data;
  const a = p.advice;
  const closed = ['sold', 'marked_down'].includes(p.status);

  async function act(body: object, msg: string) {
    setBusy(true); setError('');
    try { await api(`/owner/pieces/${p.id}`, { method: 'PATCH', body }); toast(msg); setCloseMode(null); reload(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function sendCleaning() {
    try { await api('/owner/cleanings', { body: { piece_id: p.id } }); toast('Logged as sent to the cleaner'); reload(); }
    catch (e) { toast((e as Error).message); }
  }
  async function remove() {
    if (!confirm('Delete this piece? This cannot be undone.')) return;
    try { await api(`/owner/pieces/${p.id}`, { method: 'DELETE' }); toast('Piece deleted'); nav('/studio/pieces'); }
    catch (e) { alert((e as Error).message); }
  }

  return (
    <div>
      <Link to="/studio/pieces" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-taupe hover:text-ink"><ArrowLeft className="size-4" /> Private edit</Link>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,440px)_1fr]">
        {/* gallery */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Photo src={p.photos[photo]} alt={p.title} className="rounded-[var(--radius-card)]" />
          {p.photos.length > 1 && (
            <div className="mt-3 flex gap-2">
              {p.photos.map((u, i) => (
                <button key={u} onClick={() => setPhoto(i)} className={cx('w-16 overflow-hidden rounded-lg ring-2 transition', i === photo ? 'ring-espresso' : 'ring-transparent opacity-70 hover:opacity-100')}>
                  <Photo src={u} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3"><span className="eyebrow">{p.code} · {p.category}</span><StatusDot status={p.status} /></div>
          <h1 className="display mt-2 text-[34px] leading-tight md:text-[40px]">{p.title}</h1>
          <p className="mt-2 text-taupe">{[p.colour, p.fabric, `Size ${p.size}`].filter(Boolean).join(' · ')}</p>

          <div className="mt-6 flex flex-wrap gap-2">
            <ButtonLink to={`/studio/pieces/${p.id}/edit`} variant="secondary" size="sm"><Pencil className="size-3.5" /> Edit</ButtonLink>
            {!closed && p.status !== 'cleaning' && p.status !== 'with_client' && <Button variant="secondary" size="sm" onClick={sendCleaning}><Waves className="size-3.5" /> Send for cleaning</Button>}
            {!closed && p.status !== 'paused' && <Button variant="secondary" size="sm" onClick={() => act({ action: 'pause' }, 'Paused — hidden from matching')}><Pause className="size-3.5" /> Pause</Button>}
            {(p.status === 'paused' || closed) && <Button variant="secondary" size="sm" onClick={() => act({ action: 'resume' }, 'Back in your private edit')}><Play className="size-3.5" /> Return to private edit</Button>}
            {!closed && <Button variant="secondary" size="sm" onClick={() => { setCloseMode('sold'); setPrice(String(p.retail_price)); }}><Tag className="size-3.5" /> Sold</Button>}
            {!closed && <Button variant="secondary" size="sm" onClick={() => { setCloseMode('marked_down'); setPrice(String(a.markdownValue)); }}><TrendingDown className="size-3.5" /> Move to markdown</Button>}
            {p.stats.uses === 0 && data.bookings.length === 0 && <Button variant="ghost" size="sm" onClick={remove}><Trash2 className="size-3.5" /> Delete</Button>}
          </div>

          {/* advisor */}
          <Card className="mt-8 overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div>
                <div className="eyebrow mb-1.5">Rent-or-markdown advisor</div>
                <VerdictBadge advice={a} className="!text-[13px] !px-3 !py-1" />
              </div>
              <div className="text-right text-[12px] text-taupe">
                {a.weeksUnsold} weeks unsold · {a.weeksEnrolled} weeks in private edit<br />shown to {p.stats.recentOffers} client{p.stats.recentOffers === 1 ? '' : 's'} in 60 days
              </div>
            </div>
            <div>
              <div className="grid gap-6 border-b border-line p-6 md:grid-cols-2">
                <div>
                <ul className="space-y-3 text-[14px] leading-relaxed">
                  {a.reasons.map((r) => <li key={r} className="flex gap-2.5"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-gold" />{r}</li>)}
                </ul>
                </div>
                <div>
                <dl className="grid grid-cols-2 gap-4 text-[13px]">
                  <div><dt className="text-taupe">Recovered (net)</dt><dd className="display text-2xl">{inr(a.recovered)}</dd></div>
                  <div><dt className="text-taupe">Markdown value</dt><dd className="display text-2xl">{inr(a.markdownValue)}</dd></div>
                  <div><dt className="text-taupe">Net per occasion</dt><dd className={cx('font-semibold', a.netPerUse <= 0 && 'text-bad')}>{inr(a.netPerUse)}</dd></div>
                  <div><dt className="text-taupe">Worn</dt><dd className="font-semibold">{p.stats.uses} time{p.stats.uses === 1 ? '' : 's'}</dd></div>
                </dl>
                <p className="mt-5 text-[11.5px] leading-relaxed text-taupe">Rule of thumb, not a black box: markdown at {boutique.markdown_pct}% off, cleaning at {inr(boutique.cleaning_cost)} a cycle (change in Settings).</p>
                </div>
              </div>
              <div className="p-6">
                {a.netPerUse > 0 ? (
                  <RecoveryProjection netPerUse={a.netPerUse} recovered={a.recovered} uses={p.stats.uses} markdownValue={a.markdownValue} />
                ) : (
                  <div className="grid h-full place-items-center text-center text-sm text-taupe">The styling fee doesn’t cover cleaning, so private styling can’t beat markdown at this price.</div>
                )}
              </div>
            </div>
          </Card>

          {closed && (
            <Card className="mt-4 p-6">
              <div className="eyebrow mb-1.5">{p.status === 'sold' ? 'Sold' : 'Moved to markdown'} on {dateFull(p.closed_at)}</div>
              <p className="text-[15px]">Sale price {inr(p.sold_price)} + {inr(a.recovered)} recovered privately = <strong>{inr((p.sold_price || 0) + a.recovered)}</strong> in total,
                against {inr(a.markdownValue)} from a markdown alone.</p>
            </Card>
          )}

          {/* details */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Card className="p-6">
              <h2 className="display mb-4 text-xl">For clients</h2>
              <dl className="space-y-2.5 text-[13.5px]">
                {[['Styling fee', inr(p.styling_fee)], ['Refundable deposit', inr(p.deposit)], ['Measurements', [p.bust && `Bust ${p.bust}″`, p.waist && `Waist ${p.waist}″`, p.length && `Length ${p.length}″`].filter(Boolean).join(' · ') || '—'], ['Occasions', p.occasions.join(', ') || '—']]
                  .map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-taupe">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
              </dl>
              {p.description && <p className="mt-4 border-t border-line pt-4 text-[13.5px] leading-relaxed text-ink/75">{p.description}</p>}
            </Card>
            <Card className="p-6">
              <h2 className="display mb-4 flex items-center gap-2 text-xl"><ShieldCheck className="size-5 text-good" /> Hygiene</h2>
              <p className="text-[13.5px] text-taupe">Last professionally cleaned</p>
              <p className="display text-2xl">{p.last_cleaned_at ? dateFull(p.last_cleaned_at) : 'Not logged yet'}</p>
              <ul className="mt-4 space-y-2 border-t border-line pt-4 text-[13px]">
                {data.cleanings.slice(0, 4).map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className="text-taupe">{dateShort(c.sent_at)} → {c.completed_at ? dateShort(c.completed_at) : 'at cleaner'}{c.booking_id ? ' · after use' : ''}</span>
                    <span className="font-medium">{c.seal_ref || '—'}</span>
                  </li>
                ))}
                {!data.cleanings.length && <li className="text-taupe">No cleaning cycles logged.</li>}
              </ul>
            </Card>
          </div>

          {/* history */}
          <Card className="mt-4 p-6">
            <h2 className="display mb-4 text-xl">Who has seen it</h2>
            {data.offers.length === 0 ? <p className="text-[13.5px] text-taupe">Not offered to anyone yet. Open a request to suggest it.</p> : (
              <ul className="divide-y divide-line">
                {data.offers.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13.5px]">
                    <span><span className="font-medium">{o.client_name}</span> <span className="text-taupe">· {o.occasion} · {dateShort(o.event_date)}</span>
                      {o.decline_reason && <span className="block text-[12.5px] italic text-taupe">“{o.decline_reason}”</span>}</span>
                    <Badge tone={offerTone[o.status]}>{offerLabel[o.status] || o.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="mt-4 p-6">
            <h2 className="display mb-4 text-xl">Occasions</h2>
            {data.bookings.length === 0 ? <p className="text-[13.5px] text-taupe">No occasions yet.</p> : (
              <ul className="divide-y divide-line">
                {data.bookings.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-[13.5px]">
                    <span><span className="font-medium">{b.client_name}</span> <span className="text-taupe">· {b.occasion} · {dateShort(b.handover_date)} – {dateShort(b.return_due)}</span></span>
                    <span className="flex items-center gap-3"><span className="tabular-nums">{inr(b.fee + b.damage_charge)}</span><Badge tone={b.status === 'cancelled' ? 'neutral' : b.status === 'completed' ? 'good' : 'warn'}>{b.status.replace('_', ' ')}</Badge></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Modal open={!!closeMode} onClose={() => setCloseMode(null)} title={closeMode === 'sold' ? 'Mark as sold' : 'Move to markdown'}>
        <p className="mb-5 text-[14px] leading-relaxed text-taupe">
          {closeMode === 'sold'
            ? 'Great — a full or fair-price sale. Any pending selections for this piece will be withdrawn quietly.'
            : 'Markdown is the right fallback when a piece truly isn’t moving. Record the clearance price so your impact numbers stay honest.'}
        </p>
        <Field label="Sale price (₹)"><input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} /></Field>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setCloseMode(null)}>Cancel</Button>
          <Button loading={busy} onClick={() => act({ action: closeMode, price: Number(price) }, closeMode === 'sold' ? 'Marked as sold' : 'Moved to markdown')}>Confirm</Button>
        </div>
      </Modal>
    </div>
  );
}
