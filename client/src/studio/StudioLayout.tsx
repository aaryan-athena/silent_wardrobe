import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { Bell, CalendarDays, ChevronRight, Gem, HandHeart, Home, Inbox, LineChart, LogOut, Menu, Plus, Settings, Users, Waves, X, type LucideIcon } from 'lucide-react';
import { api } from '../lib/api';
import { cx, initials, relative } from '../lib/format';
import type { Boutique } from '../lib/types';
import { Logo, Spinner } from '../components/ui';

export interface StudioCtx { boutique: Boutique; setBoutique: (b: Boutique) => void; refreshCounts: () => void }
export const useStudio = () => useOutletContext<StudioCtx>();

type Item = { to: string; label: string; icon: LucideIcon; end?: boolean; badge?: 'requests' };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'Daily', items: [
    { to: '/studio', label: 'Today', icon: Home, end: true },
    { to: '/studio/requests', label: 'Requests', icon: Inbox, badge: 'requests' },
    { to: '/studio/schedule', label: 'Schedule', icon: CalendarDays },
  ] },
  { title: 'Collection', items: [
    { to: '/studio/pieces', label: 'Private edit', icon: Gem },
    { to: '/studio/clients', label: 'Clients', icon: Users },
    { to: '/studio/bookings', label: 'Bookings', icon: HandHeart },
    { to: '/studio/care', label: 'Care & cleaning', icon: Waves },
  ] },
  { title: 'Insight', items: [
    { to: '/studio/impact', label: 'Impact', icon: LineChart },
  ] },
];
const ALL: Item[] = [...GROUPS.flatMap((g) => g.items), { to: '/studio/settings', label: 'Settings', icon: Settings }];

function currentItem(path: string) {
  return [...ALL].sort((a, b) => b.to.length - a.to.length).find((i) => (i.end ? path === i.to : path === i.to || path.startsWith(i.to + '/'))) || ALL[0];
}

interface Activity { id: number; kind: string; text: string; link: string | null; read: number; created_at: string }

