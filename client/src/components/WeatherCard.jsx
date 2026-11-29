import { Droplets, Wind } from 'lucide-react';
import { Skeleton } from './ui';
import { useApp } from '../context/AppContext';
import { weatherInfo } from '../utils/aqi';
import { nextHours } from '../utils/forecast';

export default function WeatherCard() {
  const { air } = useApp();
  if (!air.data) return <section className="panel p-4"><Skeleton className="h-16 w-full" /></section>;
  const w = air.data.weather; const { Icon, label } = weatherInfo(w.code);
  const next = nextHours(air.data, 24).filter((_, i) => i > 0 && i % 3 === 0).slice(0, 6);
  return (
    <section className="panel flex flex-wrap items-center gap-x-8 gap-y-4 p-4">
      <div className="flex items-center gap-3.5"><Icon size={34} strokeWidth={1.2} className="text-sky-glow" />
        <div><p className="num text-[32px] font-light leading-none text-white">{w.temp == null ? '--' : Math.round(w.temp)}<span className="text-base text-slate-500">°C</span></p><p className="mt-1 text-[11px] text-slate-400">{label}{air.data.source === 'demo' ? ' · sample' : ''}</p></div></div>
      <div className="flex gap-6 text-xs">
        <div><p className="eyebrow flex items-center gap-1"><Droplets size={11} />Humidity</p><p className="num mt-1 text-sm font-semibold text-white">{w.humidity == null ? '--' : `${Math.round(w.humidity)}%`}</p></div>
        <div><p className="eyebrow flex items-center gap-1"><Wind size={11} />Wind</p><p className="num mt-1 text-sm font-semibold text-white">{w.wind == null ? '--' : `${Math.round(w.wind)} km/h`}</p></div>
      </div>
      <div className="ml-auto flex gap-4 border-l border-white/[0.07] pl-5">
        {next.map((r) => <div key={r.time} className="text-center"><p className="num text-[10px] text-slate-500">{r.label}</p><p className="num mt-1 text-xs font-semibold text-white">{r.temp == null ? '--' : `${Math.round(r.temp)}°`}</p>{r.precip > 0 && <p className="text-[9px] text-sky-glow">{r.precip}%</p>}</div>)}
      </div>
    </section>
  );
}
