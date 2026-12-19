import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';
import { Button, ErrorNote, Field, Logo } from '../components/ui';

export default function Login({ register = false }: { register?: boolean }) {
  const nav = useNavigate();
  const [form, setForm] = useState<Record<string, string>>({ city: 'Pune' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<{ email?: string; password?: string }>({});
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    api('/owner/me').then(() => nav('/studio', { replace: true })).catch(() => {});
    if (!register) api('/demo').then(setDemo).catch(() => {});
  }, [nav, register]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await api(register ? '/auth/register' : '/auth/login', { body: form });
      nav('/studio');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="relative hidden overflow-hidden bg-espresso lg:block">
        <img src={register ? '/media/owner.jpg' : '/media/boutique-2.jpg'} alt="" className="absolute inset-0 size-full object-cover opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <p className="font-display text-[30px] leading-snug text-ivory">“I know my clients. I just never had a discreet way to say — I’ve kept something aside for you.”</p>
          <p className="mt-4 text-sm text-ivory/60">The boutique owner’s view, from our pilot interviews</p>
        </div>
      </div>

      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-taupe hover:text-ink"><ArrowLeft className="size-4" /> Home</Link>
          <Logo />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <div className="eyebrow mb-3">Boutique studio</div>
          <h1 className="display text-[36px] leading-tight">{register ? 'Set up your private studio' : 'Welcome back'}</h1>
          <p className="mt-2 text-taupe">{register ? 'For independent boutique owners. Your clients will never see a public page.' : 'Sign in to curate for your clients.'}</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {register && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Boutique name"><input className="input" required value={form.boutiqueName || ''} onChange={set('boutiqueName')} /></Field>
                  <Field label="Area"><input className="input" placeholder="e.g. Koregaon Park" value={form.area || ''} onChange={set('area')} /></Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name"><input className="input" required value={form.ownerName || ''} onChange={set('ownerName')} /></Field>
                  <Field label="WhatsApp number"><input className="input" type="tel" placeholder="+91" value={form.phone || ''} onChange={set('phone')} /></Field>
                </div>
                <Field label="Dry-cleaning partner" hint="Shown to clients on every selection, so they know who cleans each piece.">
                  <input className="input" placeholder="e.g. Pristine Fabricare, Kalyani Nagar" value={form.cleaningPartner || ''} onChange={set('cleaningPartner')} />
                </Field>
              </>
            )}
            <Field label="Email"><input className="input" type="email" autoComplete="email" required value={form.email || ''} onChange={set('email')} /></Field>
            <Field label="Password" hint={register ? 'At least 8 characters.' : undefined}>
              <input className="input" type="password" autoComplete={register ? 'new-password' : 'current-password'} required value={form.password || ''} onChange={set('password')} />
            </Field>
            <ErrorNote>{error}</ErrorNote>
            <Button type="submit" size="lg" className="w-full" loading={busy}>{register ? 'Create studio' : 'Sign in'}</Button>
          </form>

          {!register && demo.email && (
            <button type="button" onClick={() => setForm({ email: demo.email!, password: demo.password! })}
              className="mt-4 w-full rounded-xl border border-dashed border-line-strong bg-white/60 px-4 py-3 text-left text-[13px] text-taupe transition hover:border-umber">
              <span className="font-semibold text-ink">Exploring the demo?</span> Use the Ivory Thread boutique — tap to fill <span className="text-ink">{demo.email}</span>
            </button>
          )}

          <p className="mt-8 text-center text-sm text-taupe">
            {register ? <>Already have a studio? <Link to="/login" className="link">Sign in</Link></> : <>New boutique? <Link to="/join" className="link">Set up your studio</Link></>}
          </p>
        </div>
      </div>
    </div>
  );
}
