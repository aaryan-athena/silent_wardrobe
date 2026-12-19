import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BellOff, Clock, EyeOff, KeyRound, Link2, Package, Pause, Pencil, Play, Plus } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { dateLong, dateShort, inr, relative } from '../lib/format';
import { SIZES, type Client, type Request } from '../lib/types';
import { Avatar, Badge, Button, ButtonLink, Card, ErrorNote, Field, Modal, Photo, Spinner, useToast } from '../components/ui';
import { InviteShare } from './Clients';

interface Detail {
  client: Client; requests: Request[];
  bookings: { id: number; piece_title: string; piece_photos: string; occasion: string; event_date: string; fee: number; status: string }[];
  declined: { decline_reason: string; title: string; responded_at: string }[];
}
const reqTone = { new: 'warn', curating: 'warn', sent: 'neutral', accepted: 'good', closed: 'neutral' } as const;
const reqLabel = { new: 'New', curating: 'Curating', sent: 'Selections sent', accepted: 'Reserved', closed: 'Closed' };

export default function ClientDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, reload } = useApi<Detail>(`/owner/clients/${id}`, [id]);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  if (loading || !data) return <Spinner />;
  const c = data.client;
  const d = c.discretion || {};

  async function action(body: object, msg: string) {
    try { await api(`/owner/clients/${c.id}`, { method: 'PATCH', body }); toast(msg); reload(); }
    catch (e) { toast((e as Error).message); }
  }
  function openEdit() {
    setForm({ name: c.name, phone: c.phone, size: c.size, bust: c.bust?.toString() ?? '', waist: c.waist?.toString() ?? '', height: c.height?.toString() ?? '', preferences: c.preferences, notes: c.notes });
    setEdit(true);
  }
  async function save() {
    setError('');
    try { await api(`/owner/clients/${c.id}`, { method: 'PATCH', body: form }); setEdit(false); toast('Saved'); reload(); }
    catch (e) { setError((e as Error).message); }
  }
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <Link to="/studio/clients" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-taupe hover:text-ink"><ArrowLeft className="size-4" /> Clients</Link>

      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-5">
          <Avatar name={c.name} className="size-16 text-lg" />
          <div>
            <h1 className="display text-[34px] leading-tight">{c.name}</h1>
            <p className="text-taupe">{c.status === 'invited' ? 'Invited — hasn’t opened her link yet' : c.status === 'paused' ? 'Access paused' : `Active · last visit ${relative(c.last_seen_at) || '—'}`}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to={`/studio/requests?new=1&client=${c.id}`}><Plus className="size-4" /> Log a request for her</ButtonLink>
          <Button variant="secondary" onClick={openEdit}><Pencil className="size-4" /> Edit</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="display mb-4 text-xl">Fit & style</h2>
            <dl className="grid grid-cols-4 gap-3 text-center">
              {[['Size', c.size || '—'], ['Bust', c.bust ? `${c.bust}″` : '—'], ['Waist', c.waist ? `${c.waist}″` : '—'], ['Height', c.height ? `${c.height}` : '—']].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-parchment py-3"><dt className="text-[11px] text-taupe">{k}</dt><dd className="display text-xl">{v}</dd></div>
              ))}
            </dl>
            {c.preferences && <p className="mt-4 text-[14px] leading-relaxed">{c.preferences}</p>}
          </Card>

          <Card className="p-6">
            <h2 className="display mb-1 text-xl">Her discretion preferences</h2>
            <p className="mb-4 text-[12.5px] text-taupe">Set by her, from her private room. Please honour these at every handover.</p>
            <ul className="space-y-3 text-[14px]">
              <li className="flex items-center gap-3"><Package className="size-4 text-umber" />{d.discreet_packaging !== false ? 'Plain, unbranded packaging' : 'Branded packaging is fine'}</li>
              <li className="flex items-center gap-3"><EyeOff className="size-4 text-umber" />{d.no_social !== false ? 'Never photograph or post her in pieces' : 'Okay to feature (ask first)'}</li>
              <li className="flex items-center gap-3"><BellOff className="size-4 text-umber" />{d.plain_messages ? 'Keep messages vague — no outfit details' : 'Normal messages are fine'}</li>
              <li className="flex items-center gap-3"><Clock className="size-4 text-umber" />Contact: {d.contact_window || 'Any time'}</li>
            </ul>
          </Card>

          {c.notes && (
            <Card className="border-sand-deep bg-sand/30 p-6">
              <div className="eyebrow mb-2">Your private notes</div>
              <p className="text-[14px] leading-relaxed">{c.notes}</p>
            </Card>
          )}

          <InviteShare client={c} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => confirm('She will choose a new PIN next time she opens her link. Continue?') && action({ action: 'reset_pin' }, 'PIN reset')}><KeyRound className="size-3.5" /> Reset her PIN</Button>
            <Button size="sm" variant="ghost" onClick={() => confirm('Her old link will stop working. Continue?') && action({ action: 'new_link' }, 'New private link created')}><Link2 className="size-3.5" /> Issue a new link</Button>
            {c.status === 'paused'
              ? <Button size="sm" variant="ghost" onClick={() => action({ action: 'resume' }, 'Access restored')}><Play className="size-3.5" /> Restore access</Button>
              : <Button size="sm" variant="ghost" onClick={() => action({ action: 'pause' }, 'Access paused')}><Pause className="size-3.5" /> Pause access</Button>}
          </div>
        </div>

        <div className="space-y-4">
          <Card className="p-6">
            <h2 className="display mb-4 text-xl">Requests</h2>
            {data.requests.length === 0 ? <p className="text-[13.5px] text-taupe">No requests yet.</p> : (
              <ul className="divide-y divide-line">
                {data.requests.map((r) => (
                  <li key={r.id}>
                    <Link to={`/studio/requests/${r.id}`} className="flex items-center justify-between gap-3 py-3 hover:opacity-80">
                      <span><span className="font-medium">{r.occasion}</span> <span className="text-[13px] text-taupe">· {dateLong(r.event_date)}{r.source === 'owner' ? ' · logged by you' : ''}</span></span>
                      <Badge tone={reqTone[r.status]}>{reqLabel[r.status]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-6">
            <h2 className="display mb-4 text-xl">Occasions styled</h2>
            {data.bookings.length === 0 ? <p className="text-[13.5px] text-taupe">None yet.</p> : (
              <ul className="space-y-3">
                {data.bookings.map((b) => (
                  <li key={b.id} className="flex items-center gap-4">
                    <Photo src={JSON.parse(b.piece_photos || '[]')[0]} alt="" className="w-12 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{b.piece_title}</span><span className="text-[12.5px] text-taupe">{b.occasion} · {dateShort(b.event_date)} · {inr(b.fee)}</span></span>
                    <Badge tone={b.status === 'completed' ? 'good' : b.status === 'cancelled' ? 'neutral' : 'warn'}>{b.status.replace('_', ' ')}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {data.declined.length > 0 && (
            <Card className="p-6">
              <h2 className="display mb-1 text-xl">Pieces she passed on</h2>
              <p className="mb-4 text-[12.5px] text-taupe">Her reasons help you curate better next time.</p>
              <ul className="space-y-2.5 text-[13.5px]">
                {data.declined.map((x, i) => <li key={i}><span className="font-medium">{x.title}</span> <span className="italic text-taupe">— “{x.decline_reason}”</span></li>)}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <Modal open={edit} onClose={() => setEdit(false)} title="Edit client">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name"><input className="input" value={form.name || ''} onChange={set('name')} /></Field>
            <Field label="WhatsApp number"><input className="input" value={form.phone || ''} onChange={set('phone')} /></Field>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <Field label="Size"><select className="input !px-2" value={form.size} onChange={set('size')}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label="Bust″"><input className="input" value={form.bust || ''} onChange={set('bust')} /></Field>
            <Field label="Waist″"><input className="input" value={form.waist || ''} onChange={set('waist')} /></Field>
            <Field label="Height cm"><input className="input" value={form.height || ''} onChange={set('height')} /></Field>
          </div>
          <Field label="Style she loves"><input className="input" value={form.preferences || ''} onChange={set('preferences')} /></Field>
          <Field label="Private notes"><textarea className="input min-h-[80px]" value={form.notes || ''} onChange={set('notes')} /></Field>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEdit(false)}>Cancel</Button><Button onClick={save}>Save</Button></div>
        </div>
      </Modal>
    </div>
  );
}
