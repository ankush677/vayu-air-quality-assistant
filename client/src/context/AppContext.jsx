import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { loadAirData, requestBrowserLocation, clearCache, fetchGlobeCities } from '../services/airQuality';
import { getHealth } from '../services/api';
import { INITIAL_STATS, normaliseStats, actionScore } from '../utils/missions';
import { indoorProgress } from '../utils/indoor';
import { EXAMPLE_ROUTINE } from '../utils/replay';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const DEFAULT_LOCATION = { name: 'Delhi', region: 'India', lat: 28.6139, lon: 77.209, kind: 'default' };

export function AppProvider({ children }) {
  const [page, setPage] = useState(() => (location.hash.slice(1) || 'overview'));
  const [location_, setLocation] = useLocalStorage('location', DEFAULT_LOCATION);
  const [prefs, setPrefs] = useLocalStorage('prefs', { name: 'Guest', sensitive: false, alertThreshold: 100 });
  const [plannerForm, setPlannerForm] = useLocalStorage('plannerForm', null);
  const [plan, setPlan] = useLocalStorage('plan', null);
  const [savedPlans, setSavedPlans] = useLocalStorage('savedPlans', []);
  const [routine, setRoutine] = useLocalStorage('routine', EXAMPLE_ROUTINE);
  const [routineBudget, setRoutineBudget] = useLocalStorage('routineBudget', 100);
  const [indoor, setIndoor] = useLocalStorage('indoor', { selected: [], answers: {}, resolved: [], assessed: false });
  const [statsRaw, setStats] = useLocalStorage('stats', INITIAL_STATS);
  const stats = useMemo(() => normaliseStats(statsRaw), [statsRaw]);

  const [air, setAir] = useState({ status: 'loading', data: null, error: null });
  const [health, setHealth] = useState(null);
  const [cities, setCities] = useState([]);
  const [citiesMeta, setCitiesMeta] = useState({ at: null, stale: false });
  const [toasts, setToasts] = useState([]);
  const reqId = useRef(0);

  const navigate = useCallback((p) => { setPage(p); history.replaceState(null, '', `#${p}`); window.scrollTo({ top: 0 }); }, []);
  useEffect(() => { const onHash = () => setPage(location.hash.slice(1) || 'overview'); window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash); }, []);

  const toast = useCallback((title, message = '', type = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-3), { id, title, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const dismissToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

  const refresh = useCallback(async (loc = location_) => {
    const id = ++reqId.current;
    setAir((a) => ({ ...a, status: 'loading' }));
    const { data, error } = await loadAirData(loc);
    if (id !== reqId.current) return;
    setAir({ status: 'ready', data, error });
    if (error && data.source === 'demo') toast('Live data unavailable', 'Showing clearly-labelled sample data.', 'warn');
    else if (error) toast('Live data unavailable', 'Showing your last saved reading.', 'warn');
  }, [location_, toast]);

  useEffect(() => { refresh(location_); /* eslint-disable-next-line */ }, [location_.lat, location_.lon]);
  useEffect(() => { fetchGlobeCities().then((r) => { setCities(r.data); setCitiesMeta({ at: r.at, stale: r.stale }); }); }, []);
  useEffect(() => { getHealth().then(setHealth).catch(() => setHealth({ ok: false, gemini: false })); }, []);

  const selectLocation = useCallback((loc, kind = 'search') => {
    setLocation({ ...loc, kind });
    toast('Location updated', loc.name);
  }, [setLocation, toast]);

  const useMyLocation = useCallback(async () => {
    try {
      const { lat, lon } = await requestBrowserLocation();
      selectLocation({ name: 'My location', region: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat, lon }, 'geolocation');
    } catch (e) { toast('Location unavailable', e.message, 'error'); }
  }, [selectLocation, toast]);

  const indoorStats = useMemo(() => indoorProgress(indoor.selected, indoor.answers, indoor.resolved), [indoor]);
  const score = useMemo(() => actionScore({ plan, indoor, indoorStats, stats }), [plan, indoor, indoorStats, stats]);

  const resetAll = () => {
    Object.keys(localStorage).filter((k) => k.startsWith('vayu:')).forEach((k) => localStorage.removeItem(k));
    location.hash = '';
    location.reload();
  };
  const clearAirCache = () => { clearCache(); toast('Cache cleared', 'Saved air-quality readings were removed.'); };

  const value = {
    page, navigate, cities, citiesMeta, location: location_, selectLocation, useMyLocation, air, refresh, health, prefs, setPrefs,
    plannerForm, setPlannerForm, plan, setPlan, savedPlans, setSavedPlans, routine, setRoutine, routineBudget, setRoutineBudget,
    indoor, setIndoor, indoorStats, stats, setStats, score, toast, toasts, dismissToast, resetAll, clearAirCache,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
