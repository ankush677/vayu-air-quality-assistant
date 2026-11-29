import { useEffect, useRef, useState } from 'react';
import { Bell, Search, MapPin, Crosshair, Loader2 } from 'lucide-react';
import { Logo } from './ui';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { searchCities } from '../services/airQuality';
import { aqiBand } from '../utils/aqi';
import { buildInsights } from '../utils/insights';

export default function Header() {
  const { location, selectLocation, useMyLocation, prefs, navigate, air } = useApp();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const [bell, setBell] = useState(false);
  const wrap = useRef(null);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    setBusy(true);
    const t = setTimeout(() => searchCities(q).then((r) => { setResults(r); setOpenSearch(true); }).catch(() => setResults([])).finally(() => setBusy(false)), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const h = (e) => { if (wrap.current && !wrap.current.contains(e.target)) { setOpenSearch(false); setBell(false); } };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const hr = new Date().getHours();
  const greeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const alerts = [];
  if (air.data) {
    const a = air.data.current.aqi;
    if (a !== null && a >= prefs.alertThreshold) alerts.push({ t: `AQI ${Math.round(a)} in ${location.name}`, b: `${aqiBand(a).label}: ${aqiBand(a).short}`, c: aqiBand(a).color });
    const ins = buildInsights(air.data, prefs.sensitive);
    if (ins.windowInfo) alerts.push({ t: `${ins.windowInfo.title}: ${ins.windowInfo.text}`, b: `Forecast average AQI about ${Math.round(ins.bestWindow.avgAqi)}.${ins.windowInfo.unhealthy ? ' Still unhealthy: take precautions.' : ''}`, c: ins.windowInfo.unhealthy ? '#fb923c' : '#5b9dff' });
    if (air.data.source !== 'live') alerts.push({ t: air.data.source === 'demo' ? 'Showing sample data' : 'Showing cached data', b: 'Live readings could not be loaded.', c: '#fb923c' });
  }

  return (
    <header className="sticky top-0 z-20 bg-gradient-to-b from-ink-900 via-ink-900/85 to-transparent backdrop-blur-[2px]">
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-4 gap-y-3 px-3 py-3 sm:px-5 lg:px-7" ref={wrap}>
        <span className="lg:hidden"><Logo size={30} /></span>
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate text-sm font-semibold text-white">{greeting}, {prefs.name}</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-slate-400"><MapPin size={12} className="shrink-0 text-sky-glow" />{location.name}{location.region ? `, ${location.region}` : ''}{location.kind === 'default' && <span className="rounded bg-white/5 px-1.5 text-[10px]">default city</span>} · {date}</p>
        </div>
        <div className="relative order-last w-full sm:order-none sm:w-80">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input !rounded-full !bg-white/[0.04] !pl-9 !pr-20" placeholder="Search a city" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => results.length && setOpenSearch(true)} aria-label="Search location" />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {busy && <Loader2 size={14} className="animate-spin text-slate-500" />}
            <button onClick={useMyLocation} title="Use my location" aria-label="Use my location" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-sky-glow"><Crosshair size={15} /></button>
          </div>
          <AnimatePresence>
            {openSearch && q.trim().length >= 2 && (
              <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-white/10 bg-ink-800 shadow-2xl">
                {results.length === 0 && !busy && <li className="px-4 py-3 text-sm text-slate-400">No cities found. Check the spelling.</li>}
                {results.map((r) => (
                  <li key={`${r.lat}${r.lon}`}><button className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-white/5" onClick={() => { selectLocation(r, 'search'); setQ(''); setOpenSearch(false); }}>
                    <MapPin size={14} className="text-sky-glow" /><span className="text-white">{r.name}</span><span className="truncate text-xs text-slate-500">{r.region}</span></button></li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        <div className="relative">
          <button onClick={() => setBell((b) => !b)} className="relative rounded-xl border border-white/10 p-2.5 text-slate-300 hover:bg-white/5" aria-label="Notifications">
            <Bell size={17} />{alerts.length > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-orange-400" />}
          </button>
          <AnimatePresence>
            {bell && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-white/10 bg-ink-800 p-2 shadow-2xl">
                {alerts.length === 0 && <p className="px-3 py-4 text-sm text-slate-400">No alerts right now.</p>}
                {alerts.map((a, i) => (
                  <div key={i} className="flex gap-3 rounded-lg px-3 py-2.5 hover:bg-white/5"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: a.c }} /><div><p className="text-sm font-medium text-white">{a.t}</p><p className="text-xs text-slate-400">{a.b}</p></div></div>
                ))}
                <button className="mt-1 w-full rounded-lg px-3 py-2 text-left text-xs text-sky-glow hover:bg-white/5" onClick={() => { navigate('settings'); setBell(false); }}>Change alert threshold</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <button onClick={() => navigate('settings')} className="flex items-center gap-2.5 rounded-xl border border-white/10 py-1.5 pl-1.5 pr-3 hover:bg-white/5" aria-label="Profile and settings">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-sky-glow to-accent text-xs font-bold text-ink-950">{(prefs.name || 'G').slice(0, 1).toUpperCase()}</span>
          <span className="hidden text-sm font-medium text-white sm:block">{prefs.name}</span>
        </button>
      </div>
    </header>
  );
}
