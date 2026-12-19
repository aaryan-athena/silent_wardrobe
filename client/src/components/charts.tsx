import { useState } from 'react';
import { inr, inrShort } from '../lib/format';

const SERIES = '#6a5d48'; // umber — single-series mark colour
const REF = '#201a15';    // espresso — reference lines

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Vertical bars, one series (e.g. styling fees by month). */
export function MonthBars({ data }: { data: { label: string; fees: number; uses: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560, H = 220, L = 44, B = 26, T = 12;
  const max = niceMax(Math.max(...data.map((d) => d.fees)));
  const bw = (W - L) / data.length;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, max / 2, max];
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Styling fees by month">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} stroke="#e5e0d6" strokeDasharray={t ? '2 4' : undefined} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#7f756f">{inrShort(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + i * bw + bw * 0.28, w = bw * 0.44, top = y(d.fees), h = Math.max(0, y(0) - top);
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
              {h > 0 && <path d={`M${x},${y(0)} V${top + 4} Q${x},${top} ${x + 4},${top} H${x + w - 4} Q${x + w},${top} ${x + w},${top + 4} V${y(0)} Z`} fill={SERIES} opacity={hover == null || hover === i ? 1 : 0.45} />}
              <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#7f756f">{d.label}</text>
            </g>
          );
        })}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute -translate-x-1/2 rounded-lg bg-espresso px-3 py-2 text-xs text-ivory shadow-lg"
          style={{ left: `${((L + hover * bw + bw / 2) / W) * 100}%`, top: 0 }}>
          <div className="font-semibold">{inr(data[hover].fees)}</div>
          <div className="opacity-70">{data[hover].uses} occasion{data[hover].uses === 1 ? '' : 's'} · {data[hover].label}</div>
        </div>
      )}
    </div>
  );
}

/** A bullet bar: recovered so far (bar) against the one-time markdown value (tick). */
export function RecoveryBullet({ recovered, markdown, max }: { recovered: number; markdown: number; max: number }) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const beyond = recovered >= markdown;
  return (
    <div className="relative h-2.5 w-full rounded-full bg-linen" title={`Recovered ${inr(recovered)} · markdown would bring ${inr(markdown)}`}>
      <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: pct(recovered), background: beyond ? '#2f6f4f' : SERIES }} />
      <div className="absolute -inset-y-1 w-[2px] rounded bg-espresso" style={{ left: pct(markdown) }} />
    </div>
  );
}

/** Cumulative net recovery per occasion vs. the one-time markdown value. */
export function RecoveryProjection({ netPerUse, recovered, uses, markdownValue }: { netPerUse: number; recovered: number; uses: number; markdownValue: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const per = Math.max(netPerUse, 1);
  const n = Math.max(6, uses + 3, Math.min(12, Math.ceil(markdownValue / per) + 2));
  const pts = Array.from({ length: n + 1 }, (_, i) => ({ i, v: i <= uses ? (uses ? (recovered / uses) * i : 0) : recovered + (i - uses) * per, actual: i <= uses }));
  const W = 560, H = 230, L = 48, R = 16, T = 16, B = 30;
  const max = niceMax(Math.max(markdownValue * 1.15, pts[n].v));
  const x = (i: number) => L + ((W - L - R) * i) / n;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const actual = pts.filter((p) => p.actual);
  const projected = pts.filter((p) => p.i >= uses);
  const line = (ps: typeof pts) => ps.map((p, k) => `${k ? 'L' : 'M'}${x(p.i)},${y(p.v)}`).join(' ');
  const cross = pts.find((p) => p.v >= markdownValue);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Recovery per occasion compared with markdown value">
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e5e0d6" strokeDasharray={t ? '2 4' : undefined} />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#7f756f">{inrShort(t)}</text>
          </g>
        ))}
        {pts.map((p) => <text key={p.i} x={x(p.i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#7f756f">{p.i}</text>)}
        <line x1={L} x2={W - R} y1={y(markdownValue)} y2={y(markdownValue)} stroke={REF} strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={W - R} y={y(markdownValue) - 7} textAnchor="end" fontSize="11" fill={REF} fontWeight="600">One-time markdown sale · {inrShort(markdownValue)}</text>
        <path d={line(projected)} fill="none" stroke={SERIES} strokeWidth="2" strokeDasharray="4 4" opacity="0.7" />
        {actual.length > 1 && <path d={line(actual)} fill="none" stroke={SERIES} strokeWidth="2.5" />}
        {cross && <circle cx={x(cross.i)} cy={y(cross.v)} r="5" fill="#2f6f4f" stroke="#fff" strokeWidth="2" />}
        {pts.map((p) => (
          <g key={p.i} onMouseEnter={() => setHover(p.i)} onMouseLeave={() => setHover(null)}>
            <rect x={x(p.i) - (W - L) / n / 2} y={T} width={(W - L) / n} height={H - T - B} fill="transparent" />
            {(p.actual || hover === p.i) && <circle cx={x(p.i)} cy={y(p.v)} r={hover === p.i ? 5 : 4} fill={p.actual ? SERIES : '#fff'} stroke={SERIES} strokeWidth="2" />}
          </g>
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#d0c4bd" />}
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-taupe">
        <span className="inline-flex items-center gap-2"><span className="h-[2.5px] w-5 rounded bg-umber" />Recovered so far</span>
        <span className="inline-flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-umber/70" />Projected, net of cleaning</span>
        <span className="inline-flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-espresso" />Markdown value</span>
        <span className="ml-auto">Occasions →</span>
      </div>
      {hover != null && (
        <div className="pointer-events-none absolute rounded-lg bg-espresso px-3 py-2 text-xs text-ivory shadow-lg"
          style={{ left: `min(calc(${(x(hover) / W) * 100}% + 8px), calc(100% - 160px))`, top: 0 }}>
          <div className="font-semibold">{inr(pts[hover].v)}</div>
          <div className="opacity-70">after {hover} occasion{hover === 1 ? '' : 's'}{pts[hover].actual ? '' : ' (projected)'}</div>
        </div>
      )}
    </div>
  );
}

/** Horizontal funnel bars, single hue, labelled directly. */
export function Funnel({ steps }: { steps: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="space-y-3.5">
      {steps.map((s, i) => (
        <div key={s.label}>
          <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
            <span className="font-medium text-ink/80">{s.label}</span>
            <span className="tabular-nums text-taupe"><span className="font-semibold text-ink">{s.value}</span>{i > 0 && steps[0].value ? ` · ${Math.round((s.value / steps[0].value) * 100)}%` : ''}</span>
          </div>
          <div className="h-2 rounded-full bg-linen"><div className="h-2 rounded-full bg-umber" style={{ width: `${(s.value / max) * 100}%`, opacity: 1 - i * 0.12 }} /></div>
        </div>
      ))}
    </div>
  );
}
