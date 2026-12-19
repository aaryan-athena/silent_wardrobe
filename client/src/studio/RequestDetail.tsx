import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, CalendarX2, MessageCircle, Send, Sparkles, X, Package, EyeOff, Clock } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { cx, dateLong, dateShort, firstName, inDays, inr, relative, whatsapp } from '../lib/format';
import type { Client, Piece, Request } from '../lib/types';
import { Avatar, Badge, Button, Card, Empty, Modal, Photo, Spinner, StatusDot, VerdictBadge, useToast } from '../components/ui';
import { useStudio } from './StudioLayout';

type Candidate = Piece & { match: { score: number; reasons: string[]; free: boolean }; already_offered: boolean };
interface Detail {
  request: Request; client: Client; candidates: Candidate[]; window: { handover: string; returnDue: string };
  offers: { id: number; piece_id: number; title: string; photos: string[]; styling_fee: number; size: string; status: string; decline_reason: string | null; note: string; created_at: string }[];
}
const concern = (r: string) => /off|above|asked for|passed|worn|vs |no size/i.test(r);
const offerTone = { accepted: 'good', declined: 'bad', sent: 'warn', withdrawn: 'neutral' } as const;
const offerLabel: Record<string, string> = { accepted: 'Reserved', declined: 'Passed', sent: 'Awaiting her', withdrawn: 'Withdrawn' };

function ScoreRing({ score }: { score: number }) {
  const r = 18, c = 2 * Math.PI * r;
  const color = score >= 70 ? '#2f6f4f' : score >= 45 ? '#a5834f' : '#b9aea6';
  return (
    <div className="relative grid size-12 shrink-0 place-items-center" title={`Match score ${score} of 100`}>
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90"><circle cx="22" cy="22" r={r} fill="none" stroke="#f0eee8" strokeWidth="4" /><circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} /></svg>
      <span className="text-[13px] font-semibold tabular-nums">{score}</span>
    </div>
  );
}

