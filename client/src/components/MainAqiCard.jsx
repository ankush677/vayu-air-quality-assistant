import { Clock, MapPin, Wind, Gauge, FlaskConical } from 'lucide-react';
import { Card, SourceBadge, Skeleton } from './ui';
import AqiGauge from './AqiGauge';
import { aqiBand, healthGuidance } from '../utils/aqi';
import { useApp } from '../context/AppContext';

const Stat = ({ icon: Icon, label, value, unit }) => (
  <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3.5">
    <p className="flex items-center gap-1.5 text-xs text-slate-400"><Icon size={13} />{label}</p>
    <p className="mt-1.5 font-display text-xl font-semibold text-white">{value ?? '--'}<span className="ml-1 text-xs font-normal text-slate-500">{unit}</span></p>
  </div>
);

export default function MainAqiCard() {
  const { air, location, prefs } = useApp();
  if (air.status === 'loading' && !air.data) return <Card className="h-full"><Skeleton className="mx-auto h-52 w-52 !rounded-full" /><Skeleton className="mt-5 h-16 w-full" /></Card>;
  const d = air.data;
  const band = aqiBand(d.current.aqi);
  const guide = healthGuidance(d.current.aqi, prefs.sensitive);
  const round = (n) => (n == null ? null : Math.round(n));
  return (
    <Card className="relative h-full overflow-hidden">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl" style={{ background: band.color, opacity: 0.12 }} />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-slate-400">Air quality right now</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-display text-lg font-semibold text-white"><MapPin size={15} className="text-sky-glow" />{location.name}</p>
        </div>
        <SourceBadge source={d.source} />
      </div>
      <div className="relative mt-3"><AqiGauge value={d.current.aqi} /></div>
      <div className="relative mt-2 grid grid-cols-3 gap-2.5">
        <Stat icon={Wind} label="PM2.5" value={round(d.current.pm25)} unit="µg/m³" />
        <Stat icon={Wind} label="PM10" value={round(d.current.pm10)} unit="µg/m³" />
        <Stat icon={Gauge} label="Dominant" value={d.current.dominant?.label} />
      </div>
      <div className="relative mt-4 rounded-xl border-l-2 bg-white/[0.03] px-4 py-3" style={{ borderColor: band.color }}>
        <p className="text-sm font-medium text-white">{guide.headline}</p>
        <ul className="mt-1.5 space-y-1 text-xs text-slate-400">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
      <p className="relative mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
        {d.source === 'demo' ? <FlaskConical size={12} /> : <Clock size={12} />}
        {d.source === 'demo' ? 'Sample data generated for demonstration' : `Data time ${d.current.time.replace('T', ' ')} local · fetched ${new Date(d.fetchedAt).toLocaleTimeString()}`}
      </p>
    </Card>
  );
}
