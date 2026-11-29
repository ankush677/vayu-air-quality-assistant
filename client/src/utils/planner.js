/**
 * Deterministic Q&A-based daily planner.
 * Builds a pollution-aware schedule directly from the user's answers and
 * the current/hourly AQI forecast — no external AI service required.
 */

const pad = (n) => String(n).padStart(2, '0');

export const ROLES = [
  'College student',
  'School student',
  'Office worker',
  'Gig / delivery worker',
  'Outdoor worker',
  'Homemaker',
  'Retired',
];

export const SENSITIVITY_OPTIONS = [
  { id: 'elderly', label: 'Elderly at home' },
  { id: 'children', label: 'Young children' },
  { id: 'asthma', label: 'Asthma / breathing sensitivity' },
];

export const COMMUTES = [
  'Two-wheeler',
  'Walking',
  'Bicycle',
  'Auto-rickshaw',
  'Bus',
  'Metro',
  'Car',
  'Work from home',
];

export const OUTDOOR_OPTIONS = [
  { id: 'none', label: 'No outdoor activity' },
  { id: 'walk', label: 'Morning walk / jog' },
  { id: 'sport', label: 'Evening sport / cricket' },
  { id: 'gym', label: 'Indoor gym / yoga' },
  { id: 'errands', label: 'Market / errands' },
];

export const INDOOR_SOURCES = [
  'Gas stove',
  'Wood / biomass',
  'Incense',
  'Mosquito coil',
  'Smoking',
  'Poor ventilation',
];

export const HOME_TOOLS = [
  'Exhaust fan / chimney',
  'Air purifier',
  'AC (recirculation)',
  'Only windows & fans',
];

export const BUDGET_PRESETS = [
  { value: 0, label: '₹0 (Free only)' },
  { value: 100, label: '₹100 (N95 mask)' },
  { value: 300, label: '₹300' },
  { value: 500, label: '₹500+' },
];

export const DEFAULT_ANSWERS = {
  role: 'College student',
  sensitivities: [],
  commuteType: 'Two-wheeler',
  departTime: '08:00',
  returnTime: '16:00',
  commuteMinutes: 40,
  commuteFlexible: false,
  outdoorType: 'none',
  outdoorTime: '18:00',
  outdoorNote: '',
  indoorSources: [],
  homeTools: ['Only windows & fans'],
  budget: 0,
  constraints: '',
};

export const EXAMPLE_ANSWERS = {
  role: 'College student',
  sensitivities: [],
  commuteType: 'Two-wheeler',
  departTime: '08:00',
  returnTime: '16:00',
  commuteMinutes: 40,
  commuteFlexible: false,
  outdoorType: 'sport',
  outdoorTime: '18:00',
  outdoorNote: 'Cricket with friends',
  indoorSources: ['Gas stove'],
  homeTools: ['Exhaust fan / chimney'],
  budget: 0,
  constraints: 'Fixed college timings, 0 extra budget.',
};

function hourFromHHMM(hhmm, fallback) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  return m ? Math.min(23, Math.max(0, Number(m[1]))) : fallback;
}

function aqiAt(hourly, hour, fallback) {
  const hit = (hourly || []).find((h) => h.hour === hour && h.aqi !== null);
  return hit ? hit.aqi : fallback;
}

function riskFor(aqi, vulnerable) {
  if (aqi === null || aqi === undefined) return 'moderate';
  let level = aqi > 150 ? 2 : aqi > 100 ? 1.5 : aqi > 50 ? 1 : 0;
  if (vulnerable && level < 2) level += 0.5;
  return level >= 2 ? 'high' : level >= 1 ? 'moderate' : 'low';
}

function buildCommuteRec({ openCommute, canSpend, commuteType, commuteFlexible, aqi }) {
  if (commuteType === 'Work from home') {
    return 'No commute today. Keep exterior doors and windows closed during peak traffic hours.';
  }
  if (!openCommute) {
    return 'Keep your usual commute. Use vehicle recirculation mode or sit away from open windows in heavy traffic.';
  }
  if (canSpend && aqi > 100) {
    return 'Wear a snug-fitting N95/FFP2 respirator for the ride. Fit around the nose bridge matters most.';
  }
  if (commuteFlexible && aqi > 150) {
    return 'Shift departure by 30–45 minutes toward cleaner forecast hours if possible, and pick lower-traffic side lanes.';
  }
  return 'Keep your commute as planned. Choose lower-traffic lanes when similar in distance and avoid idling behind exhaust.';
}

