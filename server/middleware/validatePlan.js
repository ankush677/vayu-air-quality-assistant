import { HttpError } from './errorHandler.js';

const str = (v, max, fallback = '') => (typeof v === 'string' ? v.trim().slice(0, max) : fallback);
const num = (v, min, max, fallback) => {
  const n = Number(v);
  return v !== null && v !== '' && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Validates and sanitises the body of POST /api/plan. Throws HttpError on bad input. */
export function parsePlanRequest(b) {
  if (!b || typeof b !== 'object') throw new HttpError(400, 'Request body must be JSON.', 'bad_request');
  if (!b.profile || typeof b.profile !== 'object') throw new HttpError(400, 'Missing "profile".', 'bad_request');
  if (!b.context || typeof b.context !== 'object') throw new HttpError(400, 'Missing "context" (air-quality and weather data).', 'bad_request');

  const p = b.profile;
  const profile = {
    location: str(p.location, 120),
    role: str(p.role, 60, 'Not specified'),
    commuteType: str(p.commuteType, 40, 'Not specified'),
    commuteMinutes: num(p.commuteMinutes, 0, 300, 0),
    commuteFlexible: Boolean(p.commuteFlexible),
    budget: num(p.budget, 0, 1000000, 0),
    outdoorActivities: str(p.outdoorActivities, 400),
    household: num(p.household, 1, 30, 1),
    hasElderly: Boolean(p.hasElderly),
    hasChildren: Boolean(p.hasChildren),
    indoorSources: Array.isArray(p.indoorSources) ? p.indoorSources.slice(0, 12).map((s) => str(s, 40)) : [],
    schedule: str(p.schedule, 1500),
    constraints: str(p.constraints, 800),
  };
  if (!profile.schedule && !profile.outdoorActivities) {
    throw new HttpError(400, 'Describe your daily schedule or outdoor activities so VAYU can plan around them.', 'validation');
  }

  const c = b.context;
  const cur = c.current || {};
  const context = {
    location: str(c.location, 120),
    dataSource: ['live', 'cached', 'demo'].includes(c.dataSource) ? c.dataSource : 'demo',
    localTime: str(c.localTime, 40),
    current: {
      aqi: num(cur.aqi, 0, 1000, null),
      pm25: num(cur.pm25, 0, 2000, null),
      pm10: num(cur.pm10, 0, 3000, null),
      dominant: str(cur.dominant, 20),
    },
    weather: {
      temp: num(c.weather?.temp, -60, 70, null),
      humidity: num(c.weather?.humidity, 0, 100, null),
      wind: num(c.weather?.wind, 0, 300, null),
      condition: str(c.weather?.condition, 40),
    },
    hourly: (Array.isArray(c.hourly) ? c.hourly : []).slice(0, 48).map((h) => ({
      time: str(h.time, 20),
      hour: num(h.hour, 0, 23, 0),
      aqi: num(h.aqi, 0, 1000, null),
      pm25: num(h.pm25, 0, 2000, null),
    })),
    bestWindow: c.bestWindow && typeof c.bestWindow === 'object'
      ? { startHour: num(c.bestWindow.startHour, 0, 23, 0), endHour: num(c.bestWindow.endHour, 0, 24, 0), avgAqi: num(c.bestWindow.avgAqi, 0, 1000, null) }
      : null,
  };

  const previousPlan = Array.isArray(b.previousPlan)
    ? b.previousPlan.slice(0, 20).map((i) => ({ time: str(i.time, 10), activity: str(i.activity, 120), recommendation: str(i.recommendation, 400) }))
    : [];
  const feedback = Array.isArray(b.feedback)
    ? b.feedback.slice(0, 10).map((f) => ({ activity: str(f.activity, 120), reason: str(f.reason, 300) })).filter((f) => f.activity)
    : [];

  return { profile, context, previousPlan, feedback };
}
