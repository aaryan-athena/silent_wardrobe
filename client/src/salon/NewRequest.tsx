import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, EyeOff, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { addDays, cx, dateLong, firstName, inr, todayISO } from '../lib/format';
import { CATEGORIES, COLOURS, OCCASIONS, SIZES } from '../lib/types';
import { Button, ButtonLink, Chip, ErrorNote, Field } from '../components/ui';
import { useSalon } from './SalonLayout';

const OCC_NOTES: Record<string, string> = {
  Wedding: 'Pheras, ceremonies', Reception: 'Evening, dressy', Sangeet: 'Music & dancing', Mehendi: 'Day, relaxed',
  Engagement: 'Ring ceremony', Cocktail: 'Evening, modern', Festival: 'Diwali, Navratri, Eid', Pooja: 'Traditional, day',
};
const BUDGETS = [2000, 3000, 5000, 7500, 10000];

export default function NewRequest() {
  const { me } = useSalon();
  const nav = useNavigate();
  const owner = firstName(me.boutique.owner_name);
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    occasion: '', event_date: addDays(todayISO(), 21), days_needed: 3, categories: [] as string[], colours: [] as string[], notes: '',
    size: me.client.size || 'M', budget_max: 5000,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneId, setDoneId] = useState<number | null>(null);
  const toggle = (k: 'categories' | 'colours', v: string) => setF((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  const steps = ['The occasion', 'The look', 'Fit & budget', 'Send'];
  const canNext = [!!f.occasion && !!f.event_date, true, !!f.size, true][step];

  async function submit() {
    setBusy(true); setError('');
    try { const { id } = await api<{ id: number }>('/client/requests', { body: f }); setDoneId(id); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  if (doneId) return (
    <div className="mx-auto max-w-lg py-10 text-center animate-rise">
      <div className="mx-auto mb-6 grid size-16 place-items-center rounded-full bg-espresso text-sand"><Check className="size-7" /></div>
      <h1 className="display text-[34px] leading-tight">Sent, privately.</h1>
      <p className="mt-3 text-[15.5px] leading-relaxed text-taupe">{owner} will look through the collection for your {f.occasion.toLowerCase()} on {dateLong(f.event_date)} and set aside a few pieces for you — usually within a day. They’ll appear on your home page.</p>
      <ButtonLink to="/salon" className="mt-8">Back to my room</ButtonLink>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8">
        <div className="mb-4 flex gap-1.5">{steps.map((s, i) => <span key={s} className={cx('h-1 flex-1 rounded-full transition', i <= step ? 'bg-espresso' : 'bg-line')} />)}</div>
        <div className="eyebrow mb-2">Step {step + 1} of 4 · {steps[step]}</div>
        <h1 className="display text-[32px] leading-tight md:text-[38px]">
          {['What’s the occasion?', 'What are you dreaming of?', 'Fit and budget', 'Ready to send?'][step]}
        </h1>
        <p className="mt-2 text-taupe">{[
          `Only ${owner} will see this.`,
          'Pick as many or as few as you like — or just describe it.',
          'So everything she suggests already fits.',
          'Have a quick look over everything.',
        ][step]}</p>
      </div>

      <div className="animate-rise" key={step}>
        {step === 0 && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {OCCASIONS.map((o) => (
                <button key={o} type="button" onClick={() => setF({ ...f, occasion: o })}
                  className={cx('rounded-2xl border p-4 text-left transition', f.occasion === o ? 'border-espresso bg-espresso text-ivory' : 'border-line bg-white hover:border-umber')}>
                  <div className="font-display text-[18px]">{o}</div>
                  <div className={cx('text-[12px]', f.occasion === o ? 'text-sand' : 'text-taupe')}>{OCC_NOTES[o]}</div>
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date of the occasion"><input className="input" type="date" min={addDays(todayISO(), 2)} value={f.event_date} onChange={(e) => setF({ ...f, event_date: e.target.value })} /></Field>
              <Field label="How many days will you need it?">
                <div className="flex gap-2">{[1, 2, 3, 5].map((d) => <Chip key={d} active={f.days_needed === d} onClick={() => setF({ ...f, days_needed: d })}>{d} day{d > 1 ? 's' : ''}</Chip>)}</div>
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div><span className="label">Silhouette</span><div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => <Chip key={c} active={f.categories.includes(c)} onClick={() => toggle('categories', c)}>{c}</Chip>)}</div></div>
            <div><span className="label">Colours you love</span><div className="flex flex-wrap gap-2">{COLOURS.map((c) => <Chip key={c} active={f.colours.includes(c)} onClick={() => toggle('colours', c)}>{c}</Chip>)}</div></div>
            <Field label="Tell her more" hint="The venue, the mood, what you want to avoid — anything helps.">
              <textarea className="input min-h-[120px]" placeholder="e.g. My cousin’s sangeet at a farmhouse. Lots of dancing — something light that moves. Nothing too bridal." value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div><span className="label">Your size</span><div className="flex flex-wrap gap-2">{SIZES.filter((s) => s !== 'Free').map((s) => <Chip key={s} active={f.size === s} onClick={() => setF({ ...f, size: s })}>{s}</Chip>)}</div>
              {(me.client.bust || me.client.waist) && <p className="mt-2 text-[12.5px] text-taupe">{owner} also has your measurements on file{me.client.bust ? ` (bust ${me.client.bust}″` : ''}{me.client.waist ? `, waist ${me.client.waist}″)` : ')'}.</p>}
            </div>
            <div>
              <span className="label">Styling budget for the occasion</span>
              <div className="flex flex-wrap gap-2">{BUDGETS.map((b) => <Chip key={b} active={f.budget_max === b} onClick={() => setF({ ...f, budget_max: b })}>up to {inr(b)}</Chip>)}</div>
              <p className="mt-2 text-[12.5px] text-taupe">A refundable deposit is held during your occasion and returned after.</p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="card divide-y divide-line">
              {[
                ['Occasion', `${f.occasion} · ${dateLong(f.event_date)}`],
                ['For', `${f.days_needed} day${f.days_needed > 1 ? 's' : ''}`],
                ['Looking for', [...f.categories, ...f.colours].join(', ') || 'Open to ideas'],
                ['Size & budget', `${f.size} · up to ${inr(f.budget_max)}`],
              ].map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-5 py-3.5 text-[14px]"><span className="text-taupe">{k}</span><span className="text-right font-medium">{v}</span></div>)}
              {f.notes && <p className="px-5 py-3.5 text-[14px] italic text-ink/75">“{f.notes}”</p>}
            </div>
            <div className="space-y-2.5 rounded-2xl bg-parchment p-5 text-[13.5px] text-ink/80">
              <p className="flex gap-2.5"><EyeOff className="mt-0.5 size-4 shrink-0 text-umber" />Only {owner} sees this request. Nothing is ever posted or shared.</p>
              <p className="flex gap-2.5"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-umber" />Every piece she suggests is professionally dry-cleaned and sealed by {me.boutique.cleaning_partner || 'our partner'} before it reaches you — and again after.</p>
            </div>
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>

      <div className="mt-10 flex items-center justify-between">
        {step > 0 ? <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft className="size-4" /> Back</Button> : <Button variant="ghost" onClick={() => nav(-1)}>Cancel</Button>}
        {step < 3
          ? <Button size="lg" disabled={!canNext} onClick={() => setStep(step + 1)}>Continue <ArrowRight className="size-4" /></Button>
          : <Button size="lg" loading={busy} onClick={submit}>Send to {owner}</Button>}
      </div>
    </div>
  );
}
