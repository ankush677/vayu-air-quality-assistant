import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ScanSearch, Check, Wallet, ArrowRightLeft, Info, RotateCcw } from 'lucide-react';
import { Card, CardTitle, EmptyState, PageHeader } from '../components/ui';
import { useApp } from '../context/AppContext';
import { FACTORS, QUESTIONS, ROOMS, buildSources } from '../utils/indoor';
import { bestWindow, nextHours } from '../utils/forecast';

function HomeMap({ sources, resolved, active, onPick }) {
  return (
    <svg viewBox="0 0 400 270" className="w-full" role="img" aria-label="Home layout with highlighted pollution sources">
      {ROOMS.map((r) => {
        const here = sources.filter((s) => s.room === r.id);
        const open = here.filter((s) => !resolved.includes(s.id));
        const top = open[0]?.level.color;
        return (
          <g key={r.id}>
            <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="14" fill={top ? `${top}14` : 'rgba(255,255,255,0.025)'} stroke={top || 'rgba(255,255,255,0.12)'} strokeOpacity={top ? 0.6 : 1} strokeDasharray={r.id === 'balcony' ? '5 4' : undefined} />
            <text x={r.x + 14} y={r.y + 24} fill="#94a3b8" fontSize="12" fontWeight="600">{r.label}</text>
            {here.map((s, i) => {
              const cx = r.x + 40 + (i % 4) * 42; const cy = r.y + 70 + Math.floor(i / 4) * 40; const done = resolved.includes(s.id); const col = done ? '#5b9dff' : s.level.color;
              return (
                <g key={s.id} onClick={() => onPick(s.id)} style={{ cursor: 'pointer' }} tabIndex={0} role="button" aria-label={s.label} onKeyDown={(e) => e.key === 'Enter' && onPick(s.id)}>
                  {!done && <circle cx={cx} cy={cy} r="14" fill={col} opacity="0.25"><animate attributeName="r" values="12;22;12" dur="2.6s" repeatCount="indefinite" /><animate attributeName="opacity" values="0.35;0;0.35" dur="2.6s" repeatCount="indefinite" /></circle>}
                  <circle cx={cx} cy={cy} r="12" fill="#0b1427" stroke={col} strokeWidth={active === s.id ? 3.5 : 2} />
                  <text x={cx} y={cy + 4.5} textAnchor="middle" fontSize="12" fontWeight="700" fill={col}>{done ? '✓' : s.level.key === 'high' ? '!' : s.level.key === 'medium' ? '•' : '·'}</text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export default function Indoor() {
  const { indoor, setIndoor, air, toast, navigate } = useApp();
  const [active, setActive] = useState(null);
  const outdoor = useMemo(() => {
    if (!air.data) return null;
    const bw = bestWindow(nextHours(air.data, 24), 2);
    return { aqi: air.data.current.aqi, bestWindowLabel: bw?.label };
  }, [air.data]);
  const sources = useMemo(() => (indoor.assessed ? buildSources(indoor.selected, indoor.answers, outdoor) : []), [indoor, outdoor]);
  const total = sources.reduce((a, s) => a + s.level.weight, 0);
  const done = sources.filter((s) => indoor.resolved.includes(s.id)).reduce((a, s) => a + s.level.weight, 0);
  const pct = total ? Math.round((done / total) * 100) : 0;

  const toggle = (id) => setIndoor({ ...indoor, selected: indoor.selected.includes(id) ? indoor.selected.filter((x) => x !== id) : [...indoor.selected, id] });
  const answer = (q, v) => setIndoor({ ...indoor, answers: { ...indoor.answers, [q]: v } });
  const run = () => { setIndoor({ ...indoor, assessed: true }); toast('Home assessment ready', `${indoor.selected.length} possible source${indoor.selected.length === 1 ? '' : 's'} reviewed.`, 'success'); };
  const resolve = (id) => {
    const on = indoor.resolved.includes(id);
    setIndoor({ ...indoor, resolved: on ? indoor.resolved.filter((x) => x !== id) : [...indoor.resolved, id] });
    if (!on) toast('Source resolved', 'Your indoor progress score went up.', 'success');
  };

  return (
    <>
      <PageHeader title="Indoor air detective" subtitle="Find what may be polluting the air inside your home and fix the biggest sources first." />
      <div className="mb-5 flex items-start gap-2 rounded-xl bg-white/[0.03] px-4 py-3 text-xs text-slate-400"><Info size={14} className="mt-0.5 shrink-0 text-sky-glow" />This is an educational assessment based on your answers. It is not a professional indoor air-quality measurement and cannot tell you actual pollutant levels in your home.</div>
      <div className="grid gap-5 xl:grid-cols-12">
        <Card className="space-y-5 xl:col-span-5">
          <CardTitle icon={ScanSearch} title="About your home" right={indoor.assessed && <button className="text-xs text-slate-400 hover:text-white" onClick={() => setIndoor({ selected: [], answers: {}, resolved: [], assessed: false })}><RotateCcw size={12} className="mr-1 inline" />Start over</button>} />
          <div><p className="label mb-2">What happens in your home? (select all that apply)</p>
            <div className="flex flex-wrap gap-2">{FACTORS.map((f) => { const on = indoor.selected.includes(f.id); return <button key={f.id} aria-pressed={on} onClick={() => toggle(f.id)} className={`chip ${on ? 'chip-on' : ''}`}>{on && <Check size={12} />}{f.label}</button>; })}</div></div>
          {QUESTIONS.map((q) => (
            <div key={q.id}><p className="label mb-2">{q.text}</p><div className="flex flex-wrap gap-2">{q.options.map(([v, l]) => <button key={v} aria-pressed={indoor.answers[q.id] === v} onClick={() => answer(q.id, v)} className={`chip ${indoor.answers[q.id] === v ? 'chip-on' : ''}`}>{l}</button>)}</div></div>
          ))}
          <button className="btn-primary w-full" disabled={indoor.selected.length === 0} onClick={run}><ScanSearch size={16} />{indoor.assessed ? 'Update assessment' : 'Run home assessment'}</button>
        </Card>

        <div className="space-y-5 xl:col-span-7">
          {!indoor.assessed ? <EmptyState icon={ScanSearch} title="Your home map appears here" body="Pick what applies to your household, answer four quick questions, and VAYU will rank the likely sources room by room." /> : sources.length === 0 ? <EmptyState icon={Check} title="Nothing selected" body="Select at least one item to assess." /> : (
            <>
              <Card>
                <div className="grid gap-5 sm:grid-cols-5">
                  <div className="sm:col-span-3"><HomeMap sources={sources} resolved={indoor.resolved} active={active} onPick={(id) => { setActive(id); document.getElementById(`src-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} /></div>
                  <div className="flex flex-col justify-center sm:col-span-2">
                    <p className="text-xs text-slate-400">Indoor progress</p>
                    <p className="font-display text-4xl font-semibold text-white">{pct}<span className="text-lg text-slate-500">%</span></p>
                    <div className="mt-2 h-2 rounded-full bg-white/[0.07]"><motion.div className="h-full rounded-full bg-accent" animate={{ width: `${pct}%` }} /></div>
                    <p className="mt-2 text-xs text-slate-400">{sources.filter((s) => indoor.resolved.includes(s.id)).length} of {sources.length} sources resolved. High priority counts 3×, medium 2×, low 1×.</p>
                  </div>
                </div>
              </Card>
              <div className="space-y-3">
                {sources.map((s) => {
                  const r = indoor.resolved.includes(s.id);
                  return (
                    <motion.div id={`src-${s.id}`} layout key={s.id} className={`card relative overflow-hidden p-5 ${r ? 'opacity-60' : ''} ${active === s.id ? 'ring-1 ring-sky-glow/50' : ''}`}>
                      <span className="absolute inset-y-0 left-0 w-1" style={{ background: r ? '#5b9dff' : s.level.color }} />
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`text-base font-semibold text-white ${r ? 'line-through' : ''}`}>{s.label}</h3>
                        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: `${s.level.color}22`, color: s.level.color }}>{s.level.label} priority</span>
                        <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] capitalize text-slate-400">{ROOMS.find((x) => x.id === s.room).label}</span>
                      </div>
                      <div className="mt-3 space-y-2 text-sm text-slate-400">
                        <p><span className="font-medium text-slate-300">Why it matters:</span> {s.why}</p>
                        <p><span className="font-medium text-slate-300">Fix:</span> {s.solution}</p>
                        <p className="flex items-start gap-1.5"><Wallet size={14} className="mt-0.5 shrink-0" /><span><span className="font-medium text-slate-300">Cost:</span> {s.cost}</span></p>
                        <p className="flex items-start gap-1.5"><ArrowRightLeft size={14} className="mt-0.5 shrink-0" /><span><span className="font-medium text-slate-300">If that is not possible:</span> {s.alt}</span></p>
                        {s.notes.length > 0 && <p className="text-xs text-slate-500">{s.notes.join(' ')}</p>}
                      </div>
                      <button onClick={() => resolve(s.id)} className={`mt-4 ${r ? 'btn-ghost' : 'btn-primary'} !py-2`}><Check size={15} />{r ? 'Marked resolved (undo)' : 'Mark as resolved'}</button>
                    </motion.div>
                  );
                })}
              </div>
              <button className="text-xs text-sky-glow" onClick={() => navigate('missions')}>Earn XP for fixing these in Community Missions</button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
