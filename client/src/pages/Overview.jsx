import GlobeHero from '../components/GlobeHero';
import PollutionMap from '../components/PollutionMap';
import ForecastChart from '../components/ForecastChart';
import WeatherCard from '../components/WeatherCard';
import InsightCards from '../components/InsightCards';
import ActionScore from '../components/ActionScore';
import { DataBanner } from '../components/ui';
import { useApp } from '../context/AppContext';
import { RefreshCw } from 'lucide-react';

export default function Overview() {
  const { refresh, air } = useApp();
  return (
    <div className="space-y-4">
      <DataBanner />
      <GlobeHero />
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7"><ForecastChart /><WeatherCard /></div>
        <div className="xl:col-span-5"><PollutionMap /></div>
      </div>
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3"><p className="eyebrow">Daily intelligence</p>
          <button className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-white" onClick={() => refresh()} disabled={air.status === 'loading'}><RefreshCw size={12} className={air.status === 'loading' ? 'animate-spin' : ''} />Refresh data</button></div>
        <div className="grid xl:grid-cols-[1fr_260px] xl:divide-x xl:divide-white/[0.07]"><InsightCards /><ActionScore /></div>
      </section>
    </div>
  );
}