export function buildQAPlan({ answers, context, feedback = [] }) {
  const a = { ...DEFAULT_ANSWERS, ...answers };
  const vulnerable = a.sensitivities.length > 0;
  const base = context?.current?.aqi ?? 120;
  const hourly = context?.hourly || [];
  const bw = context?.bestWindow;
  const bwText = bw
    ? `${pad(bw.startHour)}:00–${pad(bw.endHour)}:00 (avg AQI ~${Math.round(bw.avgAqi)})`
    : 'the lowest-AQI hours in the forecast';

  const wfh = a.commuteType === 'Work from home';
  const openCommute = /walking|bicycle|two-wheeler|auto-rickshaw/i.test(a.commuteType);
  const budget = Math.max(0, Number(a.budget) || 0);
  const canSpend = budget >= 100;
  const hasPurifier = a.homeTools.includes('Air purifier');
  const hasExhaust = a.homeTools.includes('Exhaust fan / chimney');
  const hasAC = a.homeTools.includes('AC (recirculation)');

  const departHour = hourFromHHMM(a.departTime, 8);
  const returnHour = hourFromHHMM(a.returnTime, 16);
  const outdoorHour = hourFromHHMM(a.outdoorTime, 18);

  const aqiDawn = aqiAt(hourly, 6, base);
  const aqiDepart = aqiAt(hourly, departHour, base);
  const aqiMid = aqiAt(hourly, 12, base);
  const aqiReturn = aqiAt(hourly, returnHour, base);
  const aqiOut = aqiAt(hourly, outdoorHour, base);

  const items = [
    {
      time: '06:30',
      activity: 'Morning air check & ventilation',
      risk: riskFor(aqiDawn, vulnerable),
      recommendation:
        aqiDawn > 100
          ? 'Keep windows closed early in the morning; particle levels often peak around dawn.'
          : 'Air looks manageable this early—a brief 10-minute window opening is fine.',
      reason: `Morning AQI is around ${Math.round(aqiDawn)} in ${context?.location || 'your area'}.`,
      alternative: `If the room feels stuffy, ventilate for 5–10 minutes during ${bwText}.`,
      estimatedCost: 0,
      impact: 'Prevents trapping high-pollution morning air indoors.',
    },
  ];

  if (wfh) {
    items.push({
      time: '09:00',
      activity: 'Home workspace setup',
      risk: riskFor(aqiDepart, vulnerable),
      recommendation: hasPurifier
        ? 'Run your air purifier on medium in your work room with doors closed.'
        : hasAC
          ? 'Use AC on recirculation mode with windows shut if outdoor AQI is above 100.'
          : 'Keep roadside windows shut and work in an inner room away from street dust.',
      reason: `Working from home avoids ~${Math.round(aqiDepart)} AQI traffic exposure.`,
      alternative: 'Wipe desk surfaces with a damp cloth instead of dry dusting.',
      estimatedCost: 0,
      impact: 'Keeps indoor particle build-up low during work hours.',
    });
  } else {
    items.push({
      time: a.departTime || '08:00',
      activity: `Morning commute (${a.commuteType}, ${a.commuteMinutes} min)`,
      risk: riskFor(aqiDepart, vulnerable),
      recommendation: buildCommuteRec({
        openCommute,
        canSpend,
        commuteType: a.commuteType,
        commuteFlexible: a.commuteFlexible,
        aqi: aqiDepart,
      }),
      reason: `Forecast AQI is ~${Math.round(aqiDepart)} at departure.${a.commuteFlexible ? '' : ' Commute marked as fixed, so timing is kept.'}`,
      alternative: openCommute
        ? 'A clean cloth or scarf over nose and mouth offers minor relief if a mask is unavailable.'
        : 'Keep the same route and sit away from open doors/windows.',
      estimatedCost: openCommute && canSpend && aqiDepart > 100 ? 100 : 0,
      impact: 'May reduce inhaled traffic particles during your trip.',
    });
  }

  items.push({
    time: '12:30',
    activity: 'Midday break & hydration',
    risk: riskFor(aqiMid, vulnerable),
    recommendation:
      aqiMid > 120
        ? 'Take lunch indoors and avoid lingering near busy roads.'
        : `Forecast AQI is ~${Math.round(aqiMid)}. A short outdoor break is okay if you feel comfortable.`,
    reason: `Midday AQI is around ${Math.round(aqiMid)}; staying hydrated helps clear airways.`,
    alternative: 'Keep any midday errands under 10 minutes.',
    estimatedCost: 0,
    impact: 'Limits unnecessary midday exposure.',
  });

  if (!wfh) {
    items.push({
      time: a.returnTime || '16:00',
      activity: `Return commute (${a.commuteType})`,
      risk: riskFor(aqiReturn, vulnerable),
      recommendation: buildCommuteRec({
        openCommute,
        canSpend,
        commuteType: a.commuteType,
        commuteFlexible: a.commuteFlexible,
        aqi: aqiReturn,
      }),
      reason: `Forecast AQI is ~${Math.round(aqiReturn)} on the way back; evening traffic adds local emissions.`,
      alternative: a.commuteFlexible
        ? 'Leave 20–30 minutes earlier to beat peak traffic.'
        : 'Wash your face and rinse your nose/throat with plain water once home.',
      estimatedCost: 0,
      impact: 'Reuses your existing mask/routine at zero extra cost.',
    });
  }

  if (a.outdoorType !== 'none') {
    const labelMap = {
      walk: 'Morning walk / jog',
      sport: a.outdoorNote?.trim() || 'Outdoor sport / cricket',
      gym: 'Indoor gym / yoga',
      errands: a.outdoorNote?.trim() || 'Market / errands',
    };
    const isIndoorGym = a.outdoorType === 'gym';
    const highOut = aqiOut > 150;
    items.push({
      time: a.outdoorTime || '18:00',
      activity: labelMap[a.outdoorType] || 'Outdoor activity',
      risk: isIndoorGym ? 'low' : riskFor(aqiOut, vulnerable),
      recommendation: isIndoorGym
        ? 'Good choice keeping exercise indoors today. Stay hydrated and avoid poorly ventilated basements.'
        : highOut
          ? `AQI is forecast around ${Math.round(aqiOut)} at this hour. Move this to ${bwText}, shorten it, or switch to light indoor stretching.`
          : `Forecast AQI is ~${Math.round(aqiOut)}. Keep intensity moderate and take short water breaks.`,
      reason: isIndoorGym
        ? 'Indoor workouts avoid heavy breathing of outdoor PM2.5.'
        : 'Heavy exertion multiplies breathing rate, increasing total particles inhaled.',
      alternative: '20–30 minutes of bodyweight or stretching indoors (free).',
      estimatedCost: 0,
      impact: 'Reduces peak particle intake during exertion.',
    });
  }

  const hasSmoke = a.indoorSources.length > 0;
  items.push({
    time: '20:00',
    activity: hasSmoke ? 'Dinner prep & indoor air control' : 'Evening & dinner',
    risk: hasSmoke ? 'moderate' : 'low',
    recommendation: hasSmoke
      ? `${hasExhaust ? 'Run your exhaust fan/chimney' : 'Keep the kitchen door shut and crack a window briefly if needed'} while cooking; skip incense or coils tonight.`
      : 'Keep windows closed if evening outdoor AQI is rising.',
    reason: hasSmoke
      ? `You noted: ${a.indoorSources.join(', ')}. Indoor combustion spikes PM2.5 quickly.`
      : 'No major indoor smoke sources selected.',
    alternative: 'Cover pans while cooking and keep bedroom doors closed so cooking fumes do not drift.',
    estimatedCost: 0,
    impact: 'Protects sleeping rooms from indoor smoke.',
  });

  items.push({
    time: '22:00',
    activity: 'Bedtime & overnight air',
    risk: vulnerable ? 'moderate' : 'low',
    recommendation: `Keep bedroom windows closed overnight.${hasPurifier ? ' Run the air purifier on sleep/low mode.' : ''}${vulnerable ? ' Check on elderly family members, children, or anyone with breathing sensitivity.' : ''}`,
    reason: 'Cooler night air often traps particles close to the ground overnight.',
    alternative: 'Damp-mop bedroom floors instead of dry sweeping before sleep.',
    estimatedCost: 0,
    impact: 'Supports cleaner overnight air at no extra cost.',
  });

  const sorted = items
    .sort((x, y) => x.time.localeCompare(y.time))
    .map((item, idx) => ({
      ...item,
      id: `qa${Date.now().toString(36)}${idx}`,
      done: false,
    }));

  for (const f of feedback) {
    const hit = sorted.find(
      (i) =>
        i.activity.toLowerCase().includes(f.activity.toLowerCase()) ||
        f.activity.toLowerCase().includes(i.activity.toLowerCase())
    );
    if (hit) {
      hit.recommendation = `Adjusted for "${f.reason || 'your constraint'}": keep your routine as-is and use the low-effort fallback — ${hit.alternative}`;
      hit.estimatedCost = 0;
    }
  }

  const sensitivityNote = vulnerable ? ` · Extra care for ${a.sensitivities.join(', ')}` : '';
  return {
    mode: 'qa',
    generatedAt: new Date().toISOString(),
    summary: `Q&A plan for ${a.role} in ${context?.location || 'your city'} (AQI ${context?.current?.aqi != null ? Math.round(context.current.aqi) : '--'}${context?.dataSource === 'demo' ? ', sample data' : ''}). Respects your ${a.commuteFlexible ? 'flexible' : 'fixed'} ${a.commuteType.toLowerCase()} routine and ₹${budget} extra budget${sensitivityNote}.`,
    items: sorted,
  };
}
