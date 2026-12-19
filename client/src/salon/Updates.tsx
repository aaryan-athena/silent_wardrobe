import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useEffect } from 'react';
import { useApi } from '../lib/api';
import { relative } from '../lib/format';
import { Empty, Spinner } from '../components/ui';
import { useSalon } from './SalonLayout';

interface Item { id: number; text: string; link: string | null; read: number; created_at: string }

export default function Updates() {
  const { setUnread } = useSalon();
  const { data, loading } = useApi<Item[]>('/client/notifications');
  useEffect(() => { if (data) setUnread(0); }, [data, setUnread]);
  if (loading || !data) return <Spinner />;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="display text-[36px] leading-tight">Updates</h1>
      <p className="mt-2 text-taupe">Only here — never posted, never sent anywhere else.</p>
      <div className="mt-8">
        {data.length === 0 ? <Empty icon={<Bell className="size-5" />} title="No updates yet" /> : (
          <div className="card divide-y divide-line">
            {data.map((n) => {
              const body = <><span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-line-strong' : 'bg-gold'}`} /><span><span className="block text-[14.5px] leading-snug">{n.text}</span><span className="text-[12px] text-taupe">{relative(n.created_at)}</span></span></>;
              return n.link ? <Link key={n.id} to={n.link} className="flex gap-3 px-5 py-4 hover:bg-parchment/60">{body}</Link> : <div key={n.id} className="flex gap-3 px-5 py-4">{body}</div>;
            })}
          </div>
        )}
      </div>
    </div>
  );
}
