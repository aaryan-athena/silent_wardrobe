import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gem, LayoutGrid, List, Plus, Search } from 'lucide-react';
import { useApi } from '../lib/api';
import { cx, inr } from '../lib/format';
import type { Piece } from '../lib/types';
import { ButtonLink, Chip, Empty, PageHeader, Photo, Spinner, StatusDot, VerdictBadge } from '../components/ui';
import { RecoveryBullet } from '../components/charts';

const FILTERS: { key: string; label: string; test: (p: Piece) => boolean }[] = [
  { key: 'live', label: 'In private edit', test: (p) => !['sold', 'marked_down'].includes(p.status) },
  { key: 'available', label: 'Ready to offer', test: (p) => p.status === 'available' },
  { key: 'out', label: 'Reserved or out', test: (p) => ['reserved', 'with_client'].includes(p.status) },
  { key: 'cleaning', label: 'At cleaner', test: (p) => p.status === 'cleaning' },
  { key: 'decide', label: 'Needs a decision', test: (p) => p.advice.verdict === 'markdown' },
  { key: 'closed', label: 'Sold / marked down', test: (p) => ['sold', 'marked_down'].includes(p.status) },
];

export default function Pieces() {
  const { data, loading } = useApi<Piece[]>('/owner/pieces');
  const [filter, setFilter] = useState('live');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem('sc-pieces-view') as 'grid' | 'list') || 'grid');
  const setV = (v: 'grid' | 'list') => { setView(v); localStorage.setItem('sc-pieces-view', v); };

  const list = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter)!;
    const s = q.trim().toLowerCase();
    return (data || []).filter(f.test).filter((p) => !s || `${p.title} ${p.code} ${p.colour} ${p.category} ${p.size}`.toLowerCase().includes(s));
  }, [data, filter, q]);

  if (loading || !data) return <Spinner />;
  const maxVal = Math.max(1, ...list.map((p) => Math.max(p.advice.recovered, p.advice.markdownValue)));

  return (
    <div>
      <PageHeader eyebrow="Inventory" title="Your private edit"
        subtitle="Slow-moving pieces you’re offering quietly to trusted clients — before they reach the markdown rail. None of this is ever public."
        actions={<ButtonLink to="/studio/pieces/new"><Plus className="size-4" /> Add a piece</ButtonLink>} />

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="scroll-x -mx-4 flex gap-2 px-4 lg:mx-0 lg:flex-1 lg:flex-wrap lg:px-0">
          {FILTERS.map((f) => {
            const n = data.filter(f.test).length;
            return <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)} className="shrink-0">{f.label} <span className="opacity-60">{n}</span></Chip>;
          })}
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 lg:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-taupe" />
            <input className="input !rounded-full !py-2 pl-9" placeholder="Search pieces" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search pieces" />
          </div>
          <div className="flex rounded-full border border-line-strong bg-white p-0.5">
            <button onClick={() => setV('grid')} className={cx('grid size-9 place-items-center rounded-full', view === 'grid' && 'bg-espresso text-ivory')} aria-label="Grid view"><LayoutGrid className="size-4" /></button>
            <button onClick={() => setV('list')} className={cx('grid size-9 place-items-center rounded-full', view === 'list' && 'bg-espresso text-ivory')} aria-label="List view"><List className="size-4" /></button>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <Empty icon={<Gem className="size-5" />} title={data.length ? 'Nothing here' : 'Start your private edit'}
          action={!data.length && <ButtonLink to="/studio/pieces/new">Add your first piece</ButtonLink>}>
          {data.length ? 'No pieces match this view.' : 'Log a piece that has been sitting for a few weeks — before it is marked down.'}
        </Empty>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
          {list.map((p, i) => (
            <Link key={p.id} to={`/studio/pieces/${p.id}`} className="group animate-rise" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
              <div className="relative">
                <Photo src={p.photos[0]} alt={p.title} className="rounded-[var(--radius-card)] transition duration-500 group-hover:shadow-[var(--shadow-lift)]" />
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-espresso backdrop-blur">{p.code}</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2"><StatusDot status={p.status} /><span className="text-[12px] text-taupe">{p.size}</span></div>
              <div className="mt-1 font-display text-[17px] leading-snug group-hover:underline">{p.title}</div>
              <div className="mt-0.5 text-[13px] text-taupe">{inr(p.styling_fee)} fee · worn {p.stats.uses}×</div>
              <div className="mt-2.5"><VerdictBadge advice={p.advice} /></div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13.5px]">
            <thead className="border-b border-line bg-parchment/60 text-[12px] text-taupe">
              <tr>
                <th className="px-5 py-3 font-medium">Piece</th><th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 text-right font-medium">Fee</th><th className="px-3 py-3 text-right font-medium">Weeks unsold</th>
                <th className="px-3 py-3 font-medium">Recovered vs markdown</th><th className="px-5 py-3 font-medium">Advisor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-parchment/40">
                  <td className="px-5 py-3">
                    <Link to={`/studio/pieces/${p.id}`} className="flex items-center gap-3">
                      <Photo src={p.photos[0]} alt="" className="w-10 shrink-0 rounded-md" />
                      <span><span className="block font-medium hover:underline">{p.title}</span><span className="text-[12px] text-taupe">{p.code} · {p.category} · {p.size}</span></span>
                    </Link>
                  </td>
                  <td className="px-3 py-3"><StatusDot status={p.status} /></td>
                  <td className="px-3 py-3 text-right tabular-nums">{inr(p.styling_fee)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{p.advice.weeksUnsold}</td>
                  <td className="w-56 px-3 py-3">
                    <RecoveryBullet recovered={p.advice.recovered} markdown={p.advice.markdownValue} max={maxVal} />
                    <div className="mt-1.5 text-[11.5px] tabular-nums text-taupe">{inr(p.advice.recovered)} of {inr(p.advice.markdownValue)}</div>
                  </td>
                  <td className="px-5 py-3"><VerdictBadge advice={p.advice} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
