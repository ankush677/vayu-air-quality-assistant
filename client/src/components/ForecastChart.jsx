import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts';
import { Skeleton } from './ui';
import { useApp } from '../context/AppContext';
import { aqiBand, fmtHour } from '../utils/aqi';
import { bestWindow, nextHours, peakHour, windowInfo } from '../utils/forecast';

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload; const b = aqiBand(r.aqi);
  return (
    <div className="rounded-lg border border-white/15 bg-ink-900/95 px-3 py-2 text-[11px] shadow-xl backdrop-blur">
      <p className="num font-semibold text-white">{r.full}</p>
      <p className="num" style={{ color: b.color }}>AQI {r.aqi == null ? '--' : Math.round(r.aqi)} · {b.label}</p>
      <p className="num text-slate-400">PM2.5 {r.pm25 == null ? '--' : Math.round(r.pm25)} µg/m³</p>
    </div>
  );
}

export default function ForecastChart() {
  const { air } = useApp();
  const [metric, setMetric] = useState('aqi');
  const [range, setRange] = useState(24);
  const rows = useMemo(() => {
    if (!air.data) return [];
    const c = air.data.current;
    const day0 = air.data.current.time.slice(0, 10);
    return nextHours(air.data, range).map((r, i) => ({
      ...r,
      // the first point is the headline reading, so the chart and the hero always agree
      ...(i === 0 && c.aqi != null ? { aqi: c.aqi, pm25: c.pm25 ?? r.pm25, pm10: c.pm10 ?? r.pm10 } : {}),
      label: i === 0 ? 'Now' : r.label,
      full: i === 0 ? 'Now' : `${r.time.slice(0, 10) === day0 ? '' : 'Tomorrow '}${r.label}`,
    }));
  }, [air.data, range]);
  const tickOf = useMemo(() => Object.fromEntries(rows.map((r) => [r.time, r.label])), [rows]);
  const bw = useMemo(() => bestWindow(rows.map((r) => ({ ...r, label: fmtHour(r.hour) })), 2), [rows]);
  if (!air.data) return <section className="panel p-5"><Skeleton className="h-64 w-full" /></section>;
  const bwIdx = bw ? rows.findIndex((r) => r.time === bw.startTime) : -1;
  const peak = peakHour(rows);
  const wi = windowInfo(bw);
  const color = aqiBand(air.data.current.aqi).color;
  const Seg = ({ items, value, set }) => <div className="flex rounded-lg border border-white/10 p-0.5 text-[11px]">{items.map(([k, l]) => <button key={k} onClick={() => set(k)} className={`rounded-md px-2.5 py-1 font-semibold transition ${value === k ? 'bg-white/10 text-white' : 'text-slate-500 hover:text-slate-300'}`}>{l}</button>)}</div>;
  const dot = ({ cx, cy, payload }) => { if (metric !== 'aqi' || payload.aqi == null || cx == null) return null; const b = aqiBand(payload.aqi); return <circle key={payload.time} cx={cx} cy={cy} r={2.4} fill={b.color} stroke="#04070f" strokeWidth={1} />; };
  return (
    <section className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="eyebrow">Forecast</p><p className="mt-1 text-sm font-semibold text-white">{metric === 'aqi' ? 'US AQI' : 'PM2.5'} · next {range} hours</p></div>
        <div className="flex gap-2"><Seg items={[['aqi', 'AQI'], ['pm25', 'PM2.5']]} value={metric} set={setMetric} /><Seg items={[[24, '24h'], [48, '48h']]} value={range} set={setRange} /></div>
      </div>
      <div className="mt-4 h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
            <defs><linearGradient id="fc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={0.28} /><stop offset="1" stopColor={color} stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="rgba(148,176,224,0.07)" vertical={false} />
            <XAxis dataKey="time" tickFormatter={(t) => tickOf[t] ?? ''} tick={{ fill: '#5d6b86', fontSize: 10 }} tickLine={false} axisLine={{ stroke: 'rgba(148,176,224,0.12)' }} interval={range === 24 ? 2 : 5} />
            <YAxis tick={{ fill: '#5d6b86', fontSize: 10 }} tickLine={false} axisLine={false} width={34} />
            <Tooltip content={<Tip />} cursor={{ stroke: 'rgba(148,176,224,0.3)', strokeDasharray: '3 3' }} />
            {metric === 'aqi' && <ReferenceLine y={100} stroke="#fb923c" strokeOpacity={0.5} strokeDasharray="2 5" />}
            {bw && bwIdx >= 0 && <ReferenceArea x1={rows[bwIdx].time} x2={rows[Math.min(bwIdx + 1, rows.length - 1)].time} fill="#5b9dff" fillOpacity={0.12} stroke="#5b9dff" strokeOpacity={0.35} />}
            <ReferenceLine x={rows[0]?.time} stroke="#3fd2ff" strokeOpacity={0.7} label={{ value: 'NOW', fill: '#3fd2ff', fontSize: 9, position: 'insideTopLeft' }} />
            <Area type="monotone" dataKey={metric} stroke={color} strokeWidth={1.6} fill="url(#fc)" animationDuration={1000} dot={dot} activeDot={{ r: 4, fill: '#fff', stroke: color }} connectNulls />
            {peak && metric === 'aqi' && <ReferenceDot x={peak.time} y={peak.aqi} r={4} fill="none" stroke="#fff" strokeOpacity={0.8} />}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500">
        <span>{air.data.source === 'live' ? 'Open-Meteo CAMS forecast' : <b className="text-orange-300">{air.data.source === 'demo' ? 'Sample forecast' : 'Cached forecast'}</b>}</span>
        {bw && wi && <span><span className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-accent/60" />{wi.title}: <b className="text-slate-300">{wi.text}</b> (AQI ~{Math.round(bw.avgAqi)})</span>}
        {wi?.unhealthy && <span className="text-orange-300/90">{wi.note}</span>}
        {peak && metric === 'aqi' && <span>Peak: <b className="text-slate-300">{fmtHour(peak.hour)}</b> (AQI {Math.round(peak.aqi)})</span>}
      </div>
    </section>
  );
}
