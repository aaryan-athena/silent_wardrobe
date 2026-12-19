import { useState } from 'react';
import { api } from '../lib/api';
import { inr } from '../lib/format';
import type { Boutique } from '../lib/types';
import { Button, Card, ErrorNote, Field, PageHeader, useToast } from '../components/ui';
import { useStudio } from './StudioLayout';

export default function Settings() {
  const { boutique, setBoutique } = useStudio();
  const toast = useToast();
  const [f, setF] = useState<Record<string, string | number>>({ ...boutique });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save(body: object, msg: string) {
    setBusy(true); setError('');
    try { const b = await api<Boutique>('/owner/settings', { method: 'PATCH', body }); setBoutique(b); setF({ ...b }); toast(msg); setPw({ current_password: '', new_password: '' }); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const md = Number(f.markdown_pct) || 0;

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Settings" title="Your studio" />
      <div className="space-y-6">
        <Card className="space-y-4 p-6">
          <h2 className="display text-xl">Boutique</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Boutique name"><input className="input" value={f.name as string} onChange={set('name')} /></Field>
            <Field label="Area"><input className="input" value={f.area as string} onChange={set('area')} /></Field>
            <Field label="Your name"><input className="input" value={f.owner_name as string} onChange={set('owner_name')} /></Field>
            <Field label="WhatsApp number"><input className="input" value={f.phone as string} onChange={set('phone')} /></Field>
          </div>
          <Field label="Welcome note in every client’s private room" hint="Short and warm. Mention privacy and cleaning — the two things clients worry about most.">
            <textarea className="input min-h-[96px]" value={f.welcome_note as string} onChange={set('welcome_note')} />
          </Field>
        </Card>

        <Card className="space-y-4 p-6">
          <h2 className="display text-xl">Hygiene partner</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dry-cleaning partner" hint="Named on every selection a client sees."><input className="input" value={f.cleaning_partner as string} onChange={set('cleaning_partner')} /></Field>
            <Field label="Typical cost per cycle (₹)"><input className="input" inputMode="numeric" value={f.cleaning_cost} onChange={set('cleaning_cost')} /></Field>
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <h2 className="display text-xl">Advisor & pricing defaults</h2>
          <p className="-mt-2 text-[13.5px] text-taupe">These drive the rent-or-markdown advice. Keep them honest to your real clearance practice.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Your usual markdown (% off)" hint={`₹10,000 piece clears at ${inr(10000 * (1 - md / 100))}`}><input className="input" inputMode="numeric" value={f.markdown_pct} onChange={set('markdown_pct')} /></Field>
            <Field label="Default styling fee (% of retail)" hint="Clients said 10–20% feels fair."><input className="input" inputMode="numeric" value={f.fee_pct} onChange={set('fee_pct')} /></Field>
            <Field label="Default deposit (% of retail)"><input className="input" inputMode="numeric" value={f.deposit_pct} onChange={set('deposit_pct')} /></Field>
          </div>
        </Card>
        <ErrorNote>{error}</ErrorNote>
        <Button size="lg" loading={busy} onClick={() => save(f, 'Settings saved')}>Save changes</Button>

        <Card className="space-y-4 p-6">
          <h2 className="display text-xl">Password</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Field>
            <Field label="New password"><input className="input" type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Field>
          </div>
          <Button variant="secondary" disabled={!pw.new_password} onClick={() => save(pw, 'Password updated')}>Update password</Button>
        </Card>
      </div>
    </div>
  );
}
