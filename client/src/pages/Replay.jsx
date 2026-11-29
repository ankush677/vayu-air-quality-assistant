import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Rewind, Play, Plus, Trash2, RotateCcw, ChevronDown, Info } from 'lucide-react';
import { Card, CardTitle, AnimatedNumber, DataBanner, PageHeader, DemoTag } from '../components/ui';
import DayTrack from '../components/DayTrack';
import { useApp } from '../context/AppContext';
import { todayAqi24 } from '../utils/forecast';
import { ASSUMPTIONS, EXAMPLE_ROUTINE, KINDS, SOURCES, TRANSPORT, optimise, summarise } from '../utils/replay';
import { toMin } from '../utils/aqi';

function Metric({ label, orig, opt, shown, unit = '', better = 'lower', decimals = 0, note }) {
  const v = shown ? opt : orig;
  const diff = opt - orig;
  const good = better === 'lower' ? diff < -0.5 : diff > 0.5;
  const bad = better === 'lower' ? diff > 0.5 : diff < -0.5;
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-semibold text-white"><AnimatedNumber value={v} decimals={decimals} /><span className="ml-1 text-xs font-normal text-slate-500">{unit}</span></p>
      <p className={`mt-1 text-[11px] ${shown ? (good ? 'text-accent' : bad ? 'text-orange-300' : 'text-slate-500') : 'text-slate-500'}`}>{shown ? `${diff > 0 ? '+' : ''}${diff.toFixed(decimals)}${unit} vs original` : 'original routine'}</p>
      {note && <p className="mt-0.5 text-[10px] text-slate-500">{note}</p>}
    </div>
  );
}

