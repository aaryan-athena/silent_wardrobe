import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Inbox, Plus } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { addDays, cx, dateLong, inDays, inr, relative, todayISO } from '../lib/format';
import { CATEGORIES, COLOURS, OCCASIONS, type Client, type Request } from '../lib/types';
import { Badge, Button, Chip, Empty, ErrorNote, Field, Modal, PageHeader, Spinner } from '../components/ui';
import { useStudio } from './StudioLayout';

const TABS = [
  { key: 'open', label: 'To curate', test: (r: Request) => r.status === 'new' || r.status === 'curating' },
  { key: 'sent', label: 'Awaiting her', test: (r: Request) => r.status === 'sent' },
  { key: 'accepted', label: 'Reserved', test: (r: Request) => r.status === 'accepted' },
  { key: 'closed', label: 'Closed', test: (r: Request) => r.status === 'closed' },
];
const statusTone = { new: 'warn', curating: 'warn', sent: 'neutral', accepted: 'good', closed: 'neutral' } as const;
const statusLabel = { new: 'New', curating: 'Curating', sent: 'Awaiting her', accepted: 'Reserved', closed: 'Closed' };

export function LogRequestModal({ open, onClose, clientId }: { open: boolean; onClose: () => void; clientId?: number }) {
  const nav = useNavigate();
  const { data: clients } = useApi<Client[]>(open ? '/owner/clients' : null, [open]);
  const [f, setF] = useState({ client_id: clientId ? String(clientId) : '', occasion: 'Wedding', event_date: addDays(todayISO(), 14), days_needed: '3', budget_max: '', categories: [] as string[], colours: [] as string[], notes: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (clientId) setF((x) => ({ ...x, client_id: String(clientId) })); }, [clientId]);
  const toggle = (k: 'categories' | 'colours', v: string) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const { id } = await api<{ id: number }>('/owner/requests', { body: f }); onClose(); nav(`/studio/requests/${id}`); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Log a request" wide>
      <p className="-mt-2 mb-5 text-[13.5px] text-taupe">For when a client asks you in person or on WhatsApp. It goes straight into matching.</p>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client">
            <select className="input" required value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}>
              <option value="">Choose…</option>
              {(clients || []).filter((c) => c.status !== 'paused').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Occasion">
            <select className="input" value={f.occasion} onChange={(e) => setF({ ...f, occasion: e.target.value })}>{OCCASIONS.map((o) => <option key={o}>{o}</option>)}</select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date of occasion"><input className="input" type="date" min={addDays(todayISO(), 2)} value={f.event_date} onChange={(e) => setF({ ...f, event_date: e.target.value })} /></Field>
          <Field label="Days she needs it"><select className="input" value={f.days_needed} onChange={(e) => setF({ ...f, days_needed: e.target.value })}>{[1, 2, 3, 4, 5, 7].map((d) => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Budget up to (₹)"><input className="input" inputMode="numeric" value={f.budget_max} onChange={(e) => setF({ ...f, budget_max: e.target.value.replace(/\D/g, '') })} /></Field>
        </div>
        <div><span className="label">Looking for</span><div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => <Chip key={c} active={f.categories.includes(c)} onClick={() => toggle('categories', c)}>{c}</Chip>)}</div></div>
        <div><span className="label">Colours</span><div className="flex flex-wrap gap-2">{COLOURS.map((c) => <Chip key={c} active={f.colours.includes(c)} onClick={() => toggle('colours', c)}>{c}</Chip>)}</div></div>
        <Field label="Notes"><textarea className="input min-h-[70px]" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Log & find matches</Button></div>
      </form>
    </Modal>
  );
}

export default function Requests() {
  const { refreshCounts } = useStudio();
  const [params, setParams] = useSearchParams();
  const { data, loading } = useApi<Request[]>('/owner/requests');
  const [tab, setTab] = useState('open');
  const logOpen = params.get('new') === '1';
  const clientId = params.get('client') ? Number(params.get('client')) : undefined;
  useEffect(() => { refreshCounts(); /* eslint-disable-next-line */ }, []);

  const list = useMemo(() => (data || []).filter(TABS.find((t) => t.key === tab)!.test), [data, tab]);
  if (loading || !data) return <Spinner />;

  return (
    <div>
      <PageHeader eyebrow="Private requests" title="Who needs something special"
        subtitle="Clients ask privately — occasion, date, budget, size. You hand-pick a few pieces. Nothing is ever auto-published."
        actions={<Button variant="secondary" onClick={() => setParams({ new: '1' })}><Plus className="size-4" /> Log a request</Button>} />

      <div className="scroll-x -mx-4 mb-6 flex gap-2 px-4">
        {TABS.map((t) => <Chip key={t.key} active={tab === t.key} onClick={() => setTab(t.key)} className="shrink-0">{t.label} <span className="opacity-60">{data.filter(t.test).length}</span></Chip>)}
      </div>

      {list.length === 0 ? (
        <Empty icon={<Inbox className="size-5" />} title={tab === 'open' ? 'Nothing to curate' : 'Nothing here'}>
          {tab === 'open' ? 'When a client asks for something from her private link, it lands here.' : 'Requests will appear here as they move along.'}
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((r) => {
            const d = Math.round((new Date(r.event_date).getTime() - new Date(todayISO()).getTime()) / 86400000);
            return (
              <Link key={r.id} to={`/studio/requests/${r.id}`} className="card group flex flex-col p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge tone={statusTone[r.status]}>{statusLabel[r.status]}</Badge>
                    {r.source === 'owner' && <span className="text-[11.5px] text-taupe">logged by you</span>}
                  </div>
                  <span className={cx('text-[12px] font-medium', d <= 7 && r.status !== 'closed' && r.status !== 'accepted' ? 'text-bad' : 'text-taupe')}>{inDays(r.event_date)}</span>
                </div>
                <h3 className="display mt-4 text-[24px]">{r.client_name}</h3>
                <p className="text-[13.5px] text-taupe">{r.occasion} · {dateLong(r.event_date)} · {r.days_needed} day{r.days_needed > 1 ? 's' : ''}{r.budget_max ? ` · up to ${inr(r.budget_max)}` : ''}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[...r.categories, ...r.colours].map((t) => <span key={t} className="rounded-full bg-linen px-2.5 py-0.5 text-[11.5px] text-umber">{t}</span>)}
                </div>
                {r.notes && <p className="mt-3 line-clamp-2 text-[13.5px] italic text-ink/70">“{r.notes}”</p>}
                <div className="mt-auto flex items-center justify-between pt-5 text-[12.5px] text-taupe">
                  <span>{r.offer_count ? `${r.offer_count} shown${r.declined_count ? ` · ${r.declined_count} passed` : ''}` : `Asked ${relative(r.created_at)}`}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-umber">{r.status === 'new' || r.status === 'curating' ? 'Curate' : 'Open'} <ArrowRight className="size-3.5" /></span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <LogRequestModal open={logOpen} clientId={clientId} onClose={() => setParams({})} />
    </div>
  );
}
