import { motion } from 'framer-motion';
import { Flame, Trophy, Check, Users, Award, Zap, CalendarRange } from 'lucide-react';
import { Card, CardTitle, DemoTag, PageHeader } from '../components/ui';
import { useApp } from '../context/AppContext';
import { BADGES, MISSIONS, SAMPLE_LEADERBOARD, completeMission, levelOf } from '../utils/missions';

const WEEK_GOAL = 12;
const TEAM_GOAL = 30;

export default function Missions() {
  const { stats, setStats, savedPlans, indoor, prefs, toast } = useApp();
  const lv = levelOf(stats.xp);
  const extras = { savedPlans: savedPlans.length, resolved: indoor.resolved.length };
  const done = (id) => stats.done.includes(id);
  const finish = (m) => { setStats(completeMission(stats, m)); toast(`+${m.xp} XP`, m.title, 'success'); };

  const board = [...SAMPLE_LEADERBOARD.map((x) => ({ ...x, you: false })), { name: `${prefs.name} (you)`, xp: stats.xp, you: true }].sort((a, b) => b.xp - a.xp);
  const team = [{ name: `${prefs.name} (you)`, n: stats.weekCount, you: true }, { name: 'Family member A', n: 7 }, { name: 'Family member B', n: 4 }];
  const teamTotal = team.reduce((a, t) => a + t.n, 0);

  return (
    <>
      <PageHeader title="Community clean-air missions" subtitle="Small daily actions that cut exposure for you and the people around you." />
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card><p className="flex items-center gap-2 text-xs text-slate-400"><Zap size={14} className="text-accent" />Level {lv.level}</p><p className="mt-1 font-display text-3xl font-semibold text-white">{stats.xp}<span className="ml-1 text-sm text-slate-500">XP</span></p>
              <div className="mt-3 h-1.5 rounded-full bg-white/[0.07]"><motion.div className="h-full rounded-full bg-accent" animate={{ width: `${(lv.into / lv.next) * 100}%` }} /></div><p className="mt-1.5 text-[11px] text-slate-500">{lv.next - lv.into} XP to level {lv.level + 1}</p></Card>
            <Card><p className="flex items-center gap-2 text-xs text-slate-400"><Flame size={14} className="text-orange-400" />Streak</p><p className="mt-1 font-display text-3xl font-semibold text-white">{stats.streak}<span className="ml-1 text-sm text-slate-500">day{stats.streak === 1 ? '' : 's'}</span></p><p className="mt-3 text-[11px] text-slate-500">Complete one mission a day to keep it going.</p></Card>
            <Card><p className="flex items-center gap-2 text-xs text-slate-400"><Check size={14} className="text-sky-glow" />Today</p><p className="mt-1 font-display text-3xl font-semibold text-white">{stats.done.length}<span className="ml-1 text-sm text-slate-500">/ {MISSIONS.length}</span></p>
              <div className="mt-3 h-1.5 rounded-full bg-white/[0.07]"><motion.div className="h-full rounded-full bg-sky-glow" animate={{ width: `${(stats.done.length / MISSIONS.length) * 100}%` }} /></div></Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {MISSIONS.map((m) => {
              const d = done(m.id);
              return (
                <motion.div key={m.id} layout whileHover={{ y: d ? 0 : -2 }} className={`card flex flex-col p-5 ${d ? 'border-accent/30' : ''}`}>
                  <div className="flex items-center justify-between"><span className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-slate-400">{m.tag}</span><span className="text-xs font-semibold text-accent">+{m.xp} XP</span></div>
                  <h3 className="mt-3 text-base font-semibold text-white">{m.title}</h3>
                  <p className="mt-1 flex-1 text-sm text-slate-400">{m.desc}</p>
                  <button disabled={d} onClick={() => finish(m)} className={`mt-4 ${d ? 'btn-ghost !text-accent' : 'btn-primary'} !py-2`}><Check size={15} />{d ? 'Completed today' : 'Complete mission'}</button>
                </motion.div>
              );
            })}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardTitle icon={CalendarRange} title="Weekly challenge" />
              <p className="text-sm text-white">Clean-air week: complete {WEEK_GOAL} missions</p>
              <div className="mt-3 h-2 rounded-full bg-white/[0.07]"><motion.div className="h-full rounded-full bg-sky-glow" animate={{ width: `${Math.min(100, (stats.weekCount / WEEK_GOAL) * 100)}%` }} /></div>
              <p className="mt-2 text-xs text-slate-400">{Math.min(stats.weekCount, WEEK_GOAL)} of {WEEK_GOAL} this week. Resets Monday.</p>
            </Card>
            <Card>
              <CardTitle icon={Users} title="Family challenge" right={<DemoTag />} />
              <p className="text-sm text-white">Together: {TEAM_GOAL} missions this week</p>
              <div className="mt-3 h-2 rounded-full bg-white/[0.07]"><motion.div className="h-full rounded-full bg-accent" animate={{ width: `${Math.min(100, (teamTotal / TEAM_GOAL) * 100)}%` }} /></div>
              <ul className="mt-3 space-y-1 text-xs text-slate-400">{team.map((t) => <li key={t.name} className="flex justify-between"><span className={t.you ? 'text-white' : ''}>{t.name}</span><span>{t.n}</span></li>)}</ul>
              <p className="mt-2 text-[11px] text-slate-500">Family members are sample data. Only your count is real.</p>
            </Card>
          </div>
        </div>

        <div className="space-y-5 xl:col-span-4">
          <Card>
            <CardTitle icon={Trophy} title="Leaderboard" right={<DemoTag />} />
            <ol className="space-y-1.5">{board.map((b, i) => (
              <li key={b.name} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${b.you ? 'border border-accent/30 bg-accent/[0.07]' : 'bg-ink-900/50'}`}>
                <span className="w-5 text-center font-display text-xs text-slate-500">{i + 1}</span><span className={`flex-1 ${b.you ? 'font-semibold text-white' : 'text-slate-300'}`}>{b.name}</span><span className="text-xs text-slate-400">{b.xp} XP</span>
              </li>))}</ol>
            <p className="mt-3 text-[11px] text-slate-500">Other players are sample data for Phase 1. There is no community backend yet.</p>
          </Card>
          <Card>
            <CardTitle icon={Award} title="Badges" />
            <div className="grid grid-cols-2 gap-2.5">{BADGES.map((b) => { const on = b.test(stats, extras); return (
              <div key={b.id} className={`rounded-xl border p-3 ${on ? 'border-accent/30 bg-accent/[0.06]' : 'border-white/[0.06] bg-ink-900/50 opacity-60'}`}>
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${on ? 'bg-accent text-ink-950' : 'bg-white/5 text-slate-500'}`}><Award size={16} /></span>
                <p className="mt-2 text-xs font-semibold text-white">{b.title}</p><p className="text-[11px] text-slate-400">{b.desc}</p></div>); })}</div>
          </Card>
        </div>
      </div>
    </>
  );
}
