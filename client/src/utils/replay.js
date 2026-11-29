import { toMin, toHHMM } from './aqi.js';

/* ---------------------------------------------------------------------------
 * Replay My Day: transparent proxy model.
 * Everything here is a RELATIVE EXPOSURE INDEX (REI), not a measured or
 * clinical inhaled dose. All coefficients are assumptions shown in the UI.
 * ------------------------------------------------------------------------- */

export const TRANSPORT = {
  walk: { label: 'Walking', env: 1.0, exertion: 1.5, kmh: 5, gPerKm: 0, open: true },
  bicycle: { label: 'Bicycle', env: 1.0, exertion: 2.0, kmh: 14, gPerKm: 0, open: true },
  twoWheeler: { label: 'Two-wheeler', env: 1.0, exertion: 1.0, kmh: 25, gPerKm: 70, open: true },
  auto: { label: 'Auto-rickshaw', env: 0.9, exertion: 1.0, kmh: 20, gPerKm: 90, open: true },
  bus: { label: 'Bus', env: 0.8, exertion: 1.0, kmh: 18, gPerKm: 35, open: false },
  metro: { label: 'Metro', env: 0.4, exertion: 1.0, kmh: 30, gPerKm: 15, open: false },
  car: { label: 'Car (windows closed)', env: 0.5, exertion: 1.0, kmh: 25, gPerKm: 170, open: false },
};

export const KINDS = {
  outdoorExercise: { label: 'Outdoor exercise / sport', env: 1.0, exertion: 2.0 },
  outdoorLight: { label: 'Outdoor (light)', env: 1.0, exertion: 1.3 },
  commute: { label: 'Commute', env: null, exertion: null },
  indoor: { label: 'Indoor', env: 0.5, exertion: 1.0 },
};

export const SOURCES = {
  cookingGas: { label: 'Gas cooking', add: 0.25 },
  biomass: { label: 'Wood / biomass', add: 0.6 },
  incense: { label: 'Incense', add: 0.3 },
  smoking: { label: 'Smoking', add: 0.5 },
  coil: { label: 'Mosquito coil', add: 0.4 },
};

export const ASSUMPTIONS = [
  'Indoor air is assumed to carry 0.5× the outdoor particle level (typical infiltration for closed rooms). Real homes vary widely.',
  'Each indoor source adds to that factor (gas 0.25, incense 0.30, coil 0.40, smoking 0.50, biomass 0.60). These are illustrative weights, not measurements.',
  'Hard exercise is assumed to move about 2× more air than rest, light outdoor activity about 1.3×, cycling 2×, walking 1.5×.',
  'In-vehicle factors: car 0.5×, metro 0.4×, bus 0.8×, auto 0.9× of outdoor level. Open-air modes (walk, bike, two-wheeler) use 1.0×.',
  'A well-fitted N95/FFP2 respirator is assumed to cut inhaled particles by half in everyday use (leakage and fit lower lab ratings). Cost assumed ₹100, counted once.',
  'Running an exhaust fan or chimney while cooking is assumed to halve the indoor-source add-on.',
  'Switching an open-air commute to bus or metro is assumed to take 15% longer door to door and cost ₹30 per trip.',
  'Transport emissions use rough grams of CO₂ per passenger-km (two-wheeler 70, auto 90, bus 35, metro 15, car 170) and typical urban speeds. Treat as an order-of-magnitude estimate.',
  'AQI per activity is the average of the hourly US AQI forecast across its duration. REI = Σ (hours × AQI × environment factor × exertion factor × mitigation).',
  'REI is a relative comparison between two versions of the same day. It is not a dose, a diagnosis, or a prediction of health outcomes.',
];

export const EXAMPLE_ROUTINE = [
  { id: 'r1', time: '07:00', title: 'Morning walk', kind: 'outdoorLight', transport: 'walk', duration: 45, sources: [], flex: { time: true, mode: false, indoor: true } },
  { id: 'r2', time: '08:00', title: 'College commute', kind: 'commute', transport: 'twoWheeler', duration: 40, sources: [], flex: { time: false, mode: false, indoor: false } },
  { id: 'r3', time: '13:00', title: 'Lunch', kind: 'indoor', transport: 'walk', duration: 40, sources: [], flex: { time: false, mode: false, indoor: false } },
  { id: 'r4', time: '16:00', title: 'Return commute', kind: 'commute', transport: 'twoWheeler', duration: 40, sources: [], flex: { time: false, mode: false, indoor: false } },
  { id: 'r5', time: '18:00', title: 'Cricket', kind: 'outdoorExercise', transport: 'walk', duration: 90, sources: [], flex: { time: true, mode: false, indoor: true } },
  { id: 'r6', time: '20:00', title: 'Cooking', kind: 'indoor', transport: 'walk', duration: 60, sources: ['cookingGas'], flex: { time: false, mode: false, indoor: false } },
];

