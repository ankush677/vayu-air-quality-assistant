import { motion } from 'framer-motion';
import { aqiBand, fmtHour, toMin } from '../utils/aqi';

const T0 = 300, T1 = 1380, SPAN = T1 - T0;
const pct = (m) => Math.max(0, Math.min(100, ((m - T0) / SPAN) * 100));
const KIND_COLOR = { outdoorExercise: '#fb923c', outdoorLight: '#fbbf24', commute: '#3fd2ff', indoor: '#818cf8' };
const ROW_H = 46;

function assignRows(items) {
  const ends = []; const rows = {};
  [...items].sort((a, b) => toMin(a.time) - toMin(b.time)).forEach((it) => {
    const s = toMin(it.time);
    let r = ends.findIndex((e) => e <= s);
    if (r === -1) { r = ends.length; ends.push(0); }
    ends[r] = s + it.duration;
    rows[it.id] = r;
  });
  return { rows, count: Math.max(1, ends.length) };
}

function Lane({ title, subtitle, blocks, count, highlight, delayed, shown }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-2"><p className="text-sm font-semibold text-white">{title}</p><p className="text-xs text-slate-500">{subtitle}</p></div>
      <div className="relative rounded-xl border border-white/[0.06] bg-ink-900/70" style={{ height: count * ROW_H + 8 }}>
        {[...Array(19)].map((_, i) => <span key={i} className="absolute inset-y-0 w-px bg-white/[0.04]" style={{ left: `${(i / 18) * 100}%` }} />)}
        {blocks.map((b, i) => {
          const s = toMin(b.time);
          return (
            <motion.div key={b.id} title={`${b.title} · ${b.time} · ${b.duration} min`}
              initial={false} animate={{ left: `${pct(s)}%`, width: `${Math.max(pct(s + b.duration) - pct(s), 3.2)}%`, backgroundColor: `${KIND_COLOR[b.kind]}33`, borderColor: highlight && b.changed ? '#5b9dff' : KIND_COLOR[b.kind] }}
              transition={{ type: 'spring', stiffness: 80, damping: 15, delay: delayed && shown ? i * 0.16 : 0 }}
              className="absolute overflow-hidden rounded-lg border px-2 py-1" style={{ top: 4 + b.row * ROW_H, height: ROW_H - 6, boxShadow: highlight && b.changed ? '0 0 14px rgba(91,157,255,0.45)' : 'none' }}>
              <p className="truncate text-[11px] font-semibold leading-tight text-white">{b.title}</p>
              <p className="truncate text-[10px] leading-tight text-slate-300">{b.time}{b.badge ? ` · ${b.badge}` : ''}</p>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default function DayTrack({ original, optimized, changes, aqi24, shown, scanKey, running }) {
  const { rows, count } = assignRows(original);
  const changed = new Set(changes.filter((c) => !c.info).map((c) => c.id));
  const optMap = new Map(optimized.map((o) => [o.id, o]));
  const origBlocks = original.map((o) => ({ ...o, row: rows[o.id] }));
  const optBlocks = original.map((o) => {
    const n = shown ? optMap.get(o.id) || o : o;
    const badge = shown && changed.has(o.id) ? (n.switchedIndoor ? 'indoors' : n.switchedMode ? 'metro' : n.moved ? 'moved' : n.mitigation < 1 ? 'N95' : n.ventilated ? 'vented' : '') : '';
    return { ...n, id: o.id, row: rows[o.id], changed: shown && changed.has(o.id), badge };
  });
  return (
    <div className="overflow-x-auto pb-1">
      <div className="relative min-w-[820px] space-y-4">
        <div>
          <p className="mb-1.5 text-xs text-slate-500">Hourly forecast AQI today</p>
          <div className="flex overflow-hidden rounded-lg">
            {[...Array(18)].map((_, i) => { const h = 5 + i; const v = aqi24[h]; const b = aqiBand(v); return <div key={h} className="flex-1 py-1.5 text-center" style={{ background: `${b.color}30` }} title={`${fmtHour(h)}: AQI ${v == null ? '--' : Math.round(v)}`}><p className="text-[10px] font-semibold" style={{ color: b.color }}>{v == null ? '--' : Math.round(v)}</p><p className="text-[9px] text-slate-500">{h % 12 || 12}{h < 12 ? 'a' : 'p'}</p></div>; })}
          </div>
        </div>
        <Lane title="Original day" subtitle="Your normal routine" blocks={origBlocks} count={count} />
        <Lane title="Optimised day" subtitle="Pollution-aware version" blocks={optBlocks} count={count} highlight delayed shown={shown} />
        {running && <motion.div key={scanKey} className="pointer-events-none absolute bottom-0 top-8 w-0.5 bg-accent" style={{ boxShadow: '0 0 18px 4px rgba(91,157,255,0.55)' }} initial={{ left: '0%', opacity: 1 }} animate={{ left: '100%', opacity: [1, 1, 0] }} transition={{ duration: 2.8, ease: 'easeInOut' }} />}
      </div>
    </div>
  );
}
