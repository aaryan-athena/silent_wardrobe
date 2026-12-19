import { useEffect, useState } from 'react';
import { cx } from '../lib/format';
import { Link } from 'react-router-dom';
import { ArrowRight, EyeOff, Lock, ShieldCheck, Sparkles, MessageCircle, Shirt, HandHeart, TrendingDown, Store, KeyRound, Menu, X } from 'lucide-react';
import { ButtonLink, Logo } from '../components/ui';

const SECTIONS: [string, string][] = [['gap', 'The gap'], ['principles', 'Principles'], ['how', 'How it works'], ['research', 'Research']];

const stats = [
  { n: '86%', t: 'named hygiene as what would put them off — so cleaning is shown at the point of request, not buried in a policy.' },
  { n: '72%', t: 'would not, or might not, tell friends and family they had rented an outfit.' },
  { n: '75%', t: 'have bought an expensive outfit they wore only once or twice.' },
  { n: '#1', t: 'trust signal: “a recommendation from a boutique I already know” — ahead of reviews, deposits and photos.' },
];

const principles = [
  { icon: <EyeOff className="size-5" />, title: 'Nothing is public', body: 'No catalogue to browse, no profiles, no social sharing. A client only ever sees the handful of pieces her boutique chose for her.' },
  { icon: <KeyRound className="size-5" />, title: 'No “rental” label', body: 'Clients are invited into a private styling room. The language is about occasions and styling access — the word that carries the stigma never appears.' },
  { icon: <ShieldCheck className="size-5" />, title: 'Hygiene up front', body: 'Every selection shows when it was professionally cleaned and sealed, and by whom. Pieces cannot be handed over until the cleaning log says so.' },
  { icon: <TrendingDown className="size-5" />, title: 'Before markdown, not instead', body: 'A simple advisor compares what a piece has earned privately with what a clearance sale would bring — and says plainly when markdown is the better call.' },
];

const steps = [
  { icon: <Store className="size-5" />, who: 'Boutique', title: 'Log slow-moving pieces', body: 'Photo, size, measurements, original price and how long it has sat. The studio suggests a styling fee (10–20% of retail, the range clients told us felt fair).' },
  { icon: <MessageCircle className="size-5" />, who: 'Client', title: 'Ask privately', body: 'From her private link: the occasion, date, budget, size and the look she wants. No browsing. No account to make public.' },
  { icon: <Sparkles className="size-5" />, who: 'Boutique', title: 'Hand-pick a few pieces', body: 'Matches are ranked by fit, budget, colour and availability — with the reasons shown. You choose, add a personal note and send.' },
  { icon: <HandHeart className="size-5" />, who: 'Both', title: 'Fit, wear, hand back', body: 'She reserves with a fitting slot. Handover, hand-back, deposit and the cleaning cycle are tracked so nothing slips.' },
];

