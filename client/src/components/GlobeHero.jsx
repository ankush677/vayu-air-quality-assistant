import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Minus, LocateFixed, ArrowUpRight, MapPin, Wind, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AQI_BANDS, GAUGE_MAX, aqiBand, weatherInfo } from '../utils/aqi';
import { SourceBadge, AnimatedNumber } from './ui';
import { bestWindow, nextHours, windowInfo } from '../utils/forecast';

const GlobeScene = lazy(() => import('./GlobeScene'));

/** Checks for WebGL at render time and releases the test context straight away (a leaked probe context
 *  can make later checks fail after reloads). */
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

/** Shown when WebGL is unavailable or the 3D globe crashes. Looks like Earth and explains how to get the 3D globe back. */
function FallbackGlobe({ band, size, onRetry }) {
  const d = Math.max(220, Math.min(size, 480));
  return (
    <div className="relative grid place-items-center" style={{ width: '100%', height: '100%' }}>
      <div className="relative" style={{ width: d, height: d }}>
        <div className="absolute inset-0 rounded-full" style={{ boxShadow: '0 0 90px 12px rgba(63,140,255,0.35)' }} />
        <div className="absolute inset-0 overflow-hidden rounded-full" style={{ backgroundImage: "url('/textures/earth-night.jpg')", backgroundSize: '220% 100%', animation: 'earthSlide 160s linear infinite', filter: 'brightness(1.25) saturate(1.2)' }} />
        <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle at 30% 28%, rgba(60,120,255,0.28), transparent 55%), radial-gradient(circle at 70% 75%, rgba(0,0,0,0.75), transparent 62%)', boxShadow: 'inset 0 0 40px rgba(63,140,255,0.35)' }} />
      </div>
      <div className="absolute left-1/2 top-10 z-20 flex w-[min(92%,420px)] -translate-x-1/2 items-center gap-3 rounded-xl border border-white/10 bg-ink-900/85 px-3.5 py-2.5 text-[11px] text-slate-400 backdrop-blur">
        <p className="flex-1 leading-snug">3D globe unavailable. Turn on <b className="text-slate-200">hardware acceleration</b> in your browser settings, then retry.</p>
        <button onClick={onRetry} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/10"><RefreshCw size={12} />Retry</button>
      </div>
    </div>
  );
}

/** Catches WebGL / three.js crashes so the hero never goes blank. */
class GlobeBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.warn('VAYU globe failed, showing fallback:', err); }
  render() { return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children; }
}

const Stat = ({ label, value, unit }) => (
  <div><p className="eyebrow">{label}</p><p className="num mt-1 text-[17px] font-semibold text-white">{value ?? '--'}{unit && <span className="ml-0.5 text-[10px] font-normal text-slate-500">{unit}</span>}</p></div>
);

const WHO_PM25_24H = 15; // µg/m³, WHO 2021 24-hour air-quality guideline

/** Severity = how far the current reading is above reference levels. Not a probability of harm. */
function severityInfo(data, band) {
  const pm = data.current.pm25;
  const tier = AQI_BANDS.findIndex((b) => b.key === band.key) + 1;
  const drivers = [];
  if (data.weather.wind != null && data.weather.wind < 8) drivers.push('low wind is holding pollutants near the ground');
  if (data.weather.humidity != null && data.weather.humidity > 80) drivers.push('high humidity');
  if ([45, 48].includes(data.weather.code)) drivers.push('fog');
  return { tier: tier > 0 ? tier : null, ratio: pm == null ? null : pm / WHO_PM25_24H, weather: drivers.length ? `Weather context: ${drivers.join(', ')}.` : 'Weather context: nothing unusual right now.' };
}

