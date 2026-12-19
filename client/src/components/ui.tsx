import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, CheckCircle2, CircleSlash, Loader2, Sparkles, TrendingDown, X, Clock3, Snowflake } from 'lucide-react';
import { cx } from '../lib/format';
import type { Advice, PieceStatus, Tone } from '../lib/types';

// ------------------------------------------------------------------ Button
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'sand';
const variants: Record<Variant, string> = {
  primary: 'bg-espresso text-ivory hover:bg-black shadow-sm',
  secondary: 'bg-white text-espresso border border-line-strong hover:border-umber hover:bg-parchment',
  ghost: 'text-umber hover:bg-linen',
  danger: 'bg-white text-bad border border-bad/30 hover:bg-bad-soft',
  sand: 'bg-sand text-espresso hover:bg-sand-deep',
};
export function Button({ variant = 'primary', size = 'md', loading, className, children, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap',
        size === 'sm' && 'h-8 px-3.5 text-[13px]', size === 'md' && 'h-10 px-5 text-sm', size === 'lg' && 'h-12 px-7 text-[15px]',
        variants[variant], className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
export function ButtonLink({ to, variant = 'primary', size = 'md', className, children, external }:
  { to: string; variant?: Variant; size?: 'sm' | 'md' | 'lg'; className?: string; children: ReactNode; external?: boolean }) {
  const cls = cx('inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 whitespace-nowrap',
    size === 'sm' && 'h-8 px-3.5 text-[13px]', size === 'md' && 'h-10 px-5 text-sm', size === 'lg' && 'h-12 px-7 text-[15px]', variants[variant], className);
  return external ? <a href={to} target="_blank" rel="noreferrer" className={cls}>{children}</a> : <Link to={to} className={cls}>{children}</Link>;
}

// ------------------------------------------------------------------ Layout bits
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx('card', className)}>{children}</div>;
}
export function SectionTitle({ eyebrow, title, action, className }: { eyebrow?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('mb-4 flex items-end justify-between gap-4', className)}>
      <div>
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h2 className="display text-[22px] leading-tight">{title}</h2>
      </div>
      {action}
    </div>
  );
}
export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between animate-rise">
      <div className="max-w-2xl">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="display text-[32px] leading-[1.15] md:text-[38px]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-taupe">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ Forms
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-taupe">{hint}</span>}
    </label>
  );
}
export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx('inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition',
        active ? 'border-espresso bg-espresso text-ivory' : 'border-line-strong bg-white text-ink/80 hover:border-umber', className)}>
      {active && <Check className="size-3.5" />}
      {children}
    </button>
  );
}
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-start gap-4 py-3 text-left">
      <span className="flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-taupe">{hint}</span>}
      </span>
      <span className={cx('relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-espresso' : 'bg-line-strong')}>
        <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

