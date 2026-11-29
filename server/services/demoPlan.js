/**
 * Rule-based DEMO planner used only when no Gemini API key is configured.
 * Output is deterministic and clearly labelled "demo" by the route. It is NOT AI-generated.
 */

const pad = (n) => String(n).padStart(2, '0');
const toHHMM = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

function parseTimes(text) {
  const out = [];
  const re = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/gi;
  let m;
  while ((m = re.exec(text))) {
    let h = Number(m[1]) % 12;
    if (m[3].toLowerCase() === 'pm') h += 12;
    out.push({ min: h * 60 + Number(m[2] || 0), pm: m[3].toLowerCase() === 'pm' });
  }
  return out;
}

function aqiAt(hourly, hour, fallback) {
  const hit = hourly.find((h) => h.hour === hour && h.aqi !== null);
  return hit ? hit.aqi : fallback;
}

const riskFor = (aqi, vulnerable) => {
  if (aqi === null || aqi === undefined) return 'moderate';
  let level = aqi > 150 ? 2 : aqi > 100 ? 1.5 : aqi > 50 ? 1 : 0;
  if (vulnerable && level < 2) level += 0.5;
  return level >= 2 ? 'high' : level >= 1 ? 'moderate' : 'low';
};

export function buildDemoPlan({ profile, context, feedback }) {
  const vulnerable = profile.hasElderly || profile.hasChildren;
  const base = context.current.aqi ?? 120;
  const times = parseTimes(`${profile.schedule} ${profile.outdoorActivities}`);
  const outMin = (times.find((t) => !t.pm) || { min: 8 * 60 }).min;
  const pms = times.filter((t) => t.pm);
  const backMin = (pms[0] || { min: 16 * 60 }).min;
  const eveMin = (pms.find((t) => t.min > backMin + 30) || { min: 18 * 60 }).min;
  const hasOutdoor = /cricket|run|jog|walk|football|play|gym|yoga|cycle|sport|badminton/i.test(`${profile.outdoorActivities} ${profile.schedule}`);
  const openCommute = /bike|bicycle|scooter|two|walk|auto|rickshaw/i.test(profile.commuteType);
  const sources = profile.indoorSources;
  const canSpend = profile.budget >= 100;
  const bw = context.bestWindow;
  const bwText = bw ? `${pad(bw.startHour)}:00-${pad(bw.endHour)}:00 (avg AQI about ${Math.round(bw.avgAqi)})` : 'the lowest-AQI hours in the forecast';
  const aqiOut = aqiAt(context.hourly, Math.floor(outMin / 60), base);
  const aqiBack = aqiAt(context.hourly, Math.floor(backMin / 60), base);
  const aqiEve = aqiAt(context.hourly, Math.floor(eveMin / 60), base);

  const commuteRec = (aqi) => {
    if (!openCommute) return 'Keep your usual commute. Keep vehicle windows or vents on recirculation in heavy traffic where available.';
    if (canSpend) return 'Keep your commute as planned and wear a well-fitted N95/FFP2-type respirator. A snug fit matters more than the rating.';
    return 'Keep your commute as planned. Choose the lower-traffic lane or road when the distance is similar, and avoid idling right behind exhaust.';
  };

  let items = [
    {
      time: '06:30', activity: 'Wake up and air check',
      risk: riskFor(aqiAt(context.hourly, 6, base), vulnerable),
      recommendation: aqiAt(context.hourly, 6, base) > 100 ? 'Keep windows closed this early; outdoor air is usually at its worst around dawn in smog season.' : 'A short window opening is fine if you want fresh air.',
      reason: `Early-morning AQI near ${Math.round(aqiAt(context.hourly, 6, base))} in the data provided.`,
      alternative: 'If the room feels stuffy, open a window for 5 minutes during the best window later in the day.',
      estimatedCost: 0, impact: 'Avoids pulling peak early-morning outdoor air indoors.',
    },
    {
      time: toHHMM(outMin), activity: `Commute out (${profile.commuteType})`,
      risk: riskFor(aqiOut, vulnerable),
      recommendation: commuteRec(aqiOut),
      reason: `Forecast AQI around ${Math.round(aqiOut)} at departure.${profile.commuteFlexible ? '' : ' You marked your commute as fixed, so it is not changed.'}`,
      alternative: openCommute ? 'Scarf or cloth over nose and mouth is better than nothing, though it filters far less than a respirator.' : 'Take the same route; no extra action needed.',
      estimatedCost: openCommute && canSpend ? 100 : 0,
      impact: 'May reduce inhaled particles on the commute. The size of the benefit depends on fit and traffic.',
    },
    {
      time: '12:30', activity: 'Midday indoors',
      risk: 'low',
      recommendation: 'Stay indoors where possible and keep doors and windows shut at lunch if AQI is high.',
      reason: 'Indoor air tends to be lower in particles than roadside outdoor air when windows are closed.',
      alternative: 'If you must step out, keep it under 10 minutes.',
      estimatedCost: 0, impact: 'Reduces unnecessary outdoor minutes.',
    },
    {
      time: toHHMM(backMin), activity: `Commute back (${profile.commuteType})`,
      risk: riskFor(aqiBack, vulnerable),
      recommendation: commuteRec(aqiBack),
      reason: `Forecast AQI around ${Math.round(aqiBack)} on the way home; evening traffic adds to local particles.`,
      alternative: 'Leave 20 to 30 minutes earlier or later only if your schedule allows it.',
      estimatedCost: 0, impact: 'Re-use the same mask or routine; no extra cost.',
    },
  ];

  if (hasOutdoor) {
    const bad = aqiEve > 150;
    items.push({
      time: toHHMM(eveMin), activity: 'Outdoor activity / sport',
      risk: riskFor(aqiEve, vulnerable),
      recommendation: bad
        ? `AQI is forecast around ${Math.round(aqiEve)} at this time. Move it to ${bwText}, or do a lighter indoor session today.`
        : `Forecast AQI around ${Math.round(aqiEve)}. Keep it moderate in intensity and take rest breaks.`,
      reason: 'Hard exercise multiplies how much air you breathe, so the pollution you take in rises with intensity.',
      alternative: 'Bodyweight or stretching session at home (free), 30 minutes.',
      estimatedCost: 0, impact: 'Lower intensity or a cleaner window can reduce exposure during exertion.',
    });
  }

  const cookTimes = sources.length ? 'dinner prep' : 'Dinner';
  items.push({
    time: '20:00', activity: sources.length ? 'Cooking (indoor smoke sources)' : 'Dinner',
    risk: sources.length ? 'moderate' : 'low',
    recommendation: sources.length
      ? `Use the exhaust fan or chimney during ${cookTimes}; keep the kitchen door closed so smoke does not drift to bedrooms.`
      : 'No special action needed.',
    reason: sources.length ? `You listed: ${sources.join(', ')}. Cooking and burning sources can raise indoor particles quickly.` : 'No indoor sources listed.',
    alternative: 'If there is no exhaust, crack a kitchen window only when outdoor AQI is below about 100.',
    estimatedCost: 0, impact: 'Limits indoor smoke from spreading into rooms where you sleep.',
  });
  items.push({
    time: '22:00', activity: 'Bedtime routine',
    risk: vulnerable ? 'moderate' : 'low',
    recommendation: `Keep bedroom windows closed overnight.${vulnerable ? ' Check on the elderly or children at home for cough or breathing discomfort.' : ''}`,
    reason: 'Particle levels often stay elevated overnight in winter smog.',
    alternative: 'Damp-mop or wipe surfaces instead of dry sweeping before bed.',
    estimatedCost: 0, impact: 'Supports cleaner sleeping air at no cost.',
  });

  items = items.sort((a, b) => a.time.localeCompare(b.time)).map((i, idx) => ({ ...i, id: `d${Date.now().toString(36)}${idx}`, done: false }));

  for (const f of feedback) {
    const hit = items.find((i) => i.activity.toLowerCase().includes(f.activity.toLowerCase()) || f.activity.toLowerCase().includes(i.activity.toLowerCase()));
    if (hit) {
      hit.recommendation = `Noted that you cannot do the earlier suggestion${f.reason ? ` (${f.reason})` : ''}. Keep the activity as it is and use the lowest-effort mitigation: ${hit.alternative}`;
      hit.alternative = 'Keep your usual routine and reduce time spent outdoors where you can.';
      hit.estimatedCost = 0;
    }
  }

  return {
    summary: `Demo-mode plan for ${context.location || profile.location}. Current AQI ${context.current.aqi ?? 'n/a'}${context.dataSource === 'demo' ? ' (sample data)' : ''}. Built from simple rules that respect your ${profile.commuteFlexible ? 'flexible' : 'fixed'} commute and INR ${profile.budget} extra budget.`,
    items,
  };
}