export default function GlobeHero() {
  const { air, location, selectLocation, cities, citiesMeta, navigate } = useApp();
  const d = air.data;
  const stage = useRef(null);
  const scene = useRef(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [tries, setTries] = useState(0);
  const [gl, setGl] = useState(() => hasWebGL());
  const retry = () => { setGl(hasWebGL()); setTries((t) => t + 1); };

  useEffect(() => {
    if (!stage.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(stage.current);
    return () => ro.disconnect();
  }, []);

  const loading = !d;
  const band = aqiBand(d?.current.aqi ?? null);
  const sev = d ? severityInfo(d, band) : null;
  const refreshing = air.status === 'loading' && !!d;
  const rows = d ? nextHours(d, 24) : [];
  const bw = d ? bestWindow(rows, 2) : null;
  const wi = windowInfo(bw);
  const wx = d ? weatherInfo(d.weather.code) : null;
  const now = d ? new Date(d.current.time) : new Date();
  const stamp = d ? now.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const fetched = d ? new Date(d.fetchedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '';
  const round = (n) => (n == null ? null : Math.round(n));
  const pos = d?.current.aqi == null ? 0 : Math.min(100, (d.current.aqi / GAUGE_MAX) * 100);

  return (
    <section className="hero-stage relative overflow-hidden rounded-[22px] border border-white/[0.08] shadow-panel">
      <div className="hero-stars pointer-events-none absolute inset-0" />
      {refreshing && <div className="loadbar" aria-hidden="true" />}

      {/* Globe stage */}
      <div ref={stage} className="relative h-[400px] sm:h-[540px] xl:absolute xl:inset-y-0 xl:left-[16%] xl:right-0 xl:h-auto">
        {gl && size.w > 0 ? (
          <GlobeBoundary key={tries} fallback={(reset) => <FallbackGlobe band={band} size={Math.min(size.w, size.h)} onRetry={() => { reset(); retry(); }} />}>
            <Suspense fallback={<div className="grid h-full place-items-center"><div className="h-40 w-40 animate-pulse rounded-full bg-blue-500/10 blur-xl" /></div>}>
              <motion.div className="h-full w-full" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease: 'easeOut' }}>
                <GlobeScene ref={scene} width={size.w} height={size.h} altitude={size.w < 600 ? 2.15 : size.w < 1000 ? 1.7 : 1.55} selected={location} data={d} cities={cities} citiesStale={citiesMeta.stale} onSelect={selectLocation} />
              </motion.div>
            </Suspense>
          </GlobeBoundary>
        ) : <FallbackGlobe band={band} size={Math.min(size.w, size.h)} onRetry={retry} />}
        <p className="pointer-events-none absolute left-1/2 top-4 hidden -translate-x-1/2 whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-slate-600 xl:block">Drag to rotate · scroll to zoom · click to pick a point</p>
      </div>

      {/* Left overlay: title + statistics */}
      <div className="relative z-10 grid gap-3.5 p-4 sm:grid-cols-2 sm:p-6 xl:flex xl:min-h-[700px] xl:w-[340px] xl:flex-col xl:pb-24">
        <div className="sm:col-span-2 xl:col-span-1">
          <h1 className="text-[34px] font-light leading-[1.05] tracking-tight text-white sm:text-[40px]">Air Quality <span className="text-slate-400">Index</span></h1>
          <p className="num mt-2.5 text-xs text-slate-400">{loading ? '—' : <>{stamp} <span className="text-slate-500">· local time{d.source === 'demo' ? '' : ` · fetched ${fetched}`}</span></>}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300"><MapPin size={12} className="text-sky-glow" />Local <span className="text-slate-600">→</span> {location.name}{location.region ? `, ${location.region}` : ''}{d && <SourceBadge source={d.source} />}</p>
        </div>

        <div className="panel p-4 sm:col-span-1">
          <p className="eyebrow">Main statistics</p>
          {loading ? <div className="skeleton mt-3 h-24" /> : (
            <>
              <div className="mt-3 flex items-end gap-3">
                <span className={`num text-[56px] font-light leading-none text-white transition-opacity ${refreshing ? 'opacity-50' : ''}`}>{d.current.aqi == null ? '--' : <AnimatedNumber value={d.current.aqi} />}</span>
                <div className="pb-1.5"><p className="text-sm font-semibold" style={{ color: band.color }}>{band.label}</p><p className="text-[11px] text-slate-500">US AQI</p></div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/[0.07] pt-3.5">
                <Stat label="PM2.5" value={round(d.current.pm25)} unit="µg/m³" />
                <Stat label="PM10" value={round(d.current.pm10)} unit="µg/m³" />
                <Stat label="Dominant" value={d.current.dominant?.label} />
              </div>
            </>
          )}
        </div>

        <div className="panel relative overflow-hidden p-4">
          <Wind size={90} strokeWidth={0.8} className="pointer-events-none absolute -bottom-3 -right-3 text-white/[0.04]" />
          <div className="flex items-center justify-between"><p className="eyebrow">Pollution severity</p>
            <button onClick={() => navigate('planner')} className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-ink-950 transition hover:brightness-110">Plan my day<ArrowUpRight size={12} /></button></div>
          {loading ? <div className="skeleton mt-3 h-16" /> : (
            <>
              <div className="mt-2.5 flex items-end gap-2.5">
                <p className="num text-3xl font-light text-white">{sev.ratio == null ? `Level ${sev.tier ?? '--'}` : <>{sev.ratio.toFixed(1)}<span className="text-lg text-slate-400">×</span></>}</p>
                <p className="pb-1 text-[11px] leading-tight text-slate-400">{sev.ratio == null ? 'of 5 on the AQI scale' : <>WHO 24-h PM2.5<br />guideline (15 µg/m³)</>}</p>
              </div>
              <div className="mt-2.5 flex gap-1" title="Severity level from the US AQI band">{AQI_BANDS.map((b, i) => <span key={b.key} className="h-1.5 flex-1 rounded-sm transition-colors" style={{ background: sev.tier && i < sev.tier ? b.color : 'rgba(255,255,255,0.08)' }} />)}</div>
              <p className="mt-1.5 text-[11px] font-medium" style={{ color: band.color }}>Level {sev.tier ?? '--'} of 5 · {band.label}</p>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{sev.weather}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-600">Compares the current PM2.5 reading with a WHO reference level. It is not a medical risk probability.</p>
            </>
          )}
        </div>
      </div>

      {/* Right overlay: live cities + weather + cleanest window */}
      <div className="relative z-10 grid gap-3.5 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0 xl:absolute xl:right-5 xl:top-6 xl:block xl:w-[232px] xl:space-y-3 xl:p-0">
        <div className="panel p-3.5">
          <div className="flex items-center justify-between"><p className="eyebrow">Live cities</p><span className="text-[10px] text-slate-600">{citiesMeta.stale ? 'Cached' : 'Open-Meteo'}</span></div>
          <ul className="mt-2.5 space-y-0.5">
            {cities.length === 0 && <li className="py-2 text-[11px] text-slate-500">City readings unavailable (could not reach Open-Meteo).</li>}
            {[...cities].sort((a, b) => b.aqi - a.aqi).slice(0, 6).map((c) => { const b = aqiBand(c.aqi); return (
              <li key={c.name}><button onClick={() => selectLocation({ name: c.name, region: '', lat: c.lat, lon: c.lon }, 'search')} className="group flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition hover:bg-white/[0.05]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: b.color, boxShadow: `0 0 8px ${b.color}` }} /><span className="flex-1 truncate text-xs text-slate-300 group-hover:text-white">{c.name}</span><span className="num text-xs font-semibold text-white">{Math.round(c.aqi)}</span></button></li>); })}
          </ul>
          {cities.length > 0 && citiesMeta.at && <p className="mt-2 border-t border-white/[0.07] pt-2 text-[10px] text-slate-600">Top 6 of {cities.length} tracked · updated {new Date(citiesMeta.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</p>}
        </div>
        {d && (
          <div className="panel p-3.5">
            <p className="eyebrow">Today</p>
            <div className="mt-2 flex items-center gap-3"><wx.Icon size={30} strokeWidth={1.3} className="text-sky-glow" /><div><p className="num text-2xl font-light text-white">{d.weather.temp == null ? '--' : Math.round(d.weather.temp)}°C</p><p className="text-[11px] text-slate-400">{wx.label}</p></div></div>
            {bw && wi && <div className="mt-3 border-t border-white/[0.07] pt-2.5 text-[11px] text-slate-400"><p>{wi.title} <span className="font-semibold text-white">{wi.text}</span> · AQI ~{Math.round(bw.avgAqi)}</p>{wi.unhealthy && <p className="mt-1 leading-snug text-orange-300/90">{wi.note}</p>}</div>}
          </div>
        )}
      </div>

      {/* Bottom bar: coordinates, AQI scale, zoom */}
      <div className="relative z-10 flex flex-wrap items-end gap-x-6 gap-y-3 px-4 pb-4 sm:px-6 sm:pb-5 xl:absolute xl:inset-x-0 xl:bottom-0 xl:pl-[372px] xl:pr-[270px]">
        <div className="min-w-[200px] flex-1">
          <div className="relative">
            <div className="flex h-1 overflow-hidden rounded-full">{AQI_BANDS.map((b) => <span key={b.key} className="h-full" style={{ flex: Math.min(b.max, GAUGE_MAX) - (AQI_BANDS[AQI_BANDS.indexOf(b) - 1]?.max ?? 0), background: b.color, opacity: 0.8 }} />)}</div>
            <motion.span className="absolute -top-1 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-white" style={{ background: band.color, boxShadow: `0 0 12px ${band.color}` }} animate={{ left: `${pos}%` }} transition={{ type: 'spring', stiffness: 60, damping: 18 }} />
          </div>
          <div className="num mt-2 flex justify-between text-[10px] text-slate-500"><span>0</span><span>50</span><span>100</span><span>150</span><span>200</span><span>300+</span></div>
        </div>
        <p className="num hidden text-[10px] leading-relaxed text-slate-500 md:block">LAT {location.lat.toFixed(4)}<br />LON {location.lon.toFixed(4)}</p>
        <div className="flex gap-1.5">
          {[[Plus, 'Zoom in', () => scene.current?.zoom(0.75)], [Minus, 'Zoom out', () => scene.current?.zoom(1.33)], [LocateFixed, 'Recenter on location', () => scene.current?.recenter()]].map(([I, l, fn]) => (
            <button key={l} onClick={fn} title={l} aria-label={l} className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-ink-900/70 text-slate-300 backdrop-blur transition hover:border-sky-glow/50 hover:text-sky-glow"><I size={14} /></button>))}
        </div>
      </div>
    </section>
  );
}