export const isOutdoorish = (it) => it.kind === 'outdoorExercise' || it.kind === 'outdoorLight' || (it.kind === 'commute' && TRANSPORT[it.transport]?.open);

export function avgAqi(aqi24, startMin, duration) {
  const end = startMin + Math.max(duration, 1);
  let total = 0, weight = 0;
  for (let h = Math.floor(startMin / 60); h * 60 < end && h < 24; h++) {
    const overlap = Math.min(end, (h + 1) * 60) - Math.max(startMin, h * 60);
    if (overlap > 0 && aqi24[h] != null) { total += aqi24[h] * overlap; weight += overlap; }
  }
  return weight ? total / weight : null;
}

export function computeItem(it, aqi24) {
  const start = toMin(it.time);
  const aqi = avgAqi(aqi24, start, it.duration);
  const mit = it.mitigation ?? 1;
  let env, exertion;
  if (it.kind === 'commute') { const t = TRANSPORT[it.transport] || TRANSPORT.walk; env = t.env; exertion = t.exertion; }
  else { env = KINDS[it.kind].env; exertion = KINDS[it.kind].exertion; }
  const srcAdd = it.kind === 'indoor' ? it.sources.reduce((a, s) => a + (SOURCES[s]?.add || 0), 0) * (it.ventilated ? 0.5 : 1) : 0;
  const rei = aqi == null ? 0 : (it.duration / 60) * aqi * (env + srcAdd) * exertion * mit;
  const outdoorish = isOutdoorish(it);
  const elevated = (outdoorish && aqi > 100) || (it.kind === 'indoor' && it.sources.length > 0 && !it.ventilated) ? it.duration : 0;
  const t = it.kind === 'commute' ? TRANSPORT[it.transport] : null;
  const co2 = t ? (it.duration / 60) * t.kmh * t.gPerKm : 0;
  return { avgAqi: aqi, rei, outdoorMin: outdoorish ? it.duration : 0, elevatedMin: elevated, co2 };
}

export function summarise(items, aqi24, extraCost = 0) {
  const parts = items.map((i) => computeItem(i, aqi24));
  return {
    rei: parts.reduce((a, p) => a + p.rei, 0),
    outdoorMin: parts.reduce((a, p) => a + p.outdoorMin, 0),
    elevatedMin: parts.reduce((a, p) => a + p.elevatedMin, 0),
    co2: parts.reduce((a, p) => a + p.co2, 0),
    totalMin: items.reduce((a, i) => a + i.duration, 0),
    cost: extraCost,
  };
}

const MASK_COST = 100;
const TRANSIT_COST = 30;

