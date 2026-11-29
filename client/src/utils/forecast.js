import { fmtHour } from './aqi';

/** Hourly rows of the location's CURRENT local day (24 values, null-filled by neighbours). */
export function todayAqi24(data) {
  if (!data) return Array(24).fill(null);
  const date = data.current.time.slice(0, 10);
  const arr = Array(24).fill(null);
  for (const h of data.hourly) if (h.time.startsWith(date) && h.aqi !== null) arr[h.hour] = h.aqi;
  const known = arr.filter((v) => v !== null);
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
  return arr.map((v, i) => {
    if (v !== null) return v;
    for (let d = 1; d < 24; d++) {
      const a = arr[i - d] ?? arr[i + d];
      if (a !== undefined && a !== null) return a;
    }
    return avg;
  });
}

/** Next `n` hours starting from the current hour. */
export function nextHours(data, n = 24) {
  if (!data) return [];
  const idx = data.hourly.findIndex((h) => h.time >= `${data.current.time.slice(0, 13)}:00`);
  const start = idx === -1 ? 0 : idx;
  return data.hourly.slice(start, start + n);
}

/** Sliding window (default 2h) with the lowest average AQI between 5:00 and 21:00 local, in the next 24h. */
export function bestWindow(rows, len = 2) {
  const day = rows.filter((r) => r.hour >= 5 && r.hour <= 21 && r.aqi !== null);
  let best = null;
  for (let i = 0; i + len <= rows.length; i++) {
    const slice = rows.slice(i, i + len);
    if (slice.some((r) => r.aqi === null || r.hour < 5 || r.hour + 1 > 22)) continue;
    // must be consecutive hours
    if (slice.some((r, k) => k > 0 && r.hour !== (slice[k - 1].hour + 1) % 24)) continue;
    const avg = slice.reduce((a, r) => a + r.aqi, 0) / len;
    if (!best || avg < best.avgAqi) best = { startHour: slice[0].hour, endHour: slice[len - 1].hour + 1, avgAqi: avg, startTime: slice[0].time, tomorrow: slice[0].time.slice(0, 10) !== rows[0].time.slice(0, 10), label: `${fmtHour(slice[0].hour)} – ${fmtHour(slice[len - 1].hour + 1)}` };
  }
  return day.length ? best : null;
}

export function peakHour(rows) {
  let p = null;
  for (const r of rows) if (r.aqi !== null && (!p || r.aqi > p.aqi)) p = r;
  return p;
}

/** Honest naming for the best forecast window: only "Cleanest" when that window is actually acceptable (avg AQI <= 100). */
export function windowInfo(bw) {
  if (!bw) return null;
  const unhealthy = bw.avgAqi > 100;
  return {
    title: unhealthy ? 'Better available window' : 'Cleanest window',
    unhealthy,
    text: `${bw.label}${bw.tomorrow ? ' tomorrow' : ''}`,
    note: !unhealthy ? '' : bw.avgAqi > 150
      ? 'Air is still very poor: keep effort light and wear a well-fitted N95/FFP2 respirator outdoors.'
      : 'Air is still above 100: limit hard exercise and consider an N95/FFP2 respirator, especially for sensitive groups.',
  };
}
