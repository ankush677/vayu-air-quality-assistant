import { Download, MapPin, Trash2, Eraser, Server } from 'lucide-react';
import { Card, CardTitle, PageHeader } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function SettingsPage() {
  const { prefs, setPrefs, useMyLocation, location, health, clearAirCache, resetAll, toast } = useApp();
  const exportData = () => {
    const out = {};
    Object.keys(localStorage).filter((k) => k.startsWith('vayu:') && !k.startsWith('vayu:cache:')).forEach((k) => { try { out[k] = JSON.parse(localStorage.getItem(k)); } catch { /* skip */ } });
    const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'vayu-data.json'; a.click(); URL.revokeObjectURL(url);
    toast('Data exported', 'vayu-data.json downloaded.', 'success');
  };
  return (
    <>
      <PageHeader title="Settings" subtitle="Everything is stored in this browser. Nothing is sent anywhere except air-quality lookups and plan requests." />
      <div className="grid max-w-4xl gap-5 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardTitle title="Profile and alerts" />
          <label className="block"><span className="label">Display name</span><input className="input mt-1.5" maxLength={24} value={prefs.name} onChange={(e) => setPrefs({ ...prefs, name: e.target.value || 'Guest' })} /></label>
          <label className="block"><span className="label">Alert me when AQI reaches</span>
            <select className="input mt-1.5" value={prefs.alertThreshold} onChange={(e) => setPrefs({ ...prefs, alertThreshold: Number(e.target.value) })}>
              <option value={50}>51+ (Moderate)</option><option value={100}>101+ (Poor)</option><option value={150}>151+ (Very poor)</option><option value={200}>201+ (Severe)</option></select></label>
          <button role="switch" aria-checked={prefs.sensitive} onClick={() => setPrefs({ ...prefs, sensitive: !prefs.sensitive })} className="flex w-full items-start gap-3 rounded-xl border border-white/10 p-3.5 text-left">
            <span className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${prefs.sensitive ? 'bg-accent' : 'bg-white/15'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${prefs.sensitive ? 'left-[18px]' : 'left-0.5'}`} /></span>
            <span><span className="block text-sm font-medium text-white">I am in a sensitive group</span><span className="text-xs text-slate-400">Asthma, heart or lung conditions, pregnancy, children or older adults. Insights warn earlier.</span></span>
          </button>
        </Card>
        <Card className="space-y-4">
          <CardTitle title="Location and data" />
          <p className="flex items-center gap-2 text-sm text-slate-300"><MapPin size={15} className="text-sky-glow" />{location.name}{location.kind === 'default' ? ' (default city)' : ''}</p>
          <div className="flex flex-wrap gap-2"><button className="btn-sky" onClick={useMyLocation}>Use my location</button><button className="btn-ghost" onClick={clearAirCache}><Eraser size={15} />Clear cached readings</button></div>
          <div className="rounded-xl bg-ink-900/60 p-3.5 text-xs text-slate-400"><p className="flex items-center gap-2 font-medium text-slate-200"><Server size={14} />Server</p><p className="mt-1.5">{health === null ? 'Checking…' : health.ok === false ? 'Backend not reachable. Start it with npm run dev.' : health.gemini ? `Gemini is configured (${health.model}).` : 'No Gemini key set. The planner runs in demo mode. Add GEMINI_API_KEY to .env and restart the server.'}</p></div>
          <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-4"><button className="btn-ghost" onClick={exportData}><Download size={15} />Export my data</button>
            <button className="btn-ghost !text-red-300" onClick={() => window.confirm('Delete all saved VAYU data in this browser?') && resetAll()}><Trash2 size={15} />Reset everything</button></div>
        </Card>
        <Card className="lg:col-span-2 text-xs leading-relaxed text-slate-400">
          <p className="mb-1 text-sm font-semibold text-white">About the data</p>
          Air quality: Open-Meteo Air Quality API (CAMS model, US AQI scale). Weather and geocoding: Open-Meteo. Maps: OpenStreetMap contributors. VAYU gives general, educational guidance and is not a medical device or a substitute for professional advice.
        </Card>
      </div>
    </>
  );
}
