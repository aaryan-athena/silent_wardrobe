import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useApi } from '../lib/api';
import { inr } from '../lib/format';
import type { Tone } from '../lib/types';
import { Badge, Card, PageHeader, Photo, SectionTitle, Spinner, Stat } from '../components/ui';
import { Funnel, MonthBars, RecoveryBullet } from '../components/charts';

interface Impact {
  gross: number; cleaning: number; netRecovered: number; markdownBaseline: number; worn: number; enrolled: number; uses: number;
  funnel: { invited: number; activated: number; requested: number; booked: number };
  offers: { sent: number; accepted: number; declined: number; waiting: number };
  declineReasons: { reason: string; n: number }[];
  medianHoursToSelection: number | null;
  months: { label: string; fees: number; uses: number }[];
  stillOwnedRetail: number;
  closed: { id: number; title: string; status: string; sold_price: number; recovered: number; markdownValue: number }[];
  pieces: { id: number; code: string; title: string; photo?: string; uses: number; recovered: number; markdownValue: number; label: string; tone: Tone; status: string }[];
  settings: { markdown_pct: number; cleaning_cost: number };
}

export default function ImpactPage() {
  const { data, loading } = useApi<Impact>('/owner/impact');
  if (loading || !data) return <Spinner />;
  const worn = data.pieces.filter((p) => p.uses > 0);
  const max = Math.max(1, ...worn.map((p) => Math.max(p.recovered, p.markdownValue)));
  const beyond = worn.filter((p) => p.recovered >= p.markdownValue).length;
  const acceptance = data.offers.accepted + data.offers.declined ? Math.round((data.offers.accepted / (data.offers.accepted + data.offers.declined)) * 100) : 0;
  const hours = data.medianHoursToSelection;

  return (
    <div>
      <PageHeader eyebrow="Impact" title="Is the quiet approach working?"
        subtitle="The numbers your pilot write-up needs: value recovered against markdown, and whether clients who avoid public rental actually use a private one."
        actions={<a href="/api/owner/export.csv" className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong bg-white px-5 text-sm font-medium hover:border-umber"><Download className="size-4" /> Export CSV</a>} />

      <Card className="grid overflow-hidden md:grid-cols-[1.2fr_1fr]">
        <div className="bg-espresso p-8 text-ivory">
          <div className="text-[12px] font-medium uppercase tracking-[0.14em] text-sand/80">Recovered privately, net of cleaning</div>
          <div className="mt-3 font-display text-[56px] leading-none">{inr(data.netRecovered)}</div>
          <p className="mt-4 max-w-md text-[14px] leading-relaxed text-ivory/70">
            From {data.uses} occasions across {data.worn} pieces. A one-time {data.settings.markdown_pct}% markdown of those same pieces would have brought {inr(data.markdownBaseline)} —
            and you’d no longer own them. You still hold {inr(data.stillOwnedRetail)} of stock at retail value.
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-y divide-line">
          {[
            ['Pieces past markdown value', `${beyond} of ${worn.length}`],
            ['Styling fees collected', inr(data.gross)],
            ['Spent on cleaning', inr(data.cleaning)],
            ['Pieces in the programme', String(data.enrolled)],
          ].map(([k, v]) => <div key={k} className="p-6"><div className="text-[12px] text-taupe">{k}</div><div className="display mt-1.5 text-[26px]">{v}</div></div>)}
        </div>
      </Card>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <SectionTitle eyebrow="Last six months" title="Styling fees by month" className="!mb-2" />
          <MonthBars data={data.months} />
        </Card>
        <Card className="p-6">
          <SectionTitle eyebrow="Customer uptake" title="From invitation to occasion" />
          <Funnel steps={[
            { label: 'Clients invited', value: data.funnel.invited },
            { label: 'Opened their private room', value: data.funnel.activated },
            { label: 'Made a request', value: data.funnel.requested },
            { label: 'Reserved a piece', value: data.funnel.booked },
          ]} />
          <p className="mt-5 text-[12.5px] leading-relaxed text-taupe">Of the people we surveyed, only 5% said they’d simply rent. This funnel shows how many of your clients do when it’s private.</p>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Selections sent" value={data.offers.sent} />
        <Stat label="Acceptance rate" value={`${acceptance}%`} note={`${data.offers.accepted} reserved · ${data.offers.declined} passed`} />
        <Stat label="Waiting on clients" value={data.offers.waiting} />
        <Stat label="Median time to curate" value={hours == null ? '—' : hours < 24 ? `${Math.round(hours)} h` : `${(hours / 24).toFixed(1)} d`} note="From request to first selection" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-6">
          <SectionTitle eyebrow="Per piece" title="Recovered vs. markdown value"
            action={<span className="hidden items-center gap-2 text-[12px] text-taupe sm:inline-flex"><span className="h-3 w-[2px] bg-espresso" /> markdown value</span>} />
          {worn.length === 0 ? <p className="text-sm text-taupe">No pieces have been worn yet.</p> : (
            <ul className="space-y-4">
              {worn.map((p) => (
                <li key={p.id}>
                  <Link to={`/studio/pieces/${p.id}`} className="grid grid-cols-[40px_1fr] items-center gap-3 hover:opacity-80">
                    <Photo src={p.photo} alt="" className="rounded-md" />
                    <div className="min-w-0">
                      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13.5px]">
                        <span className="truncate font-medium">{p.title} <span className="font-normal text-taupe">· {p.uses}×</span></span>
                        <span className="shrink-0 tabular-nums text-taupe"><span className="font-semibold text-ink">{inr(p.recovered)}</span> / {inr(p.markdownValue)}</span>
                      </div>
                      <RecoveryBullet recovered={p.recovered} markdown={p.markdownValue} max={max} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <SectionTitle eyebrow="Listen to this" title="Why clients passed" />
            {data.declineReasons.length === 0 ? <p className="text-sm text-taupe">No pieces declined yet.</p> : (
              <ul className="space-y-3">
                {data.declineReasons.map((r) => (
                  <li key={r.reason} className="flex items-center justify-between gap-3 text-[13.5px]">
                    <span className="italic">“{r.reason}”</span><span className="font-semibold tabular-nums">{r.n}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {data.closed.length > 0 && (
            <Card className="p-6">
              <SectionTitle eyebrow="Left the programme" title="Sold or marked down" />
              <ul className="space-y-4 text-[13.5px]">
                {data.closed.map((c) => (
                  <li key={c.id}>
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">{c.title}</span><Badge>{c.status === 'sold' ? 'Sold' : 'Marked down'}</Badge></div>
                    <div className="mt-1 text-taupe">{inr(c.recovered)} privately + {inr(c.sold_price)} sale = <strong className="text-ink">{inr(c.recovered + c.sold_price)}</strong> vs {inr(c.markdownValue)} markdown alone</div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
