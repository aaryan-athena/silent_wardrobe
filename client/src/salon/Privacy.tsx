import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eraser, LogOut } from 'lucide-react';
import { api } from '../lib/api';
import { firstName } from '../lib/format';
import { SIZES, type Discretion } from '../lib/types';
import { Button, Card, Chip, ErrorNote, Field, Modal, Toggle, useToast } from '../components/ui';
import { useSalon, type SalonMe } from './SalonLayout';

const WINDOWS = ['Any time', 'Mornings', 'After 11 am', 'Evenings', 'Weekdays only'];

export default function Privacy() {
  const { me, setMe } = useSalon();
  const toast = useToast();
  const nav = useNavigate();
  const owner = firstName(me.boutique.owner_name);
  const [d, setD] = useState<Discretion>({ discreet_packaging: true, no_social: true, plain_messages: false, contact_window: 'Any time', ...me.client.discretion });
  const [fit, setFit] = useState({ size: me.client.size, bust: me.client.bust?.toString() ?? '', waist: me.client.waist?.toString() ?? '', height: me.client.height?.toString() ?? '' });
  const [pin, setPin] = useState({ current: '', next: '' });
  const [erase, setErase] = useState(false);
  const [error, setError] = useState('');

  async function save(body: object, msg: string) {
    try { const c = await api<SalonMe['client']>('/client/me', { method: 'PATCH', body }); setMe({ ...me, client: { ...me.client, ...c } }); toast(msg); }
    catch (e) { toast((e as Error).message); }
  }
  const setPref = (k: keyof Discretion, v: boolean | string) => { const n = { ...d, [k]: v }; setD(n); save({ discretion: n }, 'Saved'); };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="display text-[36px] leading-tight">Privacy & you</h1>
        <p className="mt-2 text-taupe">You decide how quiet this stays. {owner} sees these preferences on every reservation.</p>
      </div>

      <Card className="divide-y divide-line px-6">
        <Toggle checked={!!d.discreet_packaging} onChange={(v) => setPref('discreet_packaging', v)} label="Plain, unbranded packaging" hint="Garment bags and boxes with no boutique name." />
        <Toggle checked={!!d.no_social} onChange={(v) => setPref('no_social', v)} label="Never feature me" hint="No photos, posts or tags — not even anonymously." />
        <Toggle checked={!!d.plain_messages} onChange={(v) => setPref('plain_messages', v)} label="Keep messages vague" hint="WhatsApp messages mention only dates and times, never the outfit." />
        <div className="py-4">
          <span className="block text-[15px] font-medium">Best time to contact me</span>
          <div className="mt-3 flex flex-wrap gap-2">{WINDOWS.map((w) => <Chip key={w} active={d.contact_window === w} onClick={() => setPref('contact_window', w)}>{w}</Chip>)}</div>
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="display text-xl">My measurements</h2>
        <p className="-mt-2 text-[13px] text-taupe">So {owner} only suggests pieces that fit.</p>
        <div className="grid grid-cols-4 gap-3">
          <Field label="Size"><select className="input !px-2" value={fit.size} onChange={(e) => setFit({ ...fit, size: e.target.value })}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Bust″"><input className="input" inputMode="decimal" value={fit.bust} onChange={(e) => setFit({ ...fit, bust: e.target.value })} /></Field>
          <Field label="Waist″"><input className="input" inputMode="decimal" value={fit.waist} onChange={(e) => setFit({ ...fit, waist: e.target.value })} /></Field>
          <Field label="Height cm"><input className="input" inputMode="numeric" value={fit.height} onChange={(e) => setFit({ ...fit, height: e.target.value })} /></Field>
        </div>
        <Button variant="secondary" onClick={() => save(fit, 'Measurements saved')}>Save measurements</Button>
      </Card>

      <Card className="space-y-4 p-6">
        <h2 className="display text-xl">My PIN</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Current PIN"><input className="input" type="password" inputMode="numeric" maxLength={4} value={pin.current} onChange={(e) => setPin({ ...pin, current: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="New PIN"><input className="input" type="password" inputMode="numeric" maxLength={4} value={pin.next} onChange={(e) => setPin({ ...pin, next: e.target.value.replace(/\D/g, '') })} /></Field>
        </div>
        <Button variant="secondary" disabled={pin.next.length !== 4} onClick={async () => { try { await api('/client/pin', { body: pin }); toast('PIN changed'); setPin({ current: '', next: '' }); } catch (e) { toast((e as Error).message); } }}>Change PIN</Button>
      </Card>

      <div className="flex flex-wrap gap-3 pb-6">
        <Button variant="secondary" onClick={async () => { await api('/client/logout', { body: {} }); nav('/'); }}><LogOut className="size-4" /> Lock my room</Button>
        <Button variant="danger" onClick={() => setErase(true)}><Eraser className="size-4" /> Erase my history</Button>
      </div>

      <Modal open={erase} onClose={() => setErase(false)} title="Erase everything?">
        <p className="text-[14px] leading-relaxed text-taupe">Your requests, occasions and preferences will be permanently deleted from {me.boutique.name}’s studio, and your private link will stop working. {owner} can invite you again any time.</p>
        <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setErase(false)}>Keep my room</Button>
          <Button variant="danger" onClick={async () => { try { await api('/client/forget', { body: {} }); nav('/'); } catch (e) { setError((e as Error).message); } }}>Erase permanently</Button>
        </div>
      </Modal>
    </div>
  );
}
