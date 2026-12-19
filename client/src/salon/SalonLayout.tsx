import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { Bell, Home, Lock, PenLine, Shirt, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { cx } from '../lib/format';
import type { Discretion } from '../lib/types';
import { Spinner } from '../components/ui';

export interface SalonMe {
  client: { id: number; name: string; size: string; bust: number | null; waist: number | null; height: number | null; discretion: Discretion; phone: string };
  boutique: { name: string; area: string; city: string; owner_name: string; phone: string; cleaning_partner: string; welcome_note: string };
}
export interface SalonCtx { me: SalonMe; setMe: (m: SalonMe) => void; unread: number; setUnread: (n: number) => void }
export const useSalon = () => useOutletContext<SalonCtx>();

const NAV = [
  { to: '/salon', label: 'Home', icon: Home, end: true },
  { to: '/salon/request', label: 'Ask', icon: PenLine },
  { to: '/salon/wardrobe', label: 'Occasions', icon: Shirt },
  { to: '/salon/privacy', label: 'Privacy', icon: ShieldCheck },
];

export default function SalonLayout() {
  const loc = useLocation();
  const [me, setMe] = useState<SalonMe | null>(null);
  const [denied, setDenied] = useState(false);
  const [unread, setUnread] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);

  useEffect(() => { api<SalonMe>('/client/me').then(setMe).catch(() => setDenied(true)); }, []);
  useEffect(() => { if (me) api<{ unread: number }>('/client/home').then((h) => setUnread(h.unread)).catch(() => {}); }, [loc.pathname, me]);

  if (denied) return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-6 grid size-14 place-items-center rounded-full bg-parchment text-umber"><Lock className="size-6" /></div>
        <h1 className="display text-3xl">Your private room is locked</h1>
        <p className="mt-3 leading-relaxed text-taupe">Please open the private link your boutique sent you on WhatsApp. It’s the only way in — that’s what keeps it private.</p>
      </div>
    </div>
  );
  if (!me) return <Spinner className="min-h-screen" />;

  return (
    <div className="min-h-screen pb-28 md:pb-12">
      <header className={cx('sticky top-0 z-20 transition-all duration-300', scrolled ? 'border-b border-line/80 bg-ivory/85 backdrop-blur-md' : 'border-b border-transparent bg-ivory')}>
        <div className="mx-auto flex h-[72px] max-w-5xl items-center gap-4 px-5">
          <Link to="/salon" className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-espresso font-display text-[18px] text-sand">{me.boutique.name[0]}</span>
            <span className="min-w-0">
              <span className="block truncate font-display text-[20px] leading-none text-espresso">{me.boutique.name}</span>
              <span className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-umber"><Lock className="size-2.5" /> Private styling room</span>
            </span>
          </Link>
          <nav className="ml-auto hidden items-center gap-0.5 rounded-full border border-line bg-white/80 p-1 shadow-[var(--shadow-soft)] md:flex" aria-label="Private room">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end}
                className={({ isActive }) => cx('flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-medium transition-all duration-200',
                  isActive ? 'bg-espresso text-ivory shadow-sm' : 'text-ink/65 hover:bg-parchment hover:text-ink')}>
                {({ isActive }) => <><n.icon className={cx('size-4', isActive ? 'text-sand' : '')} strokeWidth={1.8} />{n.label}</>}
              </NavLink>
            ))}
          </nav>
          <NavLink to="/salon/updates" className={({ isActive }) => cx('relative ml-auto grid size-11 shrink-0 place-items-center rounded-full border transition md:ml-0',
            isActive ? 'border-espresso bg-espresso text-sand' : 'border-line bg-white/80 hover:border-line-strong hover:bg-white')} aria-label={`Updates${unread ? `, ${unread} new` : ''}`}>
            <Bell className="size-[18px]" strokeWidth={1.8} />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-[10px] font-bold text-white ring-2 ring-ivory">{unread}</span>}
          </NavLink>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-6 md:pt-10">
        <Outlet context={{ me, setMe, unread, setUnread } satisfies SalonCtx} />
      </main>
      <nav className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 md:hidden" aria-label="Private room">
        <div className="grid grid-cols-4 gap-1 rounded-[22px] border border-line bg-white/95 p-1.5 shadow-[0_12px_40px_-14px_rgb(32_26_21/0.35)] backdrop-blur">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => cx('flex flex-col items-center gap-0.5 rounded-2xl py-2 text-[10.5px] font-medium transition-all duration-200', isActive ? 'bg-espresso text-ivory' : 'text-taupe active:bg-linen')}>
              {({ isActive }) => <><n.icon className={cx('size-5', isActive && 'text-sand')} strokeWidth={1.8} /><span className="truncate">{n.label}</span></>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
