import { dominantPollutant, weatherInfo, fmtHour } from '../utils/aqi';

const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WX = 'https://api.open-meteo.com/v1/forecast';
const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const CACHE_KEY = 'vayu:cache:';

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export async function searchCities(query) {
  const q = query.trim();
  if (q.length < 2) return [];
  const json = await getJson(`${GEO}?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
  return (json.results || []).map((r) => ({
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    country: r.country || '',
    lat: r.latitude,
    lon: r.longitude,
  }));
}

const cacheKey = (loc) => `${CACHE_KEY}${loc.lat.toFixed(2)},${loc.lon.toFixed(2)}`;

export function readCache(loc) {
  try {
    const raw = localStorage.getItem(cacheKey(loc));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
export function clearCache() {
  Object.keys(localStorage).filter((k) => k.startsWith(CACHE_KEY)).forEach((k) => localStorage.removeItem(k));
}

function normalise(loc, air, wx, source) {
  const c = air.current || {};
  const wxByTime = new Map((wx.hourly?.time || []).map((t, i) => [t, { temp: wx.hourly.temperature_2m[i], precip: wx.hourly.precipitation_probability?.[i] ?? null }]));
  const hourly = (air.hourly?.time || []).map((t, i) => {
    const w = wxByTime.get(t) || {};
    const hour = Number(t.slice(11, 13));
    return {
      time: t, hour, label: fmtHour(hour),
      aqi: air.hourly.us_aqi?.[i] ?? null,
      pm25: air.hourly.pm2_5?.[i] ?? null,
      pm10: air.hourly.pm10?.[i] ?? null,
      temp: w.temp ?? null, precip: w.precip ?? null,
    };
  });
  const cw = wx.current || {};
  const info = weatherInfo(cw.weather_code);
  return {
    source,
    fetchedAt: new Date().toISOString(),
    location: { ...loc, timezone: air.timezone || wx.timezone },
    current: {
      time: c.time || hourly[0]?.time,
      aqi: c.us_aqi ?? null,
      pm25: c.pm2_5 ?? null,
      pm10: c.pm10 ?? null,
      raw: c,
      dominant: dominantPollutant(c),
    },
    weather: {
      temp: cw.temperature_2m ?? null,
      humidity: cw.relative_humidity_2m ?? null,
      wind: cw.wind_speed_10m ?? null,
      code: cw.weather_code ?? null,
      condition: info.label,
    },
    hourly,
  };
}

export async function fetchLive(loc) {
  const base = `latitude=${loc.lat}&longitude=${loc.lon}&timezone=auto`;
  const [air, wx] = await Promise.all([
    getJson(`${AIR}?${base}&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi_pm2_5,us_aqi_pm10,us_aqi_nitrogen_dioxide,us_aqi_ozone,us_aqi_sulphur_dioxide,us_aqi_carbon_monoxide&hourly=us_aqi,pm2_5,pm10&forecast_days=2`),
    getJson(`${WX}?${base}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&hourly=temperature_2m,precipitation_probability&forecast_days=2`),
  ]);
  if (!air.current || !air.hourly?.time?.length) throw new Error('Air-quality data is not available for this location.');
  const data = normalise(loc, air, wx, 'live');
  try { localStorage.setItem(cacheKey(loc), JSON.stringify(data)); } catch { /* storage full */ }
  return data;
}

/** Clearly-labelled SAMPLE data used only when live data and cache are both unavailable. */
export function demoData(loc) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const next = new Date(now.getTime() + 86400000);
  const date2 = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
  const curve = (h) => 165 + 55 * Math.exp(-((h - 8.5) ** 2) / 6) + 70 * Math.exp(-((h - 21) ** 2) / 8) - 75 * Math.exp(-((h - 15) ** 2) / 10);
  const hourly = [];
  for (const d of [date, date2]) {
    for (let h = 0; h < 24; h++) {
      const aqi = Math.round(curve(h) + ((h * 7) % 11) - 5);
      hourly.push({ time: `${d}T${pad(h)}:00`, hour: h, label: fmtHour(h), aqi, pm25: Math.round(aqi * 0.52), pm10: Math.round(aqi * 0.85), temp: Math.round(14 + 8 * Math.sin(((h - 9) / 24) * 2 * Math.PI)), precip: 0 });
    }
  }
  const cur = hourly.find((r) => r.time.startsWith(date) && r.hour === now.getHours());
  return {
    source: 'demo',
    fetchedAt: now.toISOString(),
    location: { ...loc, timezone: 'local' },
    current: { time: cur.time, aqi: cur.aqi, pm25: cur.pm25, pm10: cur.pm10, raw: {}, dominant: { key: 'pm2_5', label: 'PM2.5', value: cur.aqi } },
    weather: { temp: cur.temp, humidity: 54, wind: 7, code: 45, condition: 'Fog' },
    hourly,
  };
}

/** Try live → cached → demo. Returns {data, error}. */
export async function loadAirData(loc) {
  try {
    return { data: await fetchLive(loc), error: null };
  } catch (err) {
    const cached = readCache(loc);
    const message = err?.name === 'TimeoutError' ? 'The air-quality service took too long to respond.' : err?.message || 'Could not reach the air-quality service.';
    if (cached) return { data: { ...cached, source: 'cached' }, error: message };
    return { data: demoData(loc), error: message };
  }
}

export function requestBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Your browser does not support location access.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => reject(new Error(err.code === 1 ? 'Location permission was denied. Search for a city instead.' : 'Could not determine your location.')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  });
}

/* ---------- Live AQI for a handful of major cities (globe markers) ---------- */
export const GLOBE_CITIES = [
  { name: 'Delhi', lat: 28.61, lon: 77.21 }, { name: 'Beijing', lat: 39.9, lon: 116.4 }, { name: 'Mumbai', lat: 19.08, lon: 72.88 },
  { name: 'Jakarta', lat: -6.2, lon: 106.85 }, { name: 'Tokyo', lat: 35.68, lon: 139.69 }, { name: 'Cairo', lat: 30.04, lon: 31.24 },
  { name: 'Lagos', lat: 6.52, lon: 3.38 }, { name: 'London', lat: 51.51, lon: -0.13 }, { name: 'São Paulo', lat: -23.55, lon: -46.63 },
  { name: 'Los Angeles', lat: 34.05, lon: -118.24 }, { name: 'New York', lat: 40.71, lon: -74.0 }, { name: 'Sydney', lat: -33.87, lon: 151.21 },
];
const CITIES_KEY = 'vayu:cache:cities';

/** One batched Open-Meteo request (comma-separated coordinates). Never throws.
 *  Returns { data, at, stale }: `at` is when the readings were fetched, `stale` means they come from an old cache. */
export async function fetchGlobeCities() {
  const read = () => { try { return JSON.parse(localStorage.getItem(CITIES_KEY) || 'null'); } catch { return null; } };
  const cached = read();
  if (cached && Date.now() - cached.at < 30 * 60 * 1000) return { data: cached.data, at: cached.at, stale: false };
  try {
    const lat = GLOBE_CITIES.map((c) => c.lat).join(',');
    const lon = GLOBE_CITIES.map((c) => c.lon).join(',');
    const json = await getJson(`${AIR}?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5&timezone=auto`);
    const list = Array.isArray(json) ? json : [json];
    if (list.length !== GLOBE_CITIES.length) throw new Error('Unexpected city response');
    const data = list.map((r, i) => ({ ...GLOBE_CITIES[i], aqi: r?.current?.us_aqi ?? null, pm25: r?.current?.pm2_5 ?? null })).filter((c) => c.aqi !== null);
    const at = Date.now();
    try { localStorage.setItem(CITIES_KEY, JSON.stringify({ at, data })); } catch { /* ignore */ }
    return { data, at, stale: false };
  } catch {
    return cached ? { data: cached.data, at: cached.at, stale: true } : { data: [], at: null, stale: false };
  }
}
