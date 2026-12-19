import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ShieldCheck, Waves } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { dateShort, inr, todayISO } from '../lib/format';
import type { Piece } from '../lib/types';
import { Button, Card, Empty, ErrorNote, Field, Modal, PageHeader, Photo, Spinner, Stat, useToast } from '../components/ui';
import { useStudio } from './StudioLayout';

interface Cleaning { id: number; piece_id: number; piece_title: string; piece_code: string; piece_photos: string[]; client_name: string | null; booking_id: number | null; partner: string; cost: number; sent_at: string; completed_at: string | null; seal_ref: string | null }

export default function Care() {
  const { boutique } = useStudio();
  const toast = useToast();
  const { data, loading, reload } = useApi<Cleaning[]>('/owner/cleanings');
  const { data: pieces } = useApi<Piece[]>('/owner/pieces');
  const [done, setDone] = useState<Cleaning | null>(null);
  const [form, setForm] = useState({ date: todayISO(), seal: '', cost: '' });
  const [sendId, setSendId] = useState('');
  const [error, setError] = useState('');

  if (loading || !data) return <Spinner />;
  const open = data.filter((c) => !c.completed_at);
  const history = data.filter((c) => c.completed_at);
  const turn = history.map((c) => (new Date(c.completed_at!).getTime() - new Date(c.sent_at).getTime()) / 86400000);
  const avg = turn.length ? (turn.reduce((a, b) => a + b, 0) / turn.length).toFixed(1) : '—';
  const sendable = (pieces || []).filter((p) => ['available', 'reserved', 'paused'].includes(p.status));

  async function complete() {
    if (!done) return;
    setError('');
    try {
      await api(`/owner/cleanings/${done.id}`, { method: 'PATCH', body: { completed_at: form.date, seal_ref: form.seal, cost: Number(form.cost || done.cost) } });
      toast('Cleaned & sealed — ready to offer'); setDone(null); reload();
    } catch (e) { setError((e as Error).message); }
  }
  async function send() {
    try { await api('/owner/cleanings', { body: { piece_id: Number(sendId) } }); toast('Logged as sent to the cleaner'); setSendId(''); reload(); }
    catch (e) { toast((e as Error).message); }
  }

  return (
    <div>
      <PageHeader eyebrow="Care & cleaning" title="Clean before, clean after. Every time."
        subtitle={`86% of the people we surveyed named hygiene as their biggest worry. Each client sees the last professional clean on her selection — so this log is your promise, kept.`} />

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="At the cleaner now" value={open.length} />
        <Stat label="Cycles completed" value={history.length} />
        <Stat label="Average turnaround" value={`${avg} d`} />
        <Stat label="Cleaning partner" value={<span className="text-[18px]">{boutique.cleaning_partner || 'Not set'}</span>} note={`${inr(boutique.cleaning_cost)} per cycle`} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <h2 className="display mb-4 text-[22px]">At the cleaner</h2>
          {open.length === 0 ? (
            <Empty icon={<ShieldCheck className="size-5" />} title="Everything is clean">Returned pieces are logged here automatically.</Empty>
          ) : (
            <div className="space-y-3">
              {open.map((c) => (
                <Card key={c.id} className="flex items-center gap-4 p-4">
                  <Photo src={c.piece_photos[0]} alt="" className="w-14 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/studio/pieces/${c.piece_id}`} className="block truncate font-medium hover:underline">{c.piece_title}</Link>
                    <div className="text-[12.5px] text-taupe">Sent {dateShort(c.sent_at)} · {c.partner || 'cleaner'}{c.client_name ? ` · after ${c.client_name.split(' ')[0]}` : ' · intake clean'}</div>
                  </div>
                  <Button size="sm" onClick={() => { setDone(c); setForm({ date: todayISO(), seal: '', cost: String(c.cost) }); }}><Check className="size-3.5" /> Cleaned</Button>
                </Card>
              ))}
            </div>
          )}

          <Card className="mt-6 p-5">
            <h3 className="font-medium">Send a piece for cleaning</h3>
            <p className="mb-3 text-[12.5px] text-taupe">For a refresh after a trial, or before a long-reserved occasion.</p>
            <div className="flex gap-2">
              <select className="input" value={sendId} onChange={(e) => setSendId(e.target.value)} aria-label="Piece">
                <option value="">Choose a piece…</option>
                {sendable.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.title}</option>)}
              </select>
              <Button disabled={!sendId} onClick={send}><Waves className="size-4" /> Send</Button>
            </div>
          </Card>
        </section>

        <section>
          <h2 className="display mb-4 text-[22px]">Recent log</h2>
          <Card className="divide-y divide-line">
            {history.slice(0, 14).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 px-5 py-3 text-[13px]">
                <span className="min-w-0"><span className="block truncate font-medium">{c.piece_title}</span><span className="text-taupe">{dateShort(c.sent_at)} → {dateShort(c.completed_at)} · {inr(c.cost)}</span></span>
                <span className="shrink-0 rounded-md bg-parchment px-2 py-1 font-mono text-[11px] text-umber">{c.seal_ref}</span>
              </div>
            ))}
            {!history.length && <p className="px-5 py-8 text-center text-sm text-taupe">No completed cycles yet.</p>}
          </Card>
        </section>
      </div>

      <Modal open={!!done} onClose={() => setDone(null)} title="Cleaned & sealed">
        <p className="mb-4 text-[14px] text-taupe">{done?.piece_title} — this date is what clients will see as “last professionally cleaned”.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Collected on"><input className="input" type="date" max={todayISO()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Cost (₹)"><input className="input" inputMode="numeric" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value.replace(/\D/g, '') })} /></Field>
        </div>
        <Field label="Seal / bill reference (optional)" className="mt-3"><input className="input" placeholder="e.g. PF-2231" value={form.seal} onChange={(e) => setForm({ ...form, seal: e.target.value })} /></Field>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDone(null)}>Cancel</Button><Button onClick={complete}><ShieldCheck className="size-4" /> Mark clean</Button></div>
      </Modal>
    </div>
  );
}