function Row({ it, onChange, onRemove }) {
  const set = (p) => onChange({ ...it, ...p });
  const toggleSrc = (s) => set({ sources: it.sources.includes(s) ? it.sources.filter((x) => x !== s) : [...it.sources, s] });
  const flex = (k, label) => <button type="button" aria-pressed={it.flex[k]} onClick={() => set({ flex: { ...it.flex, [k]: !it.flex[k] } })} className={`chip ${it.flex[k] ? 'chip-on' : ''}`}>{label}</button>;
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3.5">
      <div className="grid grid-cols-12 gap-2">
        <input type="time" className="input col-span-5 sm:col-span-3" value={it.time} onChange={(e) => set({ time: e.target.value })} aria-label="Start time" />
        <input className="input col-span-7 sm:col-span-5" value={it.title} onChange={(e) => set({ title: e.target.value })} aria-label="Activity name" placeholder="Activity" />
        <select className="input col-span-6 sm:col-span-4" value={it.kind} onChange={(e) => set({ kind: e.target.value, sources: e.target.value === 'indoor' ? it.sources : [] })} aria-label="Type">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        {it.kind === 'commute' && <select className="input col-span-6 sm:col-span-5" value={it.transport} onChange={(e) => set({ transport: e.target.value })} aria-label="Transport">{Object.entries(TRANSPORT).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
        <div className={`relative ${it.kind === 'commute' ? 'col-span-4 sm:col-span-4' : 'col-span-8 sm:col-span-4'}`}><input type="number" min="5" max="600" step="5" className="input !pr-10" value={it.duration} onChange={(e) => set({ duration: Math.max(5, Number(e.target.value) || 5) })} aria-label="Duration in minutes" /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">min</span></div>
        <button className="btn-ghost col-span-2 !px-2 sm:col-span-1 sm:ml-auto" onClick={onRemove} aria-label="Remove activity"><Trash2 size={15} /></button>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {it.kind === 'indoor' && Object.entries(SOURCES).map(([k, v]) => <button type="button" key={k} aria-pressed={it.sources.includes(k)} onClick={() => toggleSrc(k)} className={`chip ${it.sources.includes(k) ? '!border-orange-400/50 !bg-orange-400/15 !text-orange-300' : ''}`}>{v.label}</button>)}
        {(it.kind === 'outdoorExercise' || it.kind === 'outdoorLight') && <>{flex('time', 'Can move time')}{flex('indoor', 'Can go indoors')}</>}
        {it.kind === 'commute' && <>{flex('time', 'Can shift ±90 min')}{flex('mode', 'Can switch to metro')}</>}
      </div>
    </div>
  );
}

export default function Replay() {
  const { air, routine, setRoutine, routineBudget, setRoutineBudget, setStats, stats, toast } = useApp();
  const aqi24 = useMemo(() => todayAqi24(air.data), [air.data]);
  const hasData = aqi24.some((v) => v !== null);
  const sorted = useMemo(() => [...routine].sort((a, b) => toMin(a.time) - toMin(b.time)), [routine]);
  const result = useMemo(() => (hasData ? optimise(sorted, aqi24, routineBudget) : null), [sorted, aqi24, routineBudget, hasData]);
  const orig = useMemo(() => (hasData ? summarise(sorted, aqi24, 0) : null), [sorted, aqi24, hasData]);
  const opt = useMemo(() => (result ? summarise(result.items, aqi24, result.spent) : null), [result, aqi24]);

  const [shown, setShown] = useState(true);
  const [running, setRunning] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const [showAssume, setShowAssume] = useState(false);
  const timers = useRef([]);

  function replay() {
    if (running || !result) return;
    timers.current.forEach(clearTimeout);
    setRunning(true); setShown(false); setScanKey((k) => k + 1);
    timers.current = [setTimeout(() => setShown(true), 1300), setTimeout(() => setRunning(false), 3000)];
    setStats({ ...stats, replays: (stats.replays || 0) + 1 });
    toast('Replaying your day', `${result.actionsChanged} change${result.actionsChanged === 1 ? '' : 's'} found.`);
  }
  const update = (id, next) => setRoutine(routine.map((r) => (r.id === id ? next : r)));
  const add = () => setRoutine([...routine, { id: `r${Date.now()}`, time: '12:00', title: 'New activity', kind: 'outdoorLight', transport: 'walk', duration: 30, sources: [], flex: { time: true, mode: false, indoor: true } }]);

  const reiPct = orig && orig.rei > 0 ? Math.round(((opt.rei - orig.rei) / orig.rei) * 100) : 0;

  return (
    <>
      <PageHeader title="Replay my day" subtitle="Build your normal routine, then watch VAYU rework it around today's forecast, your constraints and your budget.">
        <button onClick={replay} disabled={running || !result} className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-2xl bg-accent px-6 py-3 font-display text-sm font-semibold text-ink-950 shadow-[0_0_30px_-4px_rgba(91,157,255,0.6)] transition hover:brightness-110 disabled:opacity-60">
          <motion.span animate={running ? { rotate: -360 } : { rotate: 0 }} transition={{ duration: 1.3, repeat: running ? Infinity : 0, ease: 'linear' }}><Rewind size={18} /></motion.span>
          {running ? 'Replaying…' : 'Replay my day'}
        </button>
      </PageHeader>
      <DataBanner />
      {!hasData ? <Card>Air-quality forecast is not available yet.</Card> : (
        <div className="space-y-5">
          <Card>
            <CardTitle icon={Play} title="Original vs optimised day" right={air.data.source !== 'live' && <DemoTag>{air.data.source === 'demo' ? 'Sample forecast' : 'Cached forecast'}</DemoTag>} />
            <DayTrack original={sorted} optimized={result.items} changes={result.changes} aqi24={aqi24} shown={shown} scanKey={scanKey} running={running} />
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-slate-400">
              {[['#fb923c', 'Outdoor exercise'], ['#fbbf24', 'Outdoor light'], ['#3fd2ff', 'Commute'], ['#818cf8', 'Indoor'], ['#5b9dff', 'Changed by VAYU']].map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>)}
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            <Metric label="Outdoor / open-air time" orig={orig.outdoorMin} opt={opt.outdoorMin} shown={shown} unit=" min" />
            <Metric label="Time in elevated conditions" orig={orig.elevatedMin} opt={opt.elevatedMin} shown={shown} unit=" min" note="Open-air at AQI > 100 or unvented smoke" />
            <Metric label="Relative exposure index" orig={orig.rei} opt={opt.rei} shown={shown} note={shown && orig.rei > 0 ? `${reiPct > 0 ? '+' : ''}${reiPct}% proxy change` : 'proxy, not a dose'} />
            <Metric label="Transport CO₂ (rough)" orig={orig.co2} opt={opt.co2} shown={shown} unit=" g" />
            <Metric label="Extra cost" orig={0} opt={opt.cost} shown={shown} unit="" note="₹, one-time items counted once" />
            <Metric label="Total time" orig={orig.totalMin} opt={opt.totalMin} shown={shown} unit=" min" better="lower" />
            <Metric label="Actions changed" orig={0} opt={result.actionsChanged} shown={shown} better="higher" />
          </div>
          <p className="flex items-start gap-2 rounded-xl bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-slate-400"><Info size={14} className="mt-0.5 shrink-0 text-sky-glow" />The exposure index is a transparent proxy: hours × forecast AQI × environment and exertion factors. It is not a measured or clinical inhaled dose, and VAYU does not claim specific health benefits from it. Open the assumptions below to see every coefficient.</p>

          <div className="grid gap-5 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardTitle title="Your routine" right={<div className="flex gap-2"><button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => { setRoutine(EXAMPLE_ROUTINE); toast('Example routine loaded'); }}><RotateCcw size={13} />Example</button><button className="btn-sky !px-3 !py-1.5 text-xs" onClick={add}><Plus size={13} />Add activity</button></div>} />
              <label className="mb-4 flex flex-wrap items-center gap-3 text-sm text-slate-300">Extra budget available today (₹)
                <input type="number" min="0" className="input !w-28" value={routineBudget} onChange={(e) => setRoutineBudget(Math.max(0, Number(e.target.value) || 0))} /></label>
              <div className="space-y-2.5">{sorted.map((it) => <Row key={it.id} it={it} onChange={(n) => update(it.id, n)} onRemove={() => setRoutine(routine.filter((r) => r.id !== it.id))} />)}
                {routine.length === 0 && <p className="py-8 text-center text-sm text-slate-400">No activities yet. Add one to start the simulation.</p>}</div>
            </Card>
            <Card className="xl:col-span-5">
              <CardTitle title="What changed and why" />
              {result.changes.length === 0 ? <p className="text-sm text-slate-400">No changes were needed. Forecast air quality is acceptable for this routine, or your constraints leave nothing to adjust.</p> : (
                <ul className="space-y-2.5">{result.changes.map((c, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className={`rounded-xl border p-3.5 ${c.info ? 'border-orange-400/20 bg-orange-400/5' : 'border-accent/20 bg-accent/[0.04]'}`}>
                    <div className="flex flex-wrap items-center gap-2"><span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${c.info ? 'bg-orange-400/15 text-orange-300' : 'bg-accent/15 text-accent'}`}>{c.type}</span><span className="text-sm font-semibold text-white">{c.title}</span>{c.cost > 0 && <span className="ml-auto text-xs text-slate-400">₹{c.cost}</span>}</div>
                    <p className="mt-1.5 text-xs text-slate-300">{c.detail}</p><p className="mt-1 text-xs text-slate-400">{c.reason}</p>
                  </motion.li>))}</ul>)}
            </Card>
          </div>

          <Card>
            <button className="flex w-full items-center justify-between text-sm font-semibold text-white" onClick={() => setShowAssume((s) => !s)}>Assumptions and limitations<ChevronDown size={16} className={`transition ${showAssume ? 'rotate-180' : ''}`} /></button>
            <AnimatePresence>{showAssume && <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="mt-3 list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-400">{ASSUMPTIONS.map((a) => <li key={a}>{a}</li>)}</div></motion.ul>}</AnimatePresence>
          </Card>
        </div>
      )}
    </>
  );
}
