/** Indoor Air Detective knowledge base. Educational only, not a measurement. */
export const ROOMS = [
  { id: 'kitchen', label: 'Kitchen', x: 10, y: 10, w: 170, h: 120 },
  { id: 'living', label: 'Living room', x: 190, y: 10, w: 200, h: 120 },
  { id: 'bedroom', label: 'Bedroom', x: 10, y: 140, w: 170, h: 120 },
  { id: 'balcony', label: 'Balcony', x: 190, y: 140, w: 200, h: 120 },
];

export const FACTORS = [
  { id: 'gas', label: 'Gas stove cooking', room: 'kitchen', base: 2,
    why: 'Burning gas releases fine particles and nitrogen dioxide, which build up fast in small kitchens.',
    solution: 'Run the exhaust fan or chimney during and 10 minutes after cooking, and keep the kitchen door closed.', cost: '₹0 if you already have a fan; ₹300–800 for a basic exhaust fan',
    alt: 'Crack a window opposite the stove only when outdoor AQI is below about 100; cook with lids on to cut vapour and smoke.' },
  { id: 'biomass', label: 'Wood / biomass cooking', room: 'kitchen', base: 3,
    why: 'Wood and dung smoke is rich in fine particles and carbon monoxide, among the largest household sources.',
    solution: 'Move the stove outdoors or under a vented hood, and use a drier fuel to cut smoke.', cost: '₹0 to move outdoors; ₹1,500–3,000 for an improved chulha',
    alt: 'Cook in a separate, well-ventilated space and keep children and elders out of the room while it burns.' },
  { id: 'incense', label: 'Incense / agarbatti', room: 'living', base: 2,
    why: 'Incense smoke releases fine particles and volatile compounds that linger in closed rooms.',
    solution: 'Light it in a ventilated spot (near a window or on the balcony) and burn less at a time.', cost: '₹0',
    alt: 'Use a diya with ghee or flower offerings in bedrooms and small closed spaces.' },
  { id: 'coil', label: 'Mosquito coils', room: 'bedroom', base: 3,
    why: 'One burning coil can emit as many fine particles as many cigarettes, and it often burns in sleeping rooms.',
    solution: 'Replace coils with window nets or a plug-in vaporiser, and never burn a coil in a closed bedroom.', cost: '₹150–400 for nets/vaporiser',
    alt: 'Use a bed net (₹200–500) or a fan to keep mosquitoes away at night.' },
  { id: 'smoking', label: 'Smoking indoors', room: 'living', base: 3,
    why: 'Tobacco smoke is a major source of fine particles and toxic compounds, and it settles on surfaces.',
    solution: 'Make the home smoke-free: smoke outside, away from windows and doors.', cost: '₹0',
    alt: 'If a full stop is not possible, smoke on the balcony with the door shut behind you, never in bedrooms.' },
  { id: 'dust', label: 'Dust buildup', room: 'bedroom', base: 1,
    why: 'Dust on floors, curtains and bedding gets stirred up and breathed in, especially at night.',
    solution: 'Wipe with a damp cloth and wash bedding weekly in hot water.', cost: '₹0–100',
    alt: 'Use a clean damp towel over a broom head, or vacuum with a HEPA filter if you have access to one.' },
  { id: 'cleaning', label: 'Dry sweeping / strong cleaners', room: 'living', base: 2,
    why: 'Dry sweeping lifts settled dust; sprays and phenyl-type cleaners release irritating vapours.',
    solution: 'Damp-mop instead of sweeping, and use less strongly scented cleaners with a window open (when outdoor AQI allows).', cost: '₹0–50',
    alt: 'Use plain soap-and-water mixes for daily cleaning.' },
  { id: 'ventilation', label: 'Poor ventilation', room: 'living', base: 2,
    why: 'Without air exchange, cooking and body-generated pollutants and humidity accumulate indoors.',
    solution: 'Ventilate in short bursts during the lowest-AQI outdoor hours rather than leaving windows open all day.', cost: '₹0',
    alt: 'Use an existing ceiling or exhaust fan for 10 minutes after cooking or cleaning.' },
  { id: 'pets', label: 'Pets (dander and fur)', room: 'living', base: 1,
    why: 'Pet dander and fur add allergens and trapped dust, especially on soft furniture.',
    solution: 'Groom pets regularly, wash their bedding weekly and keep them off beds.', cost: '₹0–200',
    alt: 'Cover sofas with washable throws and wash them every week.' },
  { id: 'windows', label: 'Outdoor air entering through windows', room: 'balcony', base: 2,
    why: 'When outdoor air is polluted, open windows and door gaps bring those particles inside.',
    solution: 'Keep windows closed during high-AQI hours, then ventilate during the lowest-AQI window of the day.', cost: '₹0 (₹50–150 for door and window draught strips)',
    alt: 'Hang a damp cloth or curtain over an open window on the side facing traffic to trap some coarse dust.' },
];

