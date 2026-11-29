import { aqiBand, fmtHour } from './aqi';
import { bestWindow, nextHours, peakHour, windowInfo } from './forecast';

export function buildInsights(data, sensitive) {
  const rows = nextHours(data, 24);
  const bw = bestWindow(rows, 2);
  const wi = windowInfo(bw);
  const peak = peakHour(rows.slice(0, 14));
  const aqi = data.current.aqi;
  const band = aqiBand(aqi);
  const high = aqi !== null && aqi > (sensitive ? 75 : 100);
  const out = [];

  out.push(wi ? {
    id: 'best', tone: wi.unhealthy ? 'warn' : 'good', icon: 'sun', title: wi.unhealthy ? 'Better available window' : 'Best window for outdoor time',
    body: wi.unhealthy
      ? `${wi.text} is the least-polluted stretch in the forecast (AQI about ${Math.round(bw.avgAqi)}), but air is still unhealthy. ${wi.note}`
      : `${wi.text} has the lowest forecast AQI (about ${Math.round(bw.avgAqi)}). Plan walks, exercise or errands here.`, cta: { label: 'Plan around it', page: 'planner' },
  } : { id: 'best', tone: 'neutral', icon: 'sun', title: 'Best window for outdoor time', body: 'No clear daytime window in the forecast data.' });

  out.push({
    id: 'warn', tone: high ? (aqi > 150 ? 'bad' : 'warn') : 'good', icon: 'alert', title: high ? 'Outdoor exposure warning' : 'Outdoor exposure looks manageable',
    body: aqi === null ? 'No current reading available.' : `AQI is ${Math.round(aqi)} (${band.label}).${peak && peak.aqi > aqi + 15 ? ` It is forecast to peak around ${fmtHour(peak.hour)} at about ${Math.round(peak.aqi)}.` : ''} ${band.short}`,
  });

  out.push({
    id: 'precaution', tone: aqi > 100 ? 'warn' : 'neutral', icon: 'mask', title: 'Recommended precaution',
    body: aqi > 150 ? 'Wear a well-fitted N95/FFP2 respirator outdoors and avoid hard exercise. Cloth masks filter far less.' : aqi > 100 ? 'Shorten hard outdoor exercise and keep sensitive family members indoors during peak hours.' : 'No special precaution is needed. Keep an eye on the forecast if conditions change.',
    cta: { label: 'Simulate my day', page: 'replay' },
  });

  out.push({
    id: 'indoor', tone: aqi > 100 ? 'warn' : 'neutral', icon: 'home', title: 'Indoor-air suggestion',
    body: aqi > 100 ? `Keep windows closed during peaks${wi ? `; if you must air the room, do it briefly in the ${wi.unhealthy ? 'least-polluted' : 'cleanest'} window (${wi.text})` : ''}. Use an exhaust fan while cooking and damp-mop instead of sweeping.` : 'Good time to air out rooms briefly. Still use an exhaust fan while cooking.',
    cta: { label: 'Run home check', page: 'indoor' },
  });
  return { items: out, bestWindow: bw, windowInfo: wi, peak };
}
