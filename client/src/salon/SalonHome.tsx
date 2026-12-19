import { Link } from 'react-router-dom';
import { ArrowRight, CalendarHeart, EyeOff, Package, ShieldCheck, Sparkles } from 'lucide-react';
import { useApi } from '../lib/api';
import { dateLong, dateTime, firstName, inDays, inr } from '../lib/format';
import type { ClientPiece, Request } from '../lib/types';
import { ButtonLink, Photo, Spinner } from '../components/ui';
import { useSalon } from './SalonLayout';

export interface ClientBooking {
  id: number; occasion: string; fitting_mode: 'home' | 'boutique'; fitting_at: string | null; handover_date: string; event_date: string; return_due: string;
  returned_at: string | null; fee: number; deposit: number; deposit_status: string; damage_charge: number; status: string; piece: ClientPiece;
}
interface Home {
  selections: { id: number; note: string; occasion: string; event_date: string; request_id: number; piece: ClientPiece }[];
  requests: Request[];
  bookings: ClientBooking[];
}

export function bookingLine(b: ClientBooking, owner: string) {
  if (b.status === 'confirmed') return b.fitting_at ? `Fitting ${dateTime(b.fitting_at)} · ready for you ${dateLong(b.handover_date)}` : `Ready for you ${dateLong(b.handover_date)} · ${owner} will confirm a fitting time`;
  if (b.status === 'with_client') return `With you · hand back by ${dateLong(b.return_due)}`;
  if (b.status === 'returned') return 'Handed back — thank you. Your deposit is being settled.';
  return `Worn for your ${b.occasion.toLowerCase()} · ${dateLong(b.event_date)}`;
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function SalonHome() {
  const { me } = useSalon();
  const { data, loading } = useApi<Home>('/client/home');
  if (loading || !data) return <Spinner />;
  const owner = firstName(me.boutique.owner_name);
  const pending = data.requests.filter((r) => r.status === 'new' || r.status === 'curating');

  return (
    <div className="space-y-12">
      <section className="animate-rise">
        <h1 className="display text-[36px] leading-tight md:text-[46px]">{greeting()}, {firstName(me.client.name)}.</h1>
        <p className="mt-2 max-w-xl text-[15.5px] leading-relaxed text-taupe">
          {data.selections.length
            ? `${owner} has set aside ${data.selections.length === 1 ? 'a piece' : `${data.selections.length} pieces`} for you.`
            : pending.length ? `${owner} is curating a few pieces for your ${pending[0].occasion.toLowerCase()}.`
              : 'This is your private styling room. Tell us about your next occasion whenever you like.'}
        </p>
      </section>

      {/* selections */}
      {data.selections.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between"><h2 className="display text-[24px]">Set aside for you</h2><span className="text-[13px] text-taupe">Only you can see these</span></div>
          <div className="scroll-x -mx-5 flex snap-x gap-4 px-5 md:mx-0 md:grid md:grid-cols-3 md:px-0">
            {data.selections.map((s, i) => (
              <Link key={s.id} to={`/salon/selection/${s.id}`} className="group w-[72%] shrink-0 snap-start animate-rise md:w-auto" style={{ animationDelay: `${i * 70}ms` }}>
                <div className="relative overflow-hidden rounded-[20px]">
                  <Photo src={s.piece.photos[0]} alt={s.piece.title} className="transition duration-700 group-hover:scale-[1.03]" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/80 to-transparent p-4 pt-16 text-ivory">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand">For your {s.occasion.toLowerCase()}</div>
                    <div className="mt-1 font-display text-[20px] leading-snug">{s.piece.title}</div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-[13.5px]">
                  <span className="text-taupe">{inr(s.piece.styling_fee)} styling · {s.piece.size}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-umber">View <ArrowRight className="size-3.5" /></span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* bookings */}
      {data.bookings.length > 0 && (
        <section>
          <h2 className="display mb-4 text-[24px]">Coming up</h2>
          <div className="space-y-3">
            {data.bookings.map((b) => (
              <Link key={b.id} to="/salon/wardrobe" className="card flex items-center gap-4 p-4 transition hover:shadow-[var(--shadow-lift)]">
                <Photo src={b.piece.photos[0]} alt="" className="w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-umber">{b.occasion} · {inDays(b.event_date)}</div>
                  <div className="truncate font-display text-[18px]">{b.piece.title}</div>
                  <div className="text-[13px] text-taupe">{bookingLine(b, owner)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* requests in progress */}
      {pending.length > 0 && (
        <section>
          <h2 className="display mb-4 text-[24px]">Being curated</h2>
          <div className="space-y-3">
            {pending.map((r) => (
              <Link key={r.id} to={`/salon/occasions/${r.id}`} className="card flex items-center gap-4 p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sand text-espresso"><Sparkles className="size-5" /></span>
                <span className="min-w-0 flex-1"><span className="block font-medium">Your {r.occasion.toLowerCase()} · {dateLong(r.event_date)}</span><span className="text-[13px] text-taupe">{owner} is choosing a few pieces. You’ll see them here.</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ask */}
      <section className="relative overflow-hidden rounded-[24px] bg-espresso">
        <img src="/media/festive.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-35" />
        <div className="relative p-7 md:p-10">
          <CalendarHeart className="mb-4 size-7 text-sand" strokeWidth={1.5} />
          <h2 className="font-display text-[28px] leading-tight text-ivory md:text-[34px]">Planning an occasion?</h2>
          <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-ivory/70">Tell {owner} the date, the mood and your budget. She’ll quietly set aside a few pieces that suit you — usually within a day.</p>
          <ButtonLink to="/salon/request" variant="sand" className="mt-6">Tell {owner} about it <ArrowRight className="size-4" /></ButtonLink>
        </div>
      </section>

      {/* promise */}
      <section className="grid gap-px overflow-hidden rounded-[20px] border border-line bg-line sm:grid-cols-3">
        {[
          { icon: <EyeOff className="size-5" />, t: 'Just between us', b: 'No public listings, no tags, no social. Only you and ' + owner + ' see this room.' },
          { icon: <ShieldCheck className="size-5" />, t: 'Cleaned & sealed', b: `Professionally dry-cleaned by ${me.boutique.cleaning_partner || 'our partner'} before and after every occasion.` },
          { icon: <Package className="size-5" />, t: 'Plain packaging', b: 'Unbranded garment bags and quiet handovers — at the boutique or at home.' },
        ].map((x) => (
          <div key={x.t} className="bg-white p-6">
            <div className="mb-3 text-umber">{x.icon}</div>
            <div className="font-display text-[18px]">{x.t}</div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-taupe">{x.b}</p>
          </div>
        ))}
      </section>

      {me.boutique.welcome_note && (
        <section className="mx-auto max-w-2xl pb-4 text-center">
          <p className="font-display text-[20px] italic leading-relaxed text-espresso/80">“{me.boutique.welcome_note}”</p>
          <p className="mt-3 text-[13px] text-taupe">— {me.boutique.owner_name}, {me.boutique.name}</p>
        </section>
      )}
    </div>
  );
}
