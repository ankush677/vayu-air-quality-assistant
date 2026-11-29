import { useState } from 'react';
import { motion } from 'framer-motion';
import { HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ActionScore() {
  const { score, navigate } = useApp();
  const [info, setInfo] = useState(false);
  const R = 30, C = 2 * Math.PI * R;
  return (
    <div className="flex flex-col p-5">
      <div className="flex items-center justify-between"><p className="eyebrow !text-slate-300">Today's action score</p><button onClick={() => setInfo((i) => !i)} className="text-slate-600 hover:text-white" aria-label="How is this calculated?"><HelpCircle size={14} /></button></div>
      <div className="mt-3 flex items-center gap-4">
        <div className="relative h-[76px] w-[76px] shrink-0">
          <svg viewBox="0 0 76 76" className="-rotate-90"><circle cx="38" cy="38" r={R} fill="none" stroke="rgba(148,176,224,0.12)" strokeWidth="5" />
            <motion.circle cx="38" cy="38" r={R} fill="none" stroke="#5b9dff" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - score.score / 100) }} transition={{ duration: 1, ease: 'easeOut' }} /></svg>
          <p className="num absolute inset-0 grid place-items-center text-xl font-light text-white">{score.score}</p>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">{score.parts.map((p) => <div key={p.id} className="flex justify-between text-[11px]"><span className="text-slate-400">{{ plan: 'Plan', missions: 'Missions', indoor: 'Indoor home' }[p.id]}</span><span className="num text-slate-300">{Math.round(p.pct * 100)}%</span></div>)}</div>
      </div>
      {info && <p className="mt-3 text-[11px] leading-relaxed text-slate-500">40% plan activities done + 40% missions today + 20% indoor sources resolved (priority-weighted). Empty categories count as 0. It tracks actions, not health.</p>}
      <div className="mt-3 flex gap-3 text-[11px] font-semibold text-accent"><button onClick={() => navigate('missions')} className="hover:underline">Missions</button><button onClick={() => navigate('planner')} className="hover:underline">Plan</button></div>
    </div>
  );
}
