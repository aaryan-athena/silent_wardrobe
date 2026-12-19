import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Gem, HandHeart, Inbox, PackageCheck, Scissors, TrendingDown, Waves, Wallet, Plus } from 'lucide-react';
import { useApi } from '../lib/api';
import { cx, dateLong, firstName, inDays, inr, time12 } from '../lib/format';
import type { Piece, Request } from '../lib/types';
import { Badge, ButtonLink, Card, Empty, Photo, SectionTitle, Spinner, VerdictBadge } from '../components/ui';
import { useStudio } from './StudioLayout';

interface Dash {
  kpis: { live: number; available: number; openRequests: number; awaitingClient: number; out: number; netRecovered: number; markdownBaseline: number; activeClients: number };
  tasks: { kind: string; due: string; title: string; detail: string; link: string; urgent: boolean }[];
  agenda: { date: string; time?: string; kind: string; title: string; detail: string }[];
  requests: Request[];
  spotlight: Piece[];
}

const taskIcon: Record<string, React.ReactNode> = {
  request: <Inbox className="size-4" />, return: <PackageCheck className="size-4" />, handover: <HandHeart className="size-4" />,
  deposit: <Wallet className="size-4" />, cleaning: <Waves className="size-4" />, markdown: <TrendingDown className="size-4" />,
};
const agendaIcon: Record<string, React.ReactNode> = { fitting: <Scissors className="size-4" />, handover: <HandHeart className="size-4" />, return: <PackageCheck className="size-4" /> };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard() {
  const { boutique } = useStudio();
  const { data, loading } = useApi<Dash>('/owner/dashboard');
  if (loading || !data) return <Spinner />;
  const { kpis } = data;
  const delta = kpis.netRecovered;

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between animate-rise">
        <div>
          <div className="eyebrow mb-2">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className="display text-[34px] leading-tight md:text-[40px]">{greeting()}, {firstName(boutique.owner_name)}.</h1>
          <p className="mt-1.5 text-taupe">
            {kpis.openRequests ? <>{kpis.openRequests} client{kpis.openRequests > 1 ? 's are' : ' is'} waiting for you to curate.</> : 'No requests waiting — a quiet day.'}
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink to="/studio/requests?new=1" variant="secondary"><Plus className="size-4" /> Log a request</ButtonLink>
          <ButtonLink to="/studio/pieces/new"><Gem className="size-4" /> Add a piece</ButtonLink>
        </div>
      </div>

      {/* hero metric + kpis */}
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card className="relative overflow-hidden bg-espresso p-7 text-ivory animate-rise">
          <img src="/media/textile.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-15" />
          <div className="relative">
            <div className="text-[12px] font-medium uppercase tracking-[0.14em] text-sand/80">Recovered privately, net of cleaning</div>
            <div className="mt-3 font-display text-[52px] leading-none md:text-[60px]">{inr(delta)}</div>
            <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ivory/70">
              From pieces that would otherwise be heading to a {boutique.markdown_pct}% markdown — and every one of them is still yours.
            </p>
            <Link to="/studio/impact" className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-sand hover:underline">See the full impact <ArrowRight className="size-3.5" /></Link>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Requests to curate', value: kpis.openRequests, to: '/studio/requests' },
            { label: 'Selections awaiting reply', value: kpis.awaitingClient, to: '/studio/requests' },
            { label: 'Out with clients', value: kpis.out, to: '/studio/bookings' },
            { label: 'Pieces in private edit', value: kpis.live, note: `${kpis.available} ready to offer`, to: '/studio/pieces' },
          ].map((k, i) => (
            <Link key={k.label} to={k.to} className="card p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] animate-rise" style={{ animationDelay: `${(i + 1) * 50}ms` }}>
              <div className="text-[12px] font-medium text-taupe">{k.label}</div>
              <div className="display mt-2 text-[34px] leading-none">{k.value}</div>
              {k.note && <div className="mt-1.5 text-[12px] text-taupe">{k.note}</div>}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        {/* needs you */}
        <section className="min-w-0">
          <SectionTitle eyebrow="Needs you" title="Your list for today" />
          {data.tasks.length === 0 ? (
            <Empty icon={<PackageCheck className="size-5" />} title="All caught up">Nothing needs your attention right now.</Empty>
          ) : (
            <Card className="divide-y divide-line">
              {data.tasks.map((t, i) => (
                <Link key={i} to={t.link} className="flex items-center gap-4 px-5 py-4 transition hover:bg-parchment/60">
                  <span className={cx('grid size-9 shrink-0 place-items-center rounded-full', t.urgent ? 'bg-bad-soft text-bad' : t.kind === 'markdown' ? 'bg-warn-soft text-warn' : 'bg-linen text-umber')}>{taskIcon[t.kind]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium">{t.title}</span>
                    <span className="block truncate text-[12.5px] text-taupe">{t.detail}</span>
                  </span>
                  {t.urgent && <Badge tone="bad">Urgent</Badge>}
                  <ArrowRight className="size-4 shrink-0 text-taupe" />
                </Link>
              ))}
            </Card>
          )}
        </section>

        {/* coming up */}
        <section className="min-w-0">
          <SectionTitle eyebrow="Coming up" title="Fittings & handovers" action={<Link to="/studio/schedule" className="text-[13px] font-medium text-umber hover:underline">Full schedule</Link>} />
          {data.agenda.length === 0 ? (
            <Empty icon={<CalendarClock className="size-5" />} title="A clear week">Fittings, handovers and hand-backs will show here.</Empty>
          ) : (
            <Card className="p-2">
              {data.agenda.map((a, i) => (
                <div key={i} className="flex gap-4 rounded-xl px-3 py-3">
                  <div className="w-12 shrink-0 text-center">
                    <div className="text-[11px] font-semibold uppercase text-taupe">{new Date(a.date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short' })}</div>
                    <div className="display text-[22px] leading-tight">{new Date(a.date + 'T00:00').getDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1 border-l border-line pl-4">
                    <div className="flex items-center gap-2 text-[14px] font-medium"><span className="text-umber">{agendaIcon[a.kind]}</span>{a.title}</div>
                    <div className="truncate text-[12.5px] text-taupe">{a.time ? `${time12(a.time)} · ` : ''}{a.detail} · {inDays(a.date)}</div>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </section>
      </div>

      {/* requests */}
      {data.requests.length > 0 && (
        <section className="mt-12">
          <SectionTitle eyebrow="Private requests" title="Clients waiting on you" action={<Link to="/studio/requests" className="text-[13px] font-medium text-umber hover:underline">All requests</Link>} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.requests.map((r) => (
              <Link key={r.id} to={`/studio/requests/${r.id}`} className="card group p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                <div className="flex items-center justify-between">
                  <Badge tone={r.status === 'new' ? 'warn' : 'neutral'}>{r.status === 'new' ? 'New' : 'Curating'}</Badge>
                  <span className="text-[12px] text-taupe">{inDays(r.event_date)}</span>
                </div>
                <h3 className="display mt-4 text-[22px]">{r.client_name}</h3>
                <p className="text-[13.5px] text-taupe">{r.occasion} · {dateLong(r.event_date)}{r.budget_max ? ` · up to ${inr(r.budget_max)}` : ''}</p>
                {r.notes && <p className="mt-3 line-clamp-2 text-[13.5px] italic leading-relaxed text-ink/70">“{r.notes}”</p>}
                <div className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-umber group-hover:gap-2.5 transition-all">Find matches <ArrowRight className="size-3.5" /></div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* spotlight */}
      {data.spotlight.length > 0 && (
        <section className="mt-12">
          <SectionTitle eyebrow="Give these a chance" title="Pieces waiting for the right client"
            action={<Link to="/studio/pieces" className="text-[13px] font-medium text-umber hover:underline">Private edit</Link>} />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {data.spotlight.map((p) => (
              <Link key={p.id} to={`/studio/pieces/${p.id}`} className="group">
                <Photo src={p.photos[0]} alt={p.title} className="rounded-[var(--radius-card)]" />
                <div className="mt-3"><VerdictBadge advice={p.advice} /></div>
                <div className="mt-1.5 font-display text-[17px] leading-snug group-hover:underline">{p.title}</div>
                <div className="text-[12.5px] text-taupe">{p.advice.weeksUnsold} weeks unsold · {inr(p.styling_fee)} fee</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