export default function StudioLayout() {
  const nav = useNavigate();
  const loc = useLocation();
  const [boutique, setBoutique] = useState<Boutique | null>(null);
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({ requests: 0 });
  const [activity, setActivity] = useState<Activity[]>([]);
  const [bell, setBell] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<Boutique>('/owner/me').then(setBoutique).catch(() => nav('/login', { replace: true }));
  }, [nav]);

  const refreshCounts = () => {
    api<{ status: string }[]>('/owner/requests').then((r) => setCounts({ requests: r.filter((x) => x.status === 'new' || x.status === 'curating').length })).catch(() => {});
    api<Activity[]>('/owner/activity').then(setActivity).catch(() => {});
  };
  useEffect(() => { if (boutique) refreshCounts(); setOpen(false); setBell(false); /* eslint-disable-next-line */ }, [loc.pathname, !!boutique]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBell(false); };
    const s = () => setScrolled(window.scrollY > 8);
    document.addEventListener('mousedown', h);
    window.addEventListener('scroll', s, { passive: true });
    return () => { document.removeEventListener('mousedown', h); window.removeEventListener('scroll', s); };
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open]);

  if (!boutique) return <Spinner className="min-h-screen" />;
  const unread = activity.filter((a) => !a.read).length;
  const here = currentItem(loc.pathname);
  const deeper = loc.pathname !== here.to;

  async function logout() {
    await api('/auth/logout', { body: {} });
    nav('/login');
  }
  function openBell() {
    setBell((b) => !b);
    if (unread) api('/owner/activity/read', { body: {} }).then(() => setActivity((a) => a.map((x) => ({ ...x, read: 1 }))));
  }

  const navItem = (n: Item) => (
    <NavLink key={n.to} to={n.to} end={n.end}
      className={({ isActive }) => cx('group relative flex items-center gap-3 rounded-xl py-2 pl-3 pr-2.5 text-[14.5px] transition-all duration-200',
        isActive ? 'bg-white/[0.09] font-medium text-ivory' : 'text-ivory/60 hover:bg-white/[0.05] hover:text-ivory')}>
      {({ isActive }) => (
        <>
          <span className={cx('absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-sand transition-all duration-300', isActive ? 'opacity-100' : 'h-0 opacity-0')} />
          <span className={cx('grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-200',
            isActive ? 'bg-sand text-espresso shadow-[0_2px_10px_-2px_rgb(243_224_197/0.45)]' : 'bg-white/[0.06] text-ivory/70 group-hover:bg-white/10 group-hover:text-ivory')}>
            <n.icon className="size-[17px]" strokeWidth={1.8} />
          </span>
          <span className="flex-1 truncate">{n.label}</span>
          {n.badge && counts[n.badge] > 0 && (
            <span className={cx('grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums', isActive ? 'bg-sand text-espresso' : 'bg-gold text-espresso')}>{counts[n.badge]}</span>
          )}
        </>
      )}
    </NavLink>
  );

  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-espresso text-ivory">
      <img src="/media/textile.jpg" alt="" className="pointer-events-none absolute inset-x-0 bottom-0 h-72 w-full object-cover opacity-[0.07]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-transparent to-espresso" />

      <div className="relative flex items-center justify-between px-6 pb-5 pt-6">
        <Link to="/studio" aria-label="Silent Closet — Today"><Logo light /></Link>
        <button className="rounded-full p-2 text-ivory/60 hover:bg-white/10 hover:text-ivory lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" /></button>
      </div>

      <div className="relative mx-4 mb-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sand to-sand-deep font-display text-[17px] text-espresso">{boutique.name[0]}</span>
        <span className="min-w-0">
          <span className="block truncate font-display text-[16.5px] leading-tight">{boutique.name}</span>
          <span className="block truncate text-[11.5px] text-ivory/50">{boutique.area ? `${boutique.area}, ` : ''}{boutique.city}</span>
        </span>
      </div>

      <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 pb-4 pt-1" aria-label="Studio">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <div className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-ivory/35">{g.title}</div>
            <div className="space-y-0.5">{g.items.map(navItem)}</div>
          </div>
        ))}
      </nav>

      <div className="relative m-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
        <div className="flex items-center gap-3 px-2 py-1.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ivory text-[12px] font-semibold text-espresso">{initials(boutique.owner_name)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-medium">{boutique.owner_name}</span>
            <span className="block truncate text-[11.5px] text-ivory/45">{boutique.email}</span>
          </span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-1">
          <NavLink to="/studio/settings" className={({ isActive }) => cx('flex items-center justify-center gap-2 rounded-xl py-2 text-[12.5px] font-medium transition', isActive ? 'bg-sand text-espresso' : 'text-ivory/65 hover:bg-white/10 hover:text-ivory')}>
            <Settings className="size-4" strokeWidth={1.8} /> Settings
          </NavLink>
          <button onClick={logout} className="flex items-center justify-center gap-2 rounded-xl py-2 text-[12.5px] font-medium text-ivory/65 transition hover:bg-white/10 hover:text-ivory">
            <LogOut className="size-4" strokeWidth={1.8} /> Sign out
          </button>
        </div>
      </div>
    </div>
  );

  const mobileTabs: Item[] = [ALL[0], ALL[1], ALL[3], ALL[4]];

  return (
    <div className="min-h-screen lg:pl-[272px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-[2px] lg:hidden animate-fade" onClick={() => setOpen(false)}>
          <aside className="h-full w-[288px] shadow-2xl animate-[slide-in_0.28s_cubic-bezier(.2,.7,.2,1)_both]" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}

      <header className={cx('sticky top-0 z-20 transition-all duration-300', scrolled ? 'border-b border-line/80 bg-ivory/85 shadow-[0_1px_0_rgb(255_255_255/0.6)_inset] backdrop-blur-md' : 'border-b border-transparent bg-ivory')}>
        <div className="mx-auto flex h-[68px] max-w-[1240px] items-center gap-3 px-4 md:px-8">
          <button className="-ml-1 grid size-10 place-items-center rounded-full hover:bg-linen lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-taupe">{boutique.name}</div>
            <div className="flex min-w-0 items-center gap-1.5 font-display text-[20px] leading-tight text-espresso">
              {deeper ? <Link to={here.to} className="truncate transition hover:text-umber">{here.label}</Link> : <span className="truncate">{here.label}</span>}
              {deeper && <><ChevronRight className="size-4 shrink-0 text-taupe" /><span className="truncate text-taupe">Details</span></>}
            </div>
          </div>
          <Link to="/studio/pieces/new" className="hidden h-10 items-center gap-1.5 rounded-full bg-espresso pl-3.5 pr-4 text-[13px] font-medium text-ivory shadow-sm transition hover:bg-black sm:inline-flex">
            <span className="grid size-5 place-items-center rounded-full bg-sand text-espresso"><Plus className="size-3.5" strokeWidth={2.5} /></span> Add piece
          </Link>
          <div className="relative" ref={bellRef}>
            <button onClick={openBell} className={cx('relative grid size-10 place-items-center rounded-full border transition', bell ? 'border-umber bg-white' : 'border-line bg-white/70 hover:border-line-strong hover:bg-white')} aria-label={`Activity${unread ? `, ${unread} new` : ''}`} aria-expanded={bell}>
              <Bell className="size-[18px]" strokeWidth={1.8} />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-[10px] font-bold text-white ring-2 ring-ivory">{unread}</span>}
            </button>
            {bell && (
              <div className="absolute right-0 top-12 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-lift)] animate-rise">
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><span className="font-display text-lg">Activity</span><span className="text-[12px] text-taupe">{activity.length} recent</span></div>
                <div className="max-h-[420px] overflow-y-auto">
                  {activity.length === 0 && <p className="px-5 py-8 text-center text-sm text-taupe">Nothing yet.</p>}
                  {activity.slice(0, 20).map((a) => (
                    <button key={a.id} onClick={() => a.link && nav(a.link)} className="flex w-full gap-3 border-b border-line/60 px-5 py-3.5 text-left last:border-0 hover:bg-parchment">
                      <span className={cx('mt-1.5 size-1.5 shrink-0 rounded-full', a.read ? 'bg-line-strong' : 'bg-gold')} />
                      <span><span className="block text-[13.5px] leading-snug">{a.text}</span><span className="text-[11.5px] text-taupe">{relative(a.created_at)}</span></span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <Link to="/studio/settings" className="hidden size-10 place-items-center rounded-full bg-espresso text-[12px] font-semibold text-sand ring-2 ring-sand/40 ring-offset-2 ring-offset-ivory sm:grid" title={boutique.owner_name}>
            {initials(boutique.owner_name)}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 pb-32 pt-6 md:px-8 lg:pb-16">
        <Outlet context={{ boutique, setBoutique, refreshCounts } satisfies StudioCtx} />
      </main>

      {/* mobile: floating tab bar */}
      <nav className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 lg:hidden" aria-label="Studio">
        <div className="grid grid-cols-5 rounded-[22px] border border-white/10 bg-espresso/95 p-1.5 shadow-[0_12px_40px_-12px_rgb(32_26_21/0.6)] backdrop-blur">
          {mobileTabs.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => cx('relative flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[10.5px] font-medium transition-all duration-200', isActive ? 'bg-sand text-espresso' : 'text-ivory/60 active:bg-white/10')}>
              <n.icon className="size-5" strokeWidth={1.8} />
              <span className="truncate">{n.label === 'Private edit' ? 'Pieces' : n.label}</span>
              {n.badge && counts.requests > 0 && <span className="absolute right-[22%] top-1.5 size-2 rounded-full bg-bad ring-2 ring-espresso" />}
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[10.5px] font-medium text-ivory/60 active:bg-white/10" aria-label="More sections">
            <Menu className="size-5" strokeWidth={1.8} />More
          </button>
        </div>
      </nav>
    </div>
  );
}
