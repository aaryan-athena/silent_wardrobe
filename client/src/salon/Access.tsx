import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Lock, ShieldCheck, EyeOff } from 'lucide-react';
import { api } from '../lib/api';
import { cx } from '../lib/format';
import { Button, ErrorNote, Logo, Spinner } from '../components/ui';

interface Info { first_name: string; has_pin: boolean; boutique: { name: string; area: string; owner_name: string } }

function PinInput({ value, onChange, autoFocus, label }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input ref={ref} value={value} inputMode="numeric" autoComplete="one-time-code" maxLength={4} aria-label={label}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        className="absolute inset-0 opacity-0" />
      <div className="flex justify-center gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cx('grid size-14 place-items-center rounded-2xl border bg-white text-2xl transition',
            value.length === i ? 'border-espresso ring-4 ring-sand/60' : 'border-line-strong')}>
            {value[i] ? <span className="size-3 rounded-full bg-espresso" /> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Access() {
  const { token } = useParams();
  const nav = useNavigate();
  const [info, setInfo] = useState<Info | null>(null);
  const [notFound, setNotFound] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [stage, setStage] = useState<'pin' | 'confirm'>('pin');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Info>(`/access/${token}`).then(setInfo).catch((e) => setNotFound(e.message));
  }, [token]);

  async function submit(p: string) {
    setBusy(true); setError('');
    try { await api(`/access/${token}`, { body: { pin: p } }); nav('/salon', { replace: true }); }
    catch (e) { setError((e as Error).message); setPin(''); setConfirm(''); setStage('pin'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (!info) return;
    if (info.has_pin && pin.length === 4) submit(pin);
    if (!info.has_pin && stage === 'pin' && pin.length === 4) setStage('confirm');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);
  useEffect(() => {
    if (stage === 'confirm' && confirm.length === 4) {
      if (confirm === pin) submit(pin);
      else { setError('Those PINs didn’t match. Let’s try again.'); setPin(''); setConfirm(''); setStage('pin'); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirm]);

  if (notFound) return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-sm"><Logo className="mb-8 justify-center" /><h1 className="display text-3xl">This link isn’t active</h1><p className="mt-3 text-taupe">{notFound}</p></div>
    </div>
  );
  if (!info) return <Spinner className="min-h-screen" />;

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="relative h-[38vh] overflow-hidden bg-espresso md:h-auto">
        <img src="/media/drape.jpg" alt="" className="absolute inset-0 size-full object-cover object-top opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-ivory via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:via-transparent md:to-espresso/10" />
      </div>
      <div className="-mt-10 flex flex-col justify-center rounded-t-[28px] bg-ivory px-6 pb-12 pt-10 md:mt-0 md:rounded-none md:px-16">
        <div className="mx-auto w-full max-w-sm text-center">
          <div className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-parchment px-3 py-1 text-[11.5px] font-medium text-umber"><Lock className="size-3" /> Private · by invitation of {info.boutique.name}</div>
          <h1 className="display text-[34px] leading-tight">Welcome, {info.first_name}.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-taupe">
            {info.has_pin ? 'Enter your PIN to open your private styling room.' : stage === 'pin'
              ? `${info.boutique.owner_name.split(' ')[0]} has opened a private styling room for you. Choose a 4-digit PIN to keep it yours.`
              : 'Once more, to be sure.'}
          </p>
          <div className="mt-8">
            {stage === 'pin'
              ? <PinInput key="pin" value={pin} onChange={setPin} autoFocus label="PIN" />
              : <PinInput key="confirm" value={confirm} onChange={setConfirm} autoFocus label="Confirm PIN" />}
          </div>
          <div className="mt-5 min-h-[44px]">{busy ? <Spinner className="!py-2" /> : <ErrorNote>{error}</ErrorNote>}</div>
          {stage === 'confirm' && <Button variant="ghost" size="sm" onClick={() => { setStage('pin'); setPin(''); setConfirm(''); }}>Start over</Button>}
          <div className="mt-8 space-y-2.5 border-t border-line pt-6 text-left text-[13px] text-taupe">
            <p className="flex gap-2.5"><EyeOff className="mt-0.5 size-4 shrink-0 text-umber" />Nothing here is public. No profile, no catalogue, no tags.</p>
            <p className="flex gap-2.5"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-umber" />Every piece is professionally cleaned and sealed before and after each occasion.</p>
          </div>
          {info.has_pin && <p className="mt-6 text-[12px] text-taupe">Forgot your PIN? Message {info.boutique.owner_name.split(' ')[0]} and she’ll reset it.</p>}
        </div>
      </div>
    </div>
  );
}
