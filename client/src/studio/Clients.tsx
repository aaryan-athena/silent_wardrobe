import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Copy, MessageCircle, Search, UserPlus, Users } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { relative, whatsapp } from '../lib/format';
import { SIZES, type Client } from '../lib/types';
import { Avatar, Badge, Button, Empty, ErrorNote, Field, Modal, PageHeader, Spinner, useToast } from '../components/ui';

export function InviteShare({ client }: { client: Client }) {
  const toast = useToast();
  const copy = async (text: string, msg: string) => {
    try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt('Copy this:', text); }
  };
  return (
    <div className="rounded-2xl border border-line bg-parchment/60 p-5">
      <div className="eyebrow mb-2">Private invitation</div>
      <p className="text-[13.5px] leading-relaxed text-ink/80">{client.invite_message}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={whatsapp(client.invite_message, client.phone)} target="_blank" rel="noreferrer"
          className="inline-flex h-9 items-center gap-2 rounded-full bg-[#1f7a4d] px-4 text-[13px] font-medium text-white hover:bg-[#176240]">
          <MessageCircle className="size-4" /> Send on WhatsApp
        </a>
        <Button size="sm" variant="secondary" onClick={() => copy(client.invite_message, 'Message copied')}><Copy className="size-3.5" /> Copy message</Button>
        <Button size="sm" variant="ghost" onClick={() => copy(client.invite_url, 'Link copied')}>Copy link only</Button>
      </div>
      <p className="mt-3 text-[12px] text-taupe">She’ll choose a 4-digit PIN the first time she opens it. The link only works for her.</p>
    </div>
  );
}

const statusMeta = { invited: { label: 'Invited', tone: 'warn' as const }, active: { label: 'Active', tone: 'good' as const }, paused: { label: 'Paused', tone: 'neutral' as const } };

export default function Clients() {
  const { data, loading, reload } = useApi<Client[]>('/owner/clients');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<Client | null>(null);
  const [form, setForm] = useState<Record<string, string>>({ size: 'M' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => (data || []).filter((c) => !q || `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase())), [data, q]);
  if (loading || !data) return <Spinner />;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const c = await api<Client>('/owner/clients', { body: form }); setCreated(c); setForm({ size: 'M' }); reload(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  const close = () => { setAdding(false); setCreated(null); setError(''); };

  return (
    <div>
      <PageHeader eyebrow="Trusted clients" title="Your private client list"
        subtitle="Only the regulars you know personally. Each gets her own private link — there is no sign-up page, and no one can find your boutique here."
        actions={<Button onClick={() => setAdding(true)}><UserPlus className="size-4" /> Invite a client</Button>} />

      <div className="mb-5 grid grid-cols-3 gap-3 sm:max-w-lg">
        {(['active', 'invited', 'paused'] as const).map((s) => (
          <div key={s} className="rounded-xl border border-line bg-white px-4 py-3"><div className="text-[12px] text-taupe">{statusMeta[s].label}</div><div className="display text-2xl">{data.filter((c) => c.status === s).length}</div></div>
        ))}
      </div>

      {data.length > 6 && (
        <div className="relative mb-5 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-taupe" />
          <input className="input !rounded-full !py-2 pl-9" placeholder="Search clients" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search clients" />
        </div>
      )}

      {data.length === 0 ? (
        <Empty icon={<Users className="size-5" />} title="Invite your first client" action={<Button onClick={() => setAdding(true)}>Invite a client</Button>}>
          Start with two or three regulars who you think would appreciate a private option.
        </Empty>
      ) : (
        <div className="card divide-y divide-line">
          {list.map((c) => (
            <Link key={c.id} to={`/studio/clients/${c.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-parchment/50">
              <Avatar name={c.name} className="size-11" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{c.name}</span><Badge tone={statusMeta[c.status].tone}>{statusMeta[c.status].label}</Badge></div>
                <div className="truncate text-[12.5px] text-taupe">{[c.size && `Size ${c.size}`, c.preferences].filter(Boolean).join(' · ') || 'No preferences noted'}</div>
              </div>
              <div className="hidden text-right text-[12.5px] text-taupe sm:block">
                <div><span className="font-semibold text-ink">{c.booking_count}</span> occasion{c.booking_count === 1 ? '' : 's'} · <span className="font-semibold text-ink">{c.request_count}</span> request{c.request_count === 1 ? '' : 's'}</div>
                <div>{c.last_seen_at ? `Last visit ${relative(c.last_seen_at)}` : 'Hasn’t opened her link yet'}</div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal open={adding} onClose={close} title={created ? `${created.name.split(' ')[0]} is on your list` : 'Invite a trusted client'}>
        {created ? (
          <div className="space-y-5">
            <InviteShare client={created} />
            <div className="flex justify-end gap-2">
              <Link to={`/studio/clients/${created.id}`} className="inline-flex h-10 items-center rounded-full px-5 text-sm font-medium text-umber hover:bg-linen">View profile</Link>
              <Button onClick={close}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><input className="input" required value={form.name || ''} onChange={set('name')} /></Field>
              <Field label="WhatsApp number"><input className="input" type="tel" placeholder="+91" value={form.phone || ''} onChange={set('phone')} /></Field>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <Field label="Size"><select className="input !px-2" value={form.size} onChange={set('size')}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Bust″"><input className="input" inputMode="decimal" value={form.bust || ''} onChange={set('bust')} /></Field>
              <Field label="Waist″"><input className="input" inputMode="decimal" value={form.waist || ''} onChange={set('waist')} /></Field>
              <Field label="Height cm"><input className="input" inputMode="numeric" value={form.height || ''} onChange={set('height')} /></Field>
            </div>
            <Field label="Style she loves"><input className="input" placeholder="e.g. Ivory, pastels, light fabrics" value={form.preferences || ''} onChange={set('preferences')} /></Field>
            <Field label="Private notes" hint="Only you see this — e.g. ‘plain bags only’, ‘never call, WhatsApp only’.">
              <textarea className="input min-h-[80px]" value={form.notes || ''} onChange={set('notes')} />
            </Field>
            <ErrorNote>{error}</ErrorNote>
            <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button type="submit" loading={busy}>Create private link</Button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
