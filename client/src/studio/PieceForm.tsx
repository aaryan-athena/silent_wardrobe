import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { uploadPhoto } from '../lib/image';
import { addDays, cx, inr, todayISO } from '../lib/format';
import { CATEGORIES, OCCASIONS, SIZES, type Piece } from '../lib/types';
import { Button, Card, Chip, ErrorNote, Field, Spinner, Toggle, useToast } from '../components/ui';
import { useStudio } from './StudioLayout';

type Form = {
  title: string; category: string; size: string; bust: string; waist: string; length: string; colour: string; fabric: string;
  description: string; occasions: string[]; retail_price: string; cost_price: string; styling_fee: string; deposit: string;
  received_date: string; last_cleaned_at: string; photos: string[];
};
const blank: Form = {
  title: '', category: 'Lehenga', size: 'M', bust: '', waist: '', length: '', colour: '', fabric: '', description: '', occasions: [],
  retail_price: '', cost_price: '', styling_fee: '', deposit: '', received_date: addDays(todayISO(), -56), last_cleaned_at: '', photos: [],
};

export default function PieceForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const toast = useToast();
  const { boutique } = useStudio();
  const [f, setF] = useState<Form>(blank);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState('');
  const [alreadyClean, setAlreadyClean] = useState(true);
  const [feeTouched, setFeeTouched] = useState(editing);
  const [depTouched, setDepTouched] = useState(editing);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) return;
    api<{ piece: Piece }>(`/owner/pieces/${id}`).then(({ piece: p }) => {
      setF({
        title: p.title, category: p.category, size: p.size, bust: p.bust?.toString() ?? '', waist: p.waist?.toString() ?? '', length: p.length?.toString() ?? '',
        colour: p.colour, fabric: p.fabric, description: p.description, occasions: p.occasions, retail_price: String(p.retail_price),
        cost_price: p.cost_price?.toString() ?? '', styling_fee: String(p.styling_fee), deposit: String(p.deposit), received_date: p.received_date,
        last_cleaned_at: p.last_cleaned_at ?? '', photos: p.photos,
      });
      setLoading(false);
    });
  }, [editing, id]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const retail = Number(f.retail_price) || 0;
  const suggestedFee = Math.round((retail * boutique.fee_pct) / 100 / 50) * 50;
  const suggestedDeposit = Math.round((retail * boutique.deposit_pct) / 100 / 100) * 100;
  const fee = feeTouched ? Number(f.styling_fee) || 0 : suggestedFee;
  const deposit = depTouched ? Number(f.deposit) || 0 : suggestedDeposit;
  const markdownValue = Math.round(retail * (1 - boutique.markdown_pct / 100));
  const netPerUse = fee - boutique.cleaning_cost;
  const usesToBeat = netPerUse > 0 ? Math.ceil(markdownValue / netPerUse) : null;

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    for (const file of Array.from(files).slice(0, 8 - f.photos.length)) {
      setUploading((n) => n + 1);
      try {
        const url = await uploadPhoto(file);
        setF((x) => ({ ...x, photos: [...x.photos, url] }));
      } catch (e) { setError((e as Error).message); }
      finally { setUploading((n) => n - 1); }
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    const body = { ...f, styling_fee: fee, deposit, last_cleaned_at: !editing && alreadyClean ? (f.last_cleaned_at || todayISO()) : undefined };
    try {
      const p = await api<Piece>(editing ? `/owner/pieces/${id}` : '/owner/pieces', { method: editing ? 'PATCH' : 'POST', body });
      toast(editing ? 'Changes saved' : 'Added to your private edit');
      nav(`/studio/pieces/${p.id}`);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  if (loading) return <Spinner />;

  return (
    <form onSubmit={submit}>
      <button type="button" onClick={() => nav(-1)} className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-taupe hover:text-ink"><ArrowLeft className="size-4" /> Back</button>
      <div className="mb-8">
        <div className="eyebrow mb-2">{editing ? 'Edit piece' : 'Intake'}</div>
        <h1 className="display text-[34px] leading-tight">{editing ? f.title || 'Edit piece' : 'Add a slow-moving piece'}</h1>
        {!editing && <p className="mt-2 max-w-2xl text-taupe">Log it while it still has full value — ideally after 6–8 weeks without a sale, well before it heads to clearance.</p>}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* photos */}
          <Card className="p-6">
            <h2 className="display mb-1 text-xl">Photos</h2>
            <p className="mb-4 text-[13px] text-taupe">Clients only see these inside their private selection. The first photo is the cover.</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {f.photos.map((url, i) => (
                <div key={url} className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-linen">
                  <img src={url} alt="" className="size-full object-cover" />
                  {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-espresso px-2 py-0.5 text-[10px] font-semibold text-sand">Cover</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/50 p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                    {i > 0 && <button type="button" onClick={() => set('photos', [url, ...f.photos.filter((u) => u !== url)])} className="grid size-7 place-items-center rounded-full bg-white/90" aria-label="Make cover"><Star className="size-3.5" /></button>}
                    <button type="button" onClick={() => set('photos', f.photos.filter((u) => u !== url))} className="grid size-7 place-items-center rounded-full bg-white/90 text-bad" aria-label="Remove photo"><Trash2 className="size-3.5" /></button>
                  </div>
                </div>
              ))}
              {Array.from({ length: uploading }).map((_, i) => <div key={i} className="grid aspect-[4/5] place-items-center rounded-xl bg-linen"><Loader2 className="size-5 animate-spin text-taupe" /></div>)}
              {f.photos.length + uploading < 8 && (
                <button type="button" onClick={() => fileRef.current?.click()} className="grid aspect-[4/5] place-items-center rounded-xl border-2 border-dashed border-line-strong text-taupe transition hover:border-umber hover:text-umber">
                  <span className="flex flex-col items-center gap-2 text-[12px] font-medium"><ImagePlus className="size-6" strokeWidth={1.5} />Add photos</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          </Card>

          {/* details */}
          <Card className="space-y-5 p-6">
            <h2 className="display text-xl">The piece</h2>
            <Field label="Name"><input className="input" required placeholder="e.g. Ivory organza pearl lehenga" value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Category">
                <select className="input" value={f.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
              </Field>
              <Field label="Size">
                <select className="input" value={f.size} onChange={(e) => set('size', e.target.value)}>{SIZES.map((c) => <option key={c}>{c}</option>)}</select>
              </Field>
              <Field label="Colour"><input className="input" placeholder="e.g. Ivory & gold" value={f.colour} onChange={(e) => set('colour', e.target.value)} /></Field>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field label="Bust (in)"><input className="input" inputMode="decimal" value={f.bust} onChange={(e) => set('bust', e.target.value)} /></Field>
              <Field label="Waist (in)"><input className="input" inputMode="decimal" value={f.waist} onChange={(e) => set('waist', e.target.value)} /></Field>
              <Field label="Length (in)"><input className="input" inputMode="decimal" value={f.length} onChange={(e) => set('length', e.target.value)} /></Field>
            </div>
            <Field label="Fabric & work"><input className="input" placeholder="e.g. Silk organza, pearl & zari" value={f.fabric} onChange={(e) => set('fabric', e.target.value)} /></Field>
            <div>
              <span className="label">Suits these occasions</span>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((o) => <Chip key={o} active={f.occasions.includes(o)} onClick={() => set('occasions', f.occasions.includes(o) ? f.occasions.filter((x) => x !== o) : [...f.occasions, o])}>{o}</Chip>)}
              </div>
            </div>
            <Field label="Description for clients" hint="Warm and specific — fabric, how it moves, alteration margin.">
              <textarea className="input min-h-[96px]" value={f.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
          </Card>

          {/* money */}
          <Card className="space-y-5 p-6">
            <h2 className="display text-xl">Pricing & history</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Original retail price (₹)"><input className="input" required inputMode="numeric" value={f.retail_price} onChange={(e) => set('retail_price', e.target.value.replace(/\D/g, ''))} /></Field>
              <Field label="Your cost (₹) — private" hint="Never shown to clients. Optional."><input className="input" inputMode="numeric" value={f.cost_price} onChange={(e) => set('cost_price', e.target.value.replace(/\D/g, ''))} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Styling fee per occasion (₹)" hint={retail ? `${Math.round((fee / retail) * 100)}% of retail · clients said 10–20% feels fair` : 'Suggested from your default %'}>
                <input className="input" inputMode="numeric" value={feeTouched ? f.styling_fee : suggestedFee || ''} onChange={(e) => { setFeeTouched(true); set('styling_fee', e.target.value.replace(/\D/g, '')); }} />
              </Field>
              <Field label="Refundable deposit (₹)">
                <input className="input" inputMode="numeric" value={depTouched ? f.deposit : suggestedDeposit || ''} onChange={(e) => { setDepTouched(true); set('deposit', e.target.value.replace(/\D/g, '')); }} />
              </Field>
            </div>
            {retail > 0 && (
              <div className="flex flex-wrap gap-2">
                {[10, 12, 15, 18, 20].map((pct) => (
                  <Chip key={pct} active={fee === Math.round((retail * pct) / 100 / 50) * 50} onClick={() => { setFeeTouched(true); set('styling_fee', String(Math.round((retail * pct) / 100 / 50) * 50)); }}>{pct}%</Chip>
                ))}
              </div>
            )}
            <Field label="In the boutique since" hint="Used to count weeks unsold.">
              <input className="input" type="date" max={todayISO()} value={f.received_date} onChange={(e) => set('received_date', e.target.value)} />
            </Field>
            {!editing && (
              <div className="rounded-xl bg-parchment px-4">
                <Toggle checked={alreadyClean} onChange={setAlreadyClean} label="It’s already professionally cleaned"
                  hint={alreadyClean ? 'Clients will see this date on the selection.' : `We’ll log it as sent to ${boutique.cleaning_partner || 'your cleaner'} today.`} />
                {alreadyClean && (
                  <div className="pb-4"><input className="input" type="date" aria-label="Last cleaned on" max={todayISO()} value={f.last_cleaned_at || todayISO()} onChange={(e) => set('last_cleaned_at', e.target.value)} /></div>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* summary */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            <div className="bg-espresso px-6 py-5 text-ivory">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sand/80">Private styling vs markdown</div>
              <div className="mt-2 font-display text-[26px] leading-tight">
                {usesToBeat == null ? (retail ? 'Fee doesn’t cover cleaning' : 'Add a price') : <>{usesToBeat} occasion{usesToBeat === 1 ? '' : 's'} to beat markdown</>}
              </div>
            </div>
            <dl className="divide-y divide-line text-[13.5px]">
              {[
                [`Markdown sale (${boutique.markdown_pct}% off)`, inr(markdownValue)],
                ['Styling fee', inr(fee)],
                ['Cleaning per cycle', `− ${inr(boutique.cleaning_cost)}`],
                ['Net per occasion', inr(netPerUse)],
                ['Refundable deposit', inr(deposit)],
              ].map(([k, v]) => <div key={k} className="flex justify-between px-6 py-3"><dt className="text-taupe">{k}</dt><dd className={cx('font-medium tabular-nums', k === 'Net per occasion' && netPerUse <= 0 && 'text-bad')}>{v}</dd></div>)}
            </dl>
            <p className="border-t border-line bg-parchment/60 px-6 py-4 text-[12.5px] leading-relaxed text-taupe">
              Markdown stays your fallback. If a piece isn’t moving, the advisor will tell you plainly.
            </p>
          </Card>
          <ErrorNote>{error}</ErrorNote>
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={uploading > 0}>{editing ? 'Save changes' : 'Add to private edit'}</Button>
        </aside>
      </div>
    </form>
  );
}