export const QUESTIONS = [
  { id: 'exhaust', text: 'Does your kitchen have an exhaust fan or chimney?', options: [['yes', 'Yes'], ['no', 'No']] },
  { id: 'vulnerable', text: 'Do children, older adults or people with asthma or heart conditions live in the home?', options: [['yes', 'Yes'], ['no', 'No']] },
  { id: 'windows', text: 'How often are your windows open?', options: [['often', 'Most of the day'], ['sometimes', 'Morning and evening'], ['rarely', 'Rarely']] },
  { id: 'purifier', text: 'Do you have an air purifier?', options: [['yes', 'Yes'], ['no', 'No']] },
];

const LEVELS = [{ min: 4, key: 'high', label: 'High', weight: 3, color: '#ef4444' }, { min: 3, key: 'medium', label: 'Medium', weight: 2, color: '#fb923c' }, { min: 0, key: 'low', label: 'Low', weight: 1, color: '#facc15' }];

/** Build the assessed source list from the selections and answers. outdoor = { aqi, bestWindowLabel } */
export function buildSources(selected, answers, outdoor) {
  return FACTORS.filter((f) => selected.includes(f.id)).map((f) => {
    let score = f.base;
    const notes = [];
    if (answers.vulnerable === 'yes') { score += 1; notes.push('Raised because vulnerable people live in the home.'); }
    if ((f.id === 'gas' || f.id === 'biomass') && answers.exhaust === 'no') { score += 1; notes.push('Raised because there is no exhaust fan or chimney.'); }
    if (f.id === 'windows') {
      if (answers.windows === 'often') { score += 1; notes.push('Raised because windows are open most of the day.'); }
      if (answers.windows === 'rarely') { score -= 1; notes.push('Lowered because windows are rarely open.'); }
    }
    if (answers.purifier === 'yes' && ['dust', 'pets', 'windows', 'ventilation'].includes(f.id)) { score -= 1; notes.push('Lowered because you have an air purifier.'); }
    const lvl = LEVELS.find((l) => score >= l.min);
    let solution = f.solution;
    if (f.id === 'windows' && outdoor?.aqi != null) solution = `Outdoor AQI is ${Math.round(outdoor.aqi)} right now. ${outdoor.aqi > 100 ? 'Keep windows closed now' : 'Short ventilation is fine now'}${outdoor.bestWindowLabel ? `, and open them mainly during ${outdoor.bestWindowLabel}, the lowest-AQI window of the day.` : '.'}`;
    if (f.id === 'ventilation' && outdoor?.bestWindowLabel) solution = `${f.solution} Today's lowest-AQI window is ${outdoor.bestWindowLabel}.`;
    return { ...f, score, level: lvl, solution, notes };
  }).sort((a, b) => b.score - a.score);
}

export function indoorProgress(selected, answers, resolved) {
  const src = buildSources(selected, answers, null);
  const total = src.reduce((a, s) => a + s.level.weight, 0);
  const done = src.filter((s) => resolved.includes(s.id)).reduce((a, s) => a + s.level.weight, 0);
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0, count: src.length, resolvedCount: src.filter((s) => resolved.includes(s.id)).length };
}
