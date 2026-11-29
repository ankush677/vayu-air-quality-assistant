export const MISSIONS = [
  { id: 'trips', title: 'Combine unnecessary trips', desc: 'Merge two errands into one outing to cut time in traffic.', xp: 30, tag: 'Commute' },
  { id: 'smoke', title: 'Avoid one indoor smoke source today', desc: 'Skip incense, a coil or indoor smoking for the day.', xp: 40, tag: 'Home' },
  { id: 'share', title: 'Share today\u2019s air-quality warning', desc: 'Send the AQI and best outdoor window to a friend or family group.', xp: 25, tag: 'Community' },
  { id: 'commute', title: 'Choose a cleaner commute', desc: 'Use metro, bus, carpool or an off-peak route for one trip.', xp: 50, tag: 'Commute' },
  { id: 'vulnerable', title: 'Check on a vulnerable family member', desc: 'Ask an elder, child\u2019s guardian or asthma patient how they are breathing today.', xp: 35, tag: 'Care' },
  { id: 'outdoor', title: 'Make a pollution-aware outdoor decision', desc: 'Move or shorten an outdoor activity using the forecast.', xp: 45, tag: 'Planning' },
];

export const BADGES = [
  { id: 'first', title: 'First breath', desc: 'Complete your first mission', test: (s) => s.total >= 1 },
  { id: 'streak3', title: 'Three-day streak', desc: 'Stay active 3 days in a row', test: (s) => s.streak >= 3 },
  { id: 'five', title: 'Clean-air regular', desc: 'Complete 5 missions', test: (s) => s.total >= 5 },
  { id: 'replay', title: 'Time traveller', desc: 'Run Replay My Day', test: (s) => s.replays >= 1 },
  { id: 'planner', title: 'Planner', desc: 'Save a daily plan', test: (s, x) => x.savedPlans >= 1 },
  { id: 'detective', title: 'Detective', desc: 'Resolve 3 indoor sources', test: (s, x) => x.resolved >= 3 },
];

export const SAMPLE_LEADERBOARD = [
  { name: 'Aarav S.', xp: 960 }, { name: 'Meera K.', xp: 840 }, { name: 'Rohan P.', xp: 720 },
  { name: 'Ishita D.', xp: 610 }, { name: 'Kabir M.', xp: 450 }, { name: 'Sana R.', xp: 330 },
];

export const todayStr = () => new Date().toLocaleDateString('en-CA');
export const yesterdayStr = () => new Date(Date.now() - 86400000).toLocaleDateString('en-CA');
export const weekStartStr = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString('en-CA'); };

export const INITIAL_STATS = { xp: 0, streak: 0, lastDate: null, total: 0, replays: 0, doneDate: null, done: [], weekStart: null, weekCount: 0 };

export function completeMission(stats, mission) {
  const today = todayStr();
  const s = { ...stats };
  if (s.doneDate !== today) { s.doneDate = today; s.done = []; }
  if (s.done.includes(mission.id)) return s;
  s.done = [...s.done, mission.id];
  s.xp += mission.xp;
  s.total += 1;
  if (s.lastDate !== today) s.streak = s.lastDate === yesterdayStr() ? s.streak + 1 : 1;
  s.lastDate = today;
  const ws = weekStartStr();
  if (s.weekStart !== ws) { s.weekStart = ws; s.weekCount = 0; }
  s.weekCount += 1;
  return s;
}

export function normaliseStats(stats) {
  const today = todayStr();
  const s = { ...stats };
  if (s.doneDate !== today) { s.done = []; }
  const ws = weekStartStr();
  if (s.weekStart !== ws) s.weekCount = 0;
  if (s.lastDate && s.lastDate !== today && s.lastDate !== yesterdayStr()) s.streak = 0;
  return s;
}

export const levelOf = (xp) => ({ level: Math.floor(xp / 200) + 1, into: xp % 200, next: 200 });

export function actionScore({ plan, indoor, indoorStats, stats }) {
  const items = plan?.items || [];
  const planPct = items.length ? items.filter((i) => i.done).length / items.length : 0;
  const missionPct = stats.done.length / MISSIONS.length;
  const indoorPct = indoorStats.total ? indoorStats.done / indoorStats.total : 0;
  const parts = [
    { id: 'plan', label: 'Plan activities done', weight: 40, pct: planPct, detail: items.length ? `${items.filter((i) => i.done).length} of ${items.length}` : 'No plan yet' },
    { id: 'missions', label: 'Missions completed today', weight: 40, pct: missionPct, detail: `${stats.done.length} of ${MISSIONS.length}` },
    { id: 'indoor', label: 'Indoor sources resolved', weight: 20, pct: indoorPct, detail: indoorStats.count ? `${indoorStats.resolvedCount} of ${indoorStats.count}` : 'No home check yet' },
  ];
  return { score: Math.round(parts.reduce((a, p) => a + p.weight * p.pct, 0)), parts };
}