export default function RequestDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { refreshCounts } = useStudio();
  const { data, loading, reload } = useApi<Detail>(`/owner/requests/${id}`, [id]);
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ nudge: string; phone: string } | null>(null);

  const candidates = useMemo(() => (data?.candidates || []).filter((c) => showAll || (c.match.free && !c.already_offered)), [data, showAll]);
  if (loading || !data) return <Spinner />;
  const { request: r, client, offers } = data;
  const open = r.status !== 'closed' && r.status !== 'accepted';
  const d = client.discretion || {};
  const hidden = data.candidates.length - data.candidates.filter((c) => c.match.free && !c.already_offered).length;

  const toggle = (pid: number) => setPicked((p) => (p.includes(pid) ? p.filter((x) => x !== pid) : p.length >= 4 ? p : [...p, pid]));

  async function send() {
    setBusy(true);
    try {
      const res = await api<{ nudge: string; phone: string }>(`/owner/requests/${r.id}/offers`, { body: { piece_ids: picked, note } });
      setSent(res); setPicked([]); setNote(''); reload(); refreshCounts();
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  }
  async function withdraw(offerId: number) {
    await api(`/owner/offers/${offerId}`, { method: 'PATCH', body: { status: 'withdrawn' } });
    toast('Selection withdrawn'); reload();
  }
  async function closeRequest() {
    if (!confirm('Close this request? Any selections she hasn’t answered will be withdrawn.')) return;
    await api(`/owner/requests/${r.id}`, { method: 'PATCH', body: { status: 'closed' } });
    toast('Request closed'); reload(); refreshCounts();
  }

  return (
    <div className={cx(picked.length > 0 && 'pb-40')}>
      <Link to="/studio/requests" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-taupe hover:text-ink"><ArrowLeft className="size-4" /> Requests</Link>

      <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
        {/* request summary */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            <div className="bg-espresso p-6 text-ivory">
              <div className="flex items-center gap-3">
                <Avatar name={client.name} className="!bg-sand" />
                <div><Link to={`/studio/clients/${client.id}`} className="font-medium hover:underline">{client.name}</Link><div className="text-[12px] text-ivory/60">asked {relative(r.created_at)}{r.source === 'owner' ? ' · logged by you' : ''}</div></div>
              </div>
              <h1 className="mt-5 font-display text-[30px] leading-tight">{r.occasion}</h1>
              <p className="text-[14px] text-sand">{dateLong(r.event_date)} · {inDays(r.event_date)}</p>
            </div>
            <dl className="divide-y divide-line text-[13.5px]">
              {[
                ['Needs it for', `${r.days_needed} day${r.days_needed > 1 ? 's' : ''}`],
                ['Budget', r.budget_max ? `up to ${inr(r.budget_max)}` : 'Not given'],
                ['Size', [r.size || client.size, client.bust && `bust ${client.bust}″`, client.waist && `waist ${client.waist}″`].filter(Boolean).join(' · ') || '—'],
                ['Looking for', r.categories.join(', ') || 'Open to ideas'],
                ['Colours', r.colours.join(', ') || 'Any'],
                ['Piece window', `${dateShort(data.window.handover)} → ${dateShort(data.window.returnDue)}`],
              ].map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-6 py-2.5"><dt className="text-taupe">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
            </dl>
            {r.notes && <p className="border-t border-line bg-parchment/60 px-6 py-4 text-[14px] italic leading-relaxed">“{r.notes}”</p>}
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-6 py-4 text-[12px] text-taupe">
              {d.discreet_packaging !== false && <span className="inline-flex items-center gap-1.5"><Package className="size-3.5" />Plain packaging</span>}
              {d.no_social !== false && <span className="inline-flex items-center gap-1.5"><EyeOff className="size-3.5" />No photos</span>}
              {d.contact_window && <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{d.contact_window}</span>}
            </div>
            {client.preferences && <p className="border-t border-line px-6 py-4 text-[13px] text-taupe"><span className="font-medium text-ink">Her style:</span> {client.preferences}</p>}
          </Card>

          {offers.length > 0 && (
            <Card className="p-5">
              <h2 className="display mb-3 text-lg">Shown to her</h2>
              <ul className="space-y-3">
                {offers.map((o) => (
                  <li key={o.id} className="flex items-center gap-3">
                    <Photo src={o.photos[0]} alt="" className="w-10 shrink-0 rounded-md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium">{o.title}</span>
                      {o.decline_reason ? <span className="block truncate text-[12px] italic text-taupe">“{o.decline_reason}”</span> : <span className="text-[12px] text-taupe">{inr(o.styling_fee)} · {relative(o.created_at)}</span>}
                    </span>
                    <Badge tone={offerTone[o.status as keyof typeof offerTone]}>{offerLabel[o.status]}</Badge>
                    {o.status === 'sent' && <button onClick={() => withdraw(o.id)} className="rounded-full p-1 text-taupe hover:bg-linen" aria-label="Withdraw" title="Withdraw"><X className="size-4" /></button>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {open && <Button variant="ghost" size="sm" onClick={closeRequest}>Close this request</Button>}
        </aside>

        {/* candidates */}
        <section>
          {r.status === 'accepted' ? (
            <Empty icon={<Check className="size-5" />} title={`${firstName(client.name)} has reserved a piece`} action={<Link to="/studio/bookings" className="link text-sm">Go to bookings</Link>}>
              The booking, fitting and handover are tracked in Bookings.
            </Empty>
          ) : r.status === 'closed' ? (
            <Empty title="This request is closed">It’s kept here for your records.</Empty>
          ) : (
            <>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="eyebrow mb-1.5">Hand-pick up to four</div>
                  <h2 className="display text-[26px]">Best matches from your private edit</h2>
                  <p className="mt-1 text-[13.5px] text-taupe">Ranked by fit, category, budget and colour — free for her dates. You decide what she sees.</p>
                </div>
                {hidden > 0 && (
                  <button onClick={() => setShowAll((s) => !s)} className="shrink-0 text-[13px] font-medium text-umber hover:underline">
                    {showAll ? 'Hide unavailable' : `Show ${hidden} booked or already shown`}
                  </button>
                )}
              </div>
              {candidates.length === 0 ? (
                <Empty icon={<Sparkles className="size-5" />} title="No free pieces for these dates">Add a new piece to your private edit, or show booked pieces to plan around them.</Empty>
              ) : (
                <div className="space-y-3">
                  {candidates.map((c, i) => {
                    const sel = picked.includes(c.id);
                    const disabled = !c.match.free || c.already_offered;
                    return (
                      <button key={c.id} type="button" disabled={disabled} onClick={() => toggle(c.id)}
                        className={cx('card flex w-full gap-4 p-3 text-left transition animate-rise sm:p-4', sel ? 'ring-2 ring-espresso' : 'hover:shadow-[var(--shadow-lift)]', disabled && 'opacity-55')}
                        style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                        <Photo src={c.photos[0]} alt={c.title} className="w-24 shrink-0 rounded-xl sm:w-28" />
                        <div className="min-w-0 flex-1 py-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold tracking-wide text-taupe">{c.code} · {c.category} · {c.size}</div>
                              <div className="font-display text-[19px] leading-snug">{c.title}</div>
                              <div className="text-[13px] text-taupe">{inr(c.styling_fee)} fee · {c.colour}</div>
                            </div>
                            <ScoreRing score={c.match.score} />
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {c.match.reasons.map((x) => (
                              <span key={x} className={cx('rounded-full px-2.5 py-0.5 text-[11.5px]', concern(x) ? 'bg-warn-soft text-warn' : 'bg-good-soft text-good')}>{x}</span>
                            ))}
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-3">
                            <VerdictBadge advice={c.advice} />
                            {!c.match.free && <Badge tone="bad" icon={<CalendarX2 className="size-3.5" />}>Booked on her dates</Badge>}
                            {c.already_offered && <Badge>Already shown</Badge>}
                            {c.status === 'cleaning' && c.match.free && <StatusDot status="cleaning" />}
                          </div>
                        </div>
                        <span className={cx('mt-1 grid size-6 shrink-0 place-items-center rounded-full border-2 transition', sel ? 'border-espresso bg-espresso text-ivory' : 'border-line-strong')}>{sel && <Check className="size-3.5" />}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* send bar */}
      {picked.length > 0 && (
        <div className="fixed inset-x-0 bottom-[92px] z-30 px-3 lg:bottom-6 lg:left-[272px] lg:px-4 animate-rise">
          <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl bg-espresso p-4 text-ivory shadow-[var(--shadow-lift)] sm:flex-row sm:items-center">
            <div className="flex -space-x-3">
              {picked.map((pid) => <Photo key={pid} src={data.candidates.find((c) => c.id === pid)?.photos[0]} alt="" className="w-10 rounded-lg ring-2 ring-espresso" />)}
            </div>
            <input className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-[14px] text-ivory placeholder:text-ivory/50 focus:border-sand focus:outline-none"
              placeholder={`A personal note for ${firstName(client.name)} (optional)`} value={note} onChange={(e) => setNote(e.target.value)} />
            <Button variant="sand" onClick={send} loading={busy}><Send className="size-4" /> Send {picked.length} privately</Button>
          </div>
        </div>
      )}

      <Modal open={!!sent} onClose={() => setSent(null)} title="Sent — quietly">
        <p className="text-[14px] leading-relaxed text-taupe">The pieces are waiting in {firstName(client.name)}’s private room. She’ll see them next time she opens her link. Want to nudge her?</p>
        {sent && <p className="mt-4 rounded-xl bg-parchment p-4 text-[13.5px] leading-relaxed">{sent.nudge}</p>}
        {d.contact_window && d.contact_window !== 'Any time' && <p className="mt-3 text-[12.5px] text-warn">She prefers to be contacted: {d.contact_window}.</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setSent(null)}>Not now</Button>
          {sent && <a href={whatsapp(sent.nudge, sent.phone)} target="_blank" rel="noreferrer" onClick={() => setSent(null)}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1f7a4d] px-5 text-sm font-medium text-white hover:bg-[#176240]"><MessageCircle className="size-4" /> Nudge on WhatsApp</a>}
        </div>
      </Modal>
    </div>
  );
}
