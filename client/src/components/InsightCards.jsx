import { Sun, AlertTriangle, ShieldCheck, Home, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildInsights } from '../utils/insights';
import { Skeleton } from './ui';

const ICONS = { sun: Sun, alert: AlertTriangle, mask: ShieldCheck, home: Home };
const TONES = { good: '#5b9dff', warn: '#fb923c', bad: '#ef4444', neutral: '#3fd2ff' };

export default function InsightCards() {
  const { air, prefs, navigate } = useApp();
  if (!air.data) return <section className="panel p-5"><Skeleton className="h-32 w-full" /></section>;
  const { items } = buildInsights(air.data, prefs.sensitive);
  return (
    <div className="grid divide-y divide-white/[0.07] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
      {items.map((it) => { const I = ICONS[it.icon]; const c = TONES[it.tone]; return (
        <div key={it.id} className="group flex flex-col p-5 transition hover:bg-white/[0.02]">
          <div className="flex items-center gap-2.5"><I size={15} style={{ color: c }} /><p className="eyebrow !text-slate-300">{it.title}</p></div>
          <p className="mt-3 flex-1 text-[13px] leading-relaxed text-slate-400">{it.body}</p>
          {it.cta && <button onClick={() => navigate(it.cta.page)} className="mt-3 flex items-center gap-1 self-start text-[11px] font-semibold transition group-hover:gap-1.5" style={{ color: c }}>{it.cta.label}<ChevronRight size={12} /></button>}
        </div>); })}
    </div>
  );
}
