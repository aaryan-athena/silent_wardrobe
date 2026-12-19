import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, HandHeart, Inbox, PackageCheck, PartyPopper, Scissors, MessageCircle } from 'lucide-react';
import { useApi } from '../lib/api';
import { addDays, cx, dateLong, inDays, time12, todayISO, whatsapp } from '../lib/format';
import { Badge, Card, Empty, PageHeader, Spinner } from '../components/ui';

interface Item { date: string; time?: string; kind: 'fitting' | 'handover' | 'event' | 'return' | 'request'; title: string; detail: string; phone?: string; overdue?: boolean; request_id?: number }
const icon = { fitting: Scissors, handover: HandHeart, event: PartyPopper, return: PackageCheck, request: Inbox };
const tint = { fitting: 'bg-sand text-espresso', handover: 'bg-espresso text-sand', event: 'bg-linen text-umber', return: 'bg-good-soft text-good', request: 'bg-warn-soft text-warn' };

export default function Schedule() {
  const { data, loading } = useApi<Item[]>('/owner/schedule');
  const today = todayISO();
  const [focus, setFocus] = useState<string | null>(null);
  const days = useMemo(() => Array.from({ length: 21 }, (_, i) => addDays(today, i)), [today]);

  if (loading || !data) return <Spinner />;
  const overdue = data.filter((i) => i.date < today && i.overdue);
  const upcoming = data.filter((i) => i.date >= today && (!focus || i.date === focus));
  const byDate = upcoming.reduce<Record<string, Item[]>>((acc, i) => ((acc[i.date] ||= []).push(i), acc), {});
  const count = (d: string) => data.filter((i) => i.date === d && i.kind !== 'event').length;

  return (
    <div>
      <PageHeader eyebrow="Schedule" title="The next few weeks" subtitle="Fittings, handovers, occasions and hand-backs in one place." />

      <div className="scroll-x -mx-4 mb-8 flex gap-2 px-4 pb-1">
        {days.map((d) => {
          const dt = new Date(d + 'T00:00');
          const n = count(d);
          return (
            <button key={d} onClick={() => setFocus(focus === d ? null : d)}
              className={cx('flex w-14 shrink-0 flex-col items-center rounded-2xl border py-2.5 transition', focus === d ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-white hover:border-umber', d === today && focus !== d && 'border-umber')}>
              <span className={cx('text-[10.5px] font-semibold uppercase', focus === d ? 'text-sand' : 'text-taupe')}>{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="display text-[20px] leading-tight text-inherit">{dt.getDate()}</span>
              <span className="mt-1 flex h-1.5 gap-0.5">{Array.from({ length: Math.min(n, 3) }).map((_, i) => <span key={i} className={cx('size-1.5 rounded-full', focus === d ? 'bg-sand' : 'bg-umber')} />)}</span>
            </button>
          );
        })}
      </div>

      {overdue.length > 0 && !focus && (
        <section className="mb-8">
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-bad">Overdue</h2>
          <Card className="divide-y divide-line border-bad/30">{overdue.map((i, k) => <Row key={k} i={i} />)}</Card>
        </section>
      )}

      {Object.keys(byDate).length === 0 ? (
        <Empty icon={<CalendarDays className="size-5" />} title={focus ? 'Nothing on this day' : 'Nothing scheduled'}>{focus ? 'Pick another day, or tap again to see everything.' : 'Reservations will fill this in.'}</Empty>
      ) : (
        <div className="space-y-8">
          {Object.entries(byDate).map(([d, items]) => (
            <section key={d}>
              <h2 className="mb-3 flex items-baseline gap-3"><span className="display text-[22px]">{dateLong(d)}</span><span className="text-[13px] text-taupe">{inDays(d)}</span></h2>
              <Card className="divide-y divide-line">{items.map((i, k) => <Row key={k} i={i} />)}</Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ i }: { i: Item }) {
  const Icon = icon[i.kind];
  const body = (
    <>
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', tint[i.kind])}><Icon className="size-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-medium">{i.title}</span>
        <span className="block truncate text-[12.5px] text-taupe">{i.time ? `${time12(i.time)} · ` : ''}{i.detail}</span>
      </span>
      {i.overdue && <Badge tone="bad">Overdue {inDays(i.date)}</Badge>}
    </>
  );
  return (
    <div className="flex items-center gap-4 px-5 py-3.5">
      {i.request_id ? <Link to={`/studio/requests/${i.request_id}`} className="flex min-w-0 flex-1 items-center gap-4 hover:opacity-80">{body}</Link> : <div className="flex min-w-0 flex-1 items-center gap-4">{body}</div>}
      {i.phone && (i.kind === 'fitting' || i.kind === 'return' || i.kind === 'handover') && (
        <a href={whatsapp('', i.phone)} target="_blank" rel="noreferrer" className="grid size-9 shrink-0 place-items-center rounded-full text-[#1f7a4d] hover:bg-good-soft" aria-label="Message on WhatsApp"><MessageCircle className="size-4" /></a>
      )}
    </div>
  );
}
