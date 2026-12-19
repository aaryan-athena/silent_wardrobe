import { CalendarDays, ShieldCheck, Wallet } from 'lucide-react';
import { useApi } from '../lib/api';
import { dateLong, dateTime, firstName, inDays, inr } from '../lib/format';
import { ButtonLink, Empty, Photo, Spinner } from '../components/ui';
import { useSalon } from './SalonLayout';
import { bookingLine, type ClientBooking } from './SalonHome';

const depositText = (b: ClientBooking) => ({
  pending: `Deposit ${inr(b.deposit)} due at handover`, held: `Deposit ${inr(b.deposit)} held`,
  released: `Deposit ${inr(b.deposit)} returned`, adjusted: `Deposit returned (${inr(b.deposit - b.damage_charge)})`,
}[b.deposit_status] || '');

export default function Wardrobe() {
  const { me } = useSalon();
  const { data, loading } = useApi<ClientBooking[]>('/client/wardrobe');
  if (loading || !data) return <Spinner />;
  const owner = firstName(me.boutique.owner_name);
  const current = data.filter((b) => b.status !== 'completed');
  const past = data.filter((b) => b.status === 'completed');

  return (
    <div>
      <h1 className="display text-[36px] leading-tight">My occasions</h1>
      <p className="mt-2 text-taupe">What’s coming up, and the looks you’ve worn. Private to you.</p>

      {data.length === 0 && <div className="mt-10"><Empty icon={<CalendarDays className="size-5" />} title="Nothing yet" action={<ButtonLink to="/salon/request">Plan an occasion</ButtonLink>}>When you reserve a piece, the fitting, handover and hand-back details live here.</Empty></div>}

      {current.length > 0 && (
        <div className="mt-8 space-y-5">
          {current.map((b) => (
            <article key={b.id} className="card overflow-hidden md:grid md:grid-cols-[220px_1fr]">
              <Photo src={b.piece.photos[0]} alt={b.piece.title} className="md:!aspect-auto md:h-full" ratio="aspect-[16/10] md:aspect-auto" />
              <div className="p-6">
                <div className="eyebrow">{b.occasion} · {dateLong(b.event_date)} · {inDays(b.event_date)}</div>
                <h2 className="display mt-1.5 text-[26px] leading-tight">{b.piece.title}</h2>
                <p className="mt-1 text-[14px] text-taupe">{bookingLine(b, owner)}</p>
                <dl className="mt-5 grid gap-3 text-[13.5px] sm:grid-cols-2">
                  <div className="rounded-xl bg-parchment p-3.5"><dt className="text-[12px] text-taupe">Fitting</dt><dd className="font-medium">{b.fitting_at ? dateTime(b.fitting_at) : 'To be confirmed'} · {b.fitting_mode === 'home' ? 'at home' : 'trial room'}</dd></div>
                  <div className="rounded-xl bg-parchment p-3.5"><dt className="text-[12px] text-taupe">Ready → hand back</dt><dd className="font-medium">{dateLong(b.handover_date)} → {dateLong(b.return_due)}</dd></div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-taupe">
                  <span className="inline-flex items-center gap-1.5"><Wallet className="size-3.5" />Styling {inr(b.fee)} · {depositText(b)}</span>
                  <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5" />{b.piece.last_cleaned_at ? `Cleaned ${dateLong(b.piece.last_cleaned_at)}` : 'Cleaned before handover'}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {past.length > 0 && (
        <section className="mt-12">
          <h2 className="display mb-4 text-[24px]">Worn beautifully</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {past.map((b) => (
              <div key={b.id}>
                <Photo src={b.piece.photos[0]} alt={b.piece.title} className="rounded-[18px]" />
                <div className="mt-2 font-display text-[16px] leading-snug">{b.piece.title}</div>
                <div className="text-[12.5px] text-taupe">{b.occasion} · {dateLong(b.event_date)}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