/** Rule-based optimiser. Returns optimised items + a list of changes with reasons. */
export function optimise(routine, aqi24, budget = 0) {
  const sorted = [...routine].sort((a, b) => toMin(a.time) - toMin(b.time));
  const placed = sorted.map((i) => ({ ...i, sources: [...i.sources], mitigation: 1, ventilated: false }));
  const changes = [];
  let remaining = Math.max(0, budget);
  let spent = 0;
  let maskBought = false;
  const intervals = () => placed.map((p) => [toMin(p.time), toMin(p.time) + p.duration, p.id]);
  const fmt = (m) => toHHMM(m);

  placed.forEach((it, idx) => {
    const origStart = toMin(it.time);
    const orig = avgAqi(aqi24, origStart, it.duration);
    if (orig == null) return;

    // 1) Reschedule flexible outdoor activities / flexible commutes
    const canMove = it.flex.time && (isOutdoorish(it));
    if (canMove) {
      const range = it.kind === 'commute' ? [origStart - 90, origStart + 90] : [330, 1290 - it.duration];
      let best = { start: origStart, aqi: orig };
      for (let s = Math.max(300, range[0]); s <= range[1]; s += 30) {
        if (intervals().some(([a, b, id]) => id !== it.id && s < b && s + it.duration > a)) continue;
        const v = avgAqi(aqi24, s, it.duration);
        if (v != null && v < best.aqi) best = { start: s, aqi: v };
      }
      if (best.start !== origStart && orig - best.aqi >= 10 && best.aqi <= orig * 0.92) {
        placed[idx] = { ...it, time: fmt(best.start), moved: true };
        changes.push({ id: it.id, title: it.title, type: 'Rescheduled', detail: `${fmt(origStart)} → ${fmt(best.start)}`, reason: `Forecast AQI over this activity drops from about ${Math.round(orig)} to about ${Math.round(best.aqi)}.`, cost: 0 });
      }
    }
    const cur = placed[idx];
    const curAqi = avgAqi(aqi24, toMin(cur.time), cur.duration);

    // 2) Still very polluted outdoor exercise → indoor alternative
    if ((cur.kind === 'outdoorExercise' || cur.kind === 'outdoorLight') && cur.flex.indoor && curAqi > 150) {
      placed[idx] = { ...cur, kind: 'indoor', title: `${cur.title} (indoor version)`, sources: [], switchedIndoor: true };
      changes.push({ id: it.id, title: it.title, type: 'Moved indoors', detail: 'Outdoor → indoor session', reason: `Even the best slot averages AQI ${Math.round(curAqi)}. A lighter indoor session avoids hard breathing in polluted air.`, cost: 0 });
      return;
    }

    // 3) Open-air commute with optional mode switch
    if (cur.kind === 'commute' && TRANSPORT[cur.transport].open && cur.flex.mode && curAqi > 100 && remaining >= TRANSIT_COST * 1) {
      const fare = TRANSIT_COST;
      remaining -= fare; spent += fare;
      placed[idx] = { ...cur, transport: 'metro', duration: Math.round(cur.duration * 1.15), switchedMode: true };
      changes.push({ id: it.id, title: it.title, type: 'Changed transport', detail: `${TRANSPORT[cur.transport].label} → Metro`, reason: `AQI averages about ${Math.round(curAqi)} on this trip; an enclosed ride lowers the assumed environment factor from 1.0 to 0.4.`, cost: fare });
      return;
    }

    // 4) Open-air commute/activity at elevated AQI → mask
    if (isOutdoorish(placed[idx]) && curAqi > 100) {
      const p = placed[idx];
      if (!maskBought && remaining >= MASK_COST) { maskBought = true; remaining -= MASK_COST; spent += MASK_COST; }
      if (maskBought && p.kind !== 'outdoorExercise') {
        const already = changes.find((c) => c.type === 'Respirator');
        placed[idx] = { ...p, mitigation: 0.5 };
        changes.push({ id: it.id, title: it.title, type: 'Respirator', detail: 'Wear a well-fitted N95/FFP2', reason: `AQI averages about ${Math.round(curAqi)}. Assumed to halve inhaled particles with a good fit.`, cost: already ? 0 : MASK_COST });
      } else if (!maskBought && p.kind !== 'outdoorExercise') {
        changes.push({ id: it.id, title: it.title, type: 'Skipped (budget)', detail: 'Respirator not applied', reason: `A respirator (about ₹${MASK_COST}) would help here, but it exceeds your extra budget.`, cost: 0, info: true });
      }
    }

    // 5) Indoor combustion sources → ventilation
    if (cur.kind === 'indoor' && cur.sources.length && !cur.switchedIndoor) {
      const hr = Math.floor(toMin(cur.time) / 60);
      const o = aqi24[hr];
      placed[idx] = { ...cur, ventilated: true };
      changes.push({ id: it.id, title: it.title, type: 'Ventilated', detail: 'Exhaust fan / chimney on', reason: `Smoke sources indoors raise particle levels. ${o > 150 ? 'Use the exhaust only; outdoor air at this hour is too polluted to open windows.' : 'Venting out the smoke is worth more than the small outdoor intake at this hour.'}`, cost: 0 });
    }
  });

  const real = changes.filter((c) => !c.info);
  return { items: placed, changes, actionsChanged: real.length, spent };
}
