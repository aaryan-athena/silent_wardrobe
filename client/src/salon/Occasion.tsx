import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { api, useApi } from '../lib/api';
import { dateLong, firstName, inDays, inr } from '../lib/format';
import type { ClientPiece, Request } from '../lib/types';
import { Badge, Button, Empty, Photo, Spinner, useToast } from '../components/ui';
import { useSalon } from './SalonLayout';

interface Detail { request: Request; selections: { id: number; status: string; note: string; decline_reason: string | null; piece: ClientPiece }[] }
const label: Record<string, [string, 'good' | 'warn' | 'neutral']> = { sent: ['For you to look at', 'warn'], accepted: ['Reserved', 'good'], declined: ['You passed', 'neutral'] };

export default function Occasion() {
  const { id } = useParams();
  const { me } = useSalon();
  const toast = useToast();
  const { data, loading, reload } = useApi<Detail>(`/client/requests/${id}`, [id]);
  if (loading || !data) return <Spinner />;
  const { request: r, selections } = data;
  const owner = firstName(me.boutique.owner_name);

  async function cancel() {
    if (!confirm(`Let ${owner} know you no longer need a look for this occasion?`)) return;
    await api(`/client/requests/${r.id}`, { method: 'PATCH', body: { status: 'closed' } });
    toast(`${owner} has been told`); reload();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/salon" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-taupe hover:text-ink"><ArrowLeft className="size-4" /> My room</Link>
      <div className="eyebrow mb-2">{dateLong(r.event_date)} · {inDays(r.event_date)}</div>
      <h1 className="display text-[36px] leading-tight">Your {r.occasion.toLowerCase()}</h1>
      <p className="mt-2 text-taupe">{[...r.categories, ...r.colours].join(' · ') || 'Open to ideas'}{r.budget_max ? ` · up to ${inr(r.budget_max)}` : ''}</p>
      {r.notes && <p className="mt-4 rounded-2xl bg-parchment p-5 italic text-ink/80">“{r.notes}”</p>}

      <div className="mt-10">
        {selections.length === 0 ? (
          r.status === 'closed' ? <Empty title="This occasion is closed" /> :
          <Empty icon={<Sparkles className="size-5" />} title={`${owner} is curating`}>She’s looking through the collection for you. You’ll see her picks here, usually within a day.</Empty>
        ) : (
          <div className="space-y-3">
            {selections.map((s) => (
              <Link key={s.id} to={`/salon/selection/${s.id}`} className="card flex items-center gap-4 p-4 transition hover:shadow-[var(--shadow-lift)]">
                <Photo src={s.piece.photos[0]} alt="" className="w-20 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-[19px]">{s.piece.title}</div>
                  <div className="text-[13px] text-taupe">{inr(s.piece.styling_fee)} · {s.piece.size}</div>
                  <Badge tone={label[s.status]?.[1] || 'neutral'} className="mt-2">{label[s.status]?.[0] || s.status}</Badge>
                </div>
                <ArrowRight className="size-4 text-taupe" />
              </Link>
            ))}
          </div>
        )}
      </div>
      {r.status !== 'closed' && r.status !== 'accepted' && <Button variant="ghost" size="sm" className="mt-8" onClick={cancel}>I no longer need this</Button>}
    </div>
  );
}