export default function Landing() {
  const [demo, setDemo] = useState<{ email?: string; password?: string; clientToken?: string; clientPin?: string }>({});
  const [solid, setSolid] = useState(false);
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState('');
  useEffect(() => { fetch('/api/demo').then((r) => r.json()).then(setDemo).catch(() => {}); }, []);
  useEffect(() => {
    const onScroll = () => {
      setSolid(window.scrollY > window.innerHeight * 0.75);
      let cur = '';
      for (const [id] of SECTIONS) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < 140) cur = id; }
      setActive(cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="bg-ivory">
      {/* nav */}
      <header className={cx('fixed inset-x-0 top-0 z-40 transition-all duration-300', solid ? 'border-b border-line/80 bg-ivory/90 shadow-[0_8px_30px_-20px_rgb(32_26_21/0.35)] backdrop-blur-md' : 'border-b border-transparent')}>
        <div className={cx('mx-auto flex max-w-7xl items-center gap-4 px-5 transition-all duration-300 md:px-10', solid ? 'h-16' : 'h-20')}>
          <Link to="/" aria-label="Silent Closet home"><Logo light={!solid} /></Link>
          <nav className={cx('mx-auto hidden items-center gap-1 rounded-full border p-1 transition-all duration-300 md:flex',
            solid ? 'border-line bg-white/70' : 'border-white/15 bg-white/[0.06] backdrop-blur-md')} aria-label="Sections">
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`}
                className={cx('rounded-full px-4 py-2 text-[14px] font-medium transition-all duration-200',
                  active === id ? (solid ? 'bg-espresso text-ivory' : 'bg-ivory text-espresso')
                    : solid ? 'text-ink/65 hover:bg-parchment hover:text-ink' : 'text-ivory/75 hover:bg-white/10 hover:text-ivory')}>
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {demo.clientToken && (
              <Link to={`/p/${demo.clientToken}`} className={cx('hidden h-10 items-center rounded-full px-4 text-[14px] font-medium transition lg:inline-flex', solid ? 'text-ink/70 hover:bg-parchment hover:text-ink' : 'text-ivory/80 hover:bg-white/10 hover:text-ivory')}>Client preview</Link>
            )}
            <Link to="/login" className={cx('inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[14px] font-medium transition', solid ? 'bg-espresso text-ivory hover:bg-black' : 'bg-sand text-espresso hover:bg-ivory')}>
              Sign in <ArrowRight className="size-3.5" />
            </Link>
            <button onClick={() => setMenu(true)} className={cx('grid size-10 place-items-center rounded-full md:hidden', solid ? 'hover:bg-linen' : 'text-ivory hover:bg-white/10')} aria-label="Open menu"><Menu className="size-5" /></button>
          </div>
        </div>
      </header>
      {menu && (
        <div className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-[2px] md:hidden animate-fade" onClick={() => setMenu(false)}>
          <div className="absolute inset-x-3 top-3 rounded-3xl bg-ivory p-5 shadow-[var(--shadow-lift)] animate-rise" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><Logo /><button onClick={() => setMenu(false)} className="grid size-10 place-items-center rounded-full hover:bg-linen" aria-label="Close menu"><X className="size-5" /></button></div>
            <nav className="space-y-1">
              {SECTIONS.map(([id, label]) => (
                <a key={id} href={`#${id}`} onClick={() => setMenu(false)} className="flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-[22px] text-espresso hover:bg-parchment">{label}<ArrowRight className="size-4 text-taupe" /></a>
              ))}
            </nav>
            <div className="mt-4 grid gap-2 border-t border-line pt-4">
              <ButtonLink to="/login" size="lg">Boutique sign in</ButtonLink>
              {demo.clientToken && <ButtonLink to={`/p/${demo.clientToken}`} variant="secondary" size="lg">Preview a client’s room</ButtonLink>}
            </div>
          </div>
        </div>
      )}

      {/* hero */}
      <section className="relative min-h-[100svh] overflow-hidden bg-espresso">
        <img src="/media/boutique.jpg" alt="" className="absolute inset-0 size-full object-cover object-[60%_40%] opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-r from-espresso via-espresso/75 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso/80 via-transparent to-espresso/40" />
        <div className="relative mx-auto flex min-h-[100svh] max-w-7xl flex-col justify-end px-5 pb-16 pt-32 md:px-10 md:pb-24">
          <div className="max-w-2xl animate-rise">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-sand/30 bg-white/5 px-3.5 py-1.5 text-[12px] font-medium text-sand backdrop-blur">
              <Lock className="size-3.5" /> Private by design · Built for Pune’s independent boutiques
            </div>
            <h1 className="font-display text-[44px] font-normal leading-[1.05] tracking-tight text-ivory md:text-[72px]">
              The quiet step <em className="text-sand">before</em> markdown.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ivory/75">
              Silent Closet helps small ethnic-wear boutiques offer slow-moving occasion-wear to the clients they already know — privately,
              hygienically, and without the word that keeps people away.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink to="/login" variant="sand" size="lg">Open the boutique studio <ArrowRight className="size-4" /></ButtonLink>
              {demo.clientToken && <ButtonLink to={`/p/${demo.clientToken}`} size="lg" className="border border-ivory/30 bg-transparent text-ivory hover:bg-white/10">Preview a client’s private room</ButtonLink>}
            </div>
            {demo.email && (
              <p className="mt-6 text-[12.5px] text-ivory/55">
                Demo studio: <span className="text-ivory/80">{demo.email}</span> / <span className="text-ivory/80">{demo.password}</span>
                <span className="mx-2">·</span>Client PIN <span className="text-ivory/80">{demo.clientPin}</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* the gap */}
      <section id="gap" className="mx-auto max-w-7xl scroll-mt-16 px-5 py-24 md:px-10 md:py-32">
        <div className="grid gap-16 md:grid-cols-[1.1fr_1fr] md:items-center">
          <div>
            <div className="eyebrow mb-4">The gap</div>
            <h2 className="display text-[34px] leading-[1.15] md:text-[46px]">Every rental platform is built to be seen. Many clients don’t want to be.</h2>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-taupe">
              Public catalogues, tagged photos and brand-forward marketing work for people comfortable being seen choosing rental. Industry founders
              name stigma as the main roadblock; real renters ask not to be tagged and don’t want in-laws to know. Meanwhile boutiques write off
              unsold lehengas and heavy sarees at 50–60% off, months after they stopped moving.
            </p>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-line bg-parchment px-6 py-4 text-[13px] font-medium text-umber">A documented markdown case</div>
            <div className="grid grid-cols-3 divide-x divide-line text-center">
              {[['Sourced at', '₹380'], ['Retailed at', '₹850'], ['Cleared at', '₹200–250']].map(([a, b]) => (
                <div key={a} className="px-3 py-7"><div className="text-[12px] text-taupe">{a}</div><div className="display mt-2 text-[28px]">{b}</div></div>
              ))}
            </div>
            <div className="border-t border-line px-6 py-5 text-[14px] leading-relaxed text-ink/80">
              A <strong className="font-semibold text-bad">65–70% loss</strong>, taken once, after months on the rail. The same piece offered privately
              four or five times at a modest fee can recover more — and the boutique <strong className="font-semibold">still owns it afterwards</strong>.
            </div>
          </div>
        </div>
      </section>

      {/* principles */}
      <section id="principles" className="scroll-mt-16 bg-parchment py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-5 md:px-10">
          <div className="grid gap-12 md:grid-cols-[1fr_1.4fr]">
            <div className="md:sticky md:top-10 md:self-start">
              <div className="eyebrow mb-4">Design principles</div>
              <h2 className="display text-[34px] leading-[1.15] md:text-[42px]">Discretion isn’t a feature here. It’s the whole product.</h2>
              <div className="mt-8 hidden overflow-hidden rounded-[var(--radius-card)] md:block">
                <img src="/media/atelier.jpg" alt="A boutique owner at work" className="aspect-[4/3] w-full object-cover" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {principles.map((p, i) => (
                <div key={p.title} className="card p-7 animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="mb-5 grid size-11 place-items-center rounded-full bg-sand text-espresso">{p.icon}</div>
                  <h3 className="display text-[22px]">{p.title}</h3>
                  <p className="mt-3 text-[14.5px] leading-relaxed text-taupe">{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* how */}
      <section id="how" className="scroll-mt-16 mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-32">
        <div className="mb-14 max-w-2xl">
          <div className="eyebrow mb-4">How it works</div>
          <h2 className="display text-[34px] leading-[1.15] md:text-[42px]">A request-and-match tool, not a marketplace.</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-taupe">The boutique owner already knows her regular clients personally. Silent Closet gives that relationship a structured, discreet way to say “I have something that might work for you.”</p>
        </div>
        <ol className="grid gap-4 md:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-[var(--radius-card)] border border-line bg-white p-6">
              <div className="mb-6 flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-full bg-espresso text-sand">{s.icon}</span>
                <span className="font-display text-4xl text-line-strong">0{i + 1}</span>
              </div>
              <div className="eyebrow mb-2">{s.who}</div>
              <h3 className="display text-[20px]">{s.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-taupe">{s.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-16 grid overflow-hidden rounded-[var(--radius-card)] bg-espresso md:grid-cols-2">
          <div className="p-8 md:p-12">
            <div className="eyebrow mb-4 !text-sand">For the client</div>
            <h3 className="font-display text-[30px] leading-tight text-ivory">“Tell me about your occasion. I’ll set something aside.”</h3>
            <ul className="mt-6 space-y-3 text-[14.5px] text-ivory/75">
              {['A private link and a 4-digit PIN — no public profile, no app store', 'Only pieces chosen for her, with a personal note', 'Plain packaging, no tags, contact only when she prefers', 'Erase her history whenever she likes'].map((t) => (
                <li key={t} className="flex gap-3"><Shirt className="mt-0.5 size-4 shrink-0 text-sand" />{t}</li>
              ))}
            </ul>
            {demo.clientToken && <ButtonLink to={`/p/${demo.clientToken}`} variant="sand" className="mt-8">See Tara’s private room <ArrowRight className="size-4" /></ButtonLink>}
          </div>
          <div className="relative min-h-[320px]">
            <img src="/media/client.jpg" alt="" className="absolute inset-0 size-full object-cover" />
          </div>
        </div>
      </section>

      {/* research */}
      <section id="research" className="scroll-mt-16 border-t border-line bg-white py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-5 md:px-10">
          <div className="grid gap-12 md:grid-cols-[1fr_1.6fr]">
            <div>
              <div className="eyebrow mb-4">What we heard</div>
              <h2 className="display text-[34px] leading-[1.15] md:text-[42px]">Discretion, not price, is the real barrier.</h2>
              <p className="mt-5 text-[15px] leading-relaxed text-taupe">
                From a survey of 102 people, mostly in Pune. Only 5 said they would simply rent an outfit for a one-off occasion; 46 said it
                depends. Nearly half preferred a boutique with personal styling over browsing a website.
              </p>
              <p className="mt-4 text-[12.5px] leading-relaxed text-taupe/80">
                Sample note: respondents skew towards school students and people over 45, so treat figures as directional — the pilot measures real uptake.
              </p>
            </div>
            <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2">
              {stats.map((s) => (
                <div key={s.n} className="bg-ivory p-8">
                  <div className="font-display text-[54px] leading-none text-espresso">{s.n}</div>
                  <p className="mt-4 text-[14px] leading-relaxed text-ink/75">{s.t}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            <div className="card p-7 md:col-span-2">
              <div className="eyebrow mb-3">Competitive scan</div>
              <h3 className="display text-[24px]">20 rental platforms reviewed. None offer a private, boutique-to-own-client journey.</h3>
              <p className="mt-3 text-[14.5px] leading-relaxed text-taupe">From Pune boutiques such as Rent An Attire, Panache and Rentozone to national players like Flyrobe and peer-to-peer apps — every one is built around a public catalogue or public listings.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {['Public catalogue', 'Public listings', 'Social-linked styling', 'Brand-forward'].map((t) => <span key={t} className="rounded-full bg-linen px-3 py-1 text-[12px] text-umber line-through decoration-umber/40">{t}</span>)}
                <span className="rounded-full bg-espresso px-3 py-1 text-[12px] text-sand">Private, invitation-only</span>
              </div>
            </div>
            <div className="card p-7">
              <div className="eyebrow mb-3">Fair price</div>
              <div className="display text-[44px] leading-none">10–20%</div>
              <p className="mt-3 text-[14px] leading-relaxed text-taupe">of retail was the most-picked fair fee for a short occasion. The studio uses 15% as its default suggestion.</p>
            </div>
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="relative overflow-hidden bg-espresso">
        <img src="/media/macro.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-25" />
        <div className="relative mx-auto max-w-4xl px-5 py-24 text-center md:py-32">
          <h2 className="font-display text-[36px] leading-tight text-ivory md:text-[52px]">Give a piece a few quiet occasions before you give up on it.</h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/join" variant="sand" size="lg">Set up your boutique</ButtonLink>
            <ButtonLink to="/login" size="lg" className="border border-ivory/30 bg-transparent text-ivory hover:bg-white/10">Sign in</ButtonLink>
          </div>
        </div>
      </section>

      <footer className="bg-espresso text-ivory/50">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 border-t border-white/10 px-5 py-8 text-[12.5px] md:flex-row md:items-center md:justify-between md:px-10">
          <Logo light />
          <span>A capstone project · Private styling access for independent boutiques · Pune</span>
        </div>
      </footer>
    </div>
  );
}