// ------------------------------------------------------------------ Feedback
export function Spinner({ className }: { className?: string }) {
  return <div className={cx('flex items-center justify-center py-24 text-taupe', className)}><Loader2 className="size-6 animate-spin" /></div>;
}
export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <div role="alert" className="flex items-start gap-2 rounded-lg bg-bad-soft px-3.5 py-2.5 text-[13px] text-bad"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{children}</div>;
}
export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-white/50 px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-12 place-items-center rounded-full bg-parchment text-umber">{icon}</div>}
      <h3 className="display text-xl">{title}</h3>
      {children && <p className="mt-2 max-w-sm text-sm leading-relaxed text-taupe">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const toneCls: Record<Tone, string> = {
  good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad', neutral: 'bg-linen text-umber',
};
export function Badge({ tone = 'neutral', children, className, icon }: { tone?: Tone; children: ReactNode; className?: string; icon?: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tracking-wide', toneCls[tone], className)}>{icon}{children}</span>;
}

const verdictIcon: Record<Advice['verdict'], ReactNode> = {
  beyond: <CheckCircle2 className="size-3.5" />, strong: <Sparkles className="size-3.5" />, watch: <Clock3 className="size-3.5" />,
  cooling: <Snowflake className="size-3.5" />, markdown: <TrendingDown className="size-3.5" />, closed: <CircleSlash className="size-3.5" />,
};
export function VerdictBadge({ advice, className }: { advice: Advice; className?: string }) {
  return <Badge tone={advice.tone} icon={verdictIcon[advice.verdict]} className={className}>{advice.label}</Badge>;
}

export const pieceStatusMeta: Record<PieceStatus, { label: string; tone: Tone }> = {
  available: { label: 'Available', tone: 'good' },
  reserved: { label: 'Reserved', tone: 'neutral' },
  with_client: { label: 'With client', tone: 'neutral' },
  cleaning: { label: 'At cleaner', tone: 'warn' },
  paused: { label: 'Paused', tone: 'neutral' },
  sold: { label: 'Sold', tone: 'neutral' },
  marked_down: { label: 'Marked down', tone: 'neutral' },
};
export function StatusDot({ status }: { status: PieceStatus }) {
  const m = pieceStatusMeta[status];
  const dot = { good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad', neutral: 'bg-umber' }[m.tone];
  return <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink/70"><span className={cx('size-1.5 rounded-full', dot)} />{m.label}</span>;
}

// ------------------------------------------------------------------ Photo
export function Photo({ src, alt, className, ratio = 'aspect-[4/5]' }: { src?: string; alt: string; className?: string; ratio?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={cx('relative overflow-hidden bg-linen', ratio, className)}>
      {src ? (
        <img src={src} alt={alt} loading="lazy" onLoad={() => setLoaded(true)}
          className={cx('absolute inset-0 size-full object-cover transition-opacity duration-500', loaded ? 'opacity-100' : 'opacity-0')} />
      ) : (
        <div className="absolute inset-0 grid place-items-center grain"><span className="display text-3xl text-sand-deep">SC</span></div>
      )}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
  return <span className={cx('grid size-9 shrink-0 place-items-center rounded-full bg-sand text-[12px] font-semibold text-espresso', className)}>{initials}</span>;
}

// ------------------------------------------------------------------ Stat
export function Stat({ label, value, note, className }: { label: string; value: ReactNode; note?: ReactNode; className?: string }) {
  return (
    <div className={cx('card p-5', className)}>
      <div className="text-[12px] font-medium text-taupe">{label}</div>
      <div className="display mt-2 text-[30px] leading-none">{value}</div>
      {note && <div className="mt-2 text-[12.5px] leading-snug text-taupe">{note}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ Modal
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-espresso/40 backdrop-blur-[2px] animate-fade sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-ivory p-6 shadow-[var(--shadow-lift)] animate-rise sm:rounded-3xl sm:p-8', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="display text-2xl">{title}</h2>
          <button onClick={onClose} className="-m-2 rounded-full p-2 text-taupe hover:bg-linen" aria-label="Close"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Toast
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string }[]>([]);
  const push = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-8" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="flex items-center gap-2 rounded-full bg-espresso px-5 py-3 text-sm text-ivory shadow-[var(--shadow-lift)] animate-rise">
            <Check className="size-4 text-sand" />{t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 64 64" className="size-7" aria-hidden>
        <rect width="64" height="64" rx="14" fill={light ? '#f3e0c5' : '#201a15'} />
        <path d="M20 44V26a12 12 0 0 1 24 0v18" fill="none" stroke={light ? '#201a15' : '#f3e0c5'} strokeWidth="3" />
        <path d="M32 18v26" stroke={light ? '#201a15' : '#f3e0c5'} strokeWidth="2" />
      </svg>
      <span className={cx('font-display text-[19px] tracking-tight', light ? 'text-ivory' : 'text-espresso')}>Silent Closet</span>
    </span>
  );
}
