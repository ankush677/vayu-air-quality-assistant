import { Sun, Cloud, CloudRain, CloudSnow, CloudFog, CloudLightning, CloudSun } from 'lucide-react';

/** US AQI (EPA scale, as provided by Open-Meteo) mapped onto VAYU's five plain-language bands. */
export const AQI_BANDS = [
  { max: 50, key: 'good', label: 'Good', color: '#4ade80', short: 'Air is clean enough for normal outdoor activity.' },
  { max: 100, key: 'moderate', label: 'Moderate', color: '#facc15', short: 'Acceptable, but unusually sensitive people may notice effects.' },
  { max: 150, key: 'poor', label: 'Poor', color: '#fb923c', short: 'Sensitive groups should cut back on prolonged outdoor exertion.' },
  { max: 200, key: 'veryPoor', label: 'Very poor', color: '#ef4444', short: 'Everyone should reduce prolonged or heavy outdoor exertion.' },
  { max: Infinity, key: 'severe', label: 'Severe', color: '#a855f7', short: 'Avoid outdoor exertion. Stay indoors with windows closed where possible.' },
];

export const GAUGE_MAX = 300;

export function aqiBand(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return { key: 'na', label: 'No data', color: '#64748b', short: 'No reading available.' };
  return AQI_BANDS.find((b) => v <= b.max);
}

export const POLLUTANTS = {
  pm2_5: { label: 'PM2.5', unit: 'µg/m³', sub: 'us_aqi_pm2_5' },
  pm10: { label: 'PM10', unit: 'µg/m³', sub: 'us_aqi_pm10' },
  nitrogen_dioxide: { label: 'NO₂', unit: 'µg/m³', sub: 'us_aqi_nitrogen_dioxide' },
  ozone: { label: 'O₃', unit: 'µg/m³', sub: 'us_aqi_ozone' },
  sulphur_dioxide: { label: 'SO₂', unit: 'µg/m³', sub: 'us_aqi_sulphur_dioxide' },
  carbon_monoxide: { label: 'CO', unit: 'µg/m³', sub: 'us_aqi_carbon_monoxide' },
};

/** Dominant pollutant = the pollutant with the highest US AQI sub-index. */
export function dominantPollutant(current) {
  let best = null;
  for (const [key, meta] of Object.entries(POLLUTANTS)) {
    const v = current?.[meta.sub];
    if (typeof v === 'number' && (best === null || v > best.value)) best = { key, label: meta.label, value: v };
  }
  return best;
}

export function healthGuidance(aqi, sensitive = false) {
  const b = aqiBand(aqi);
  const tips = {
    good: ['Normal outdoor activity is fine.', 'Good moment to ventilate your home.'],
    moderate: ['Outdoor activity is fine for most people.', 'Sensitive people: watch for cough or breathlessness during long efforts.'],
    poor: ['Shorten hard outdoor exercise or move it to a cleaner hour.', 'Children, older adults and people with asthma should take extra care.', 'Keep windows closed during traffic peaks.'],
    veryPoor: ['Avoid heavy outdoor exertion.', 'A well-fitted N95/FFP2 respirator helps if you must be outside.', 'Keep windows closed; consider a room air purifier if you have one.'],
    severe: ['Stay indoors where you can, with windows closed.', 'Skip outdoor exercise today.', 'Check on children and older family members.'],
    na: ['No reading available. Try again or choose another location.'],
  }[b.key];
  const headline = sensitive && ['moderate', 'poor'].includes(b.key) ? `${b.label}: take extra care if you are in a sensitive group` : b.short;
  return { headline, tips };
}

export function weatherInfo(code) {
  if (code === 0) return { label: 'Clear sky', Icon: Sun };
  if (code === 1 || code === 2) return { label: 'Partly cloudy', Icon: CloudSun };
  if (code === 3) return { label: 'Overcast', Icon: Cloud };
  if (code === 45 || code === 48) return { label: 'Fog', Icon: CloudFog };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Rain', Icon: CloudRain };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', Icon: CloudSnow };
  if (code >= 95) return { label: 'Thunderstorm', Icon: CloudLightning };
  return { label: 'Unknown', Icon: Cloud };
}

export const fmtHour = (h) => {
  const hh = ((h % 24) + 24) % 24;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const n = hh % 12 === 0 ? 12 : hh % 12;
  return `${n} ${suffix}`;
};

export const fmtClock = (min) => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 === 0 ? 12 : h % 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${suffix}`;
};

export const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const toHHMM = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
