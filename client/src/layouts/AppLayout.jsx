import { motion } from 'framer-motion';
import { LayoutDashboard, CalendarClock, Rewind, ScanSearch, Flag, Settings } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/ui';
import Header from '../components/Header';

export const NAV = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'planner', label: 'AI Daily Planner', Icon: CalendarClock },
  { id: 'replay', label: 'Replay My Day', Icon: Rewind },
  { id: 'indoor', label: 'Indoor Air Detective', Icon: ScanSearch },
  { id: 'missions', label: 'Community Missions', Icon: Flag },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

const SRC = { live: ['#4ade80', 'Live air data'], cached: ['#facc15', 'Cached air data'], demo: ['#fb923c', 'Demo air data'] };

export default function AppLayout({ children }) {
  const { page, navigate, air, health } = useApp();
  const [dot, dotLabel] = SRC[air.data?.source] || ['#64748b', 'Loading'];
  return (
    <div className="min-h-full">
      {/* Desktop: slim icon rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[68px] flex-col items-center border-r border-white/[0.06] bg-ink-950/80 py-5 backdrop-blur-xl lg:flex">
        <button onClick={() => navigate('overview')} aria-label="VAYU home"><Logo size={32} /></button>
        <nav className="mt-9 flex flex-1 flex-col gap-1.5" aria-label="Primary">
          {NAV.map(({ id, label, Icon }) => { const active = page === id; return (
            <button key={id} onClick={() => navigate(id)} aria-label={label} aria-current={active ? 'page' : undefined} className={`group relative grid h-11 w-11 place-items-center rounded-xl transition duration-200 hover:scale-105 active:scale-95 ${active ? 'text-white' : 'text-slate-500 hover:bg-white/[0.04] hover:text-slate-200'}`}>
              {active && <motion.span layoutId="rail" className="absolute inset-0 rounded-xl bg-white/[0.07]" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              {active && <span className="absolute -left-[13px] h-5 w-[3px] rounded-r-full bg-accent shadow-[0_0_12px_#5b9dff]" />}
              <Icon size={18} strokeWidth={1.7} className="relative" />
              <span role="tooltip" className="pointer-events-none absolute left-[56px] z-50 -translate-x-1 whitespace-nowrap rounded-lg border border-white/10 bg-ink-800/95 px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-xl backdrop-blur transition duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-hover:delay-150 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">{label}</span>
            </button>); })}
        </nav>
        <div className="flex flex-col items-center gap-3" title={`${dotLabel} · AI planner: ${health?.gemini ? 'Gemini' : 'demo mode'}`}>
          <span className="h-2 w-2 rounded-full" style={{ background: dot, boxShadow: `0 0 10px ${dot}` }} aria-label={dotLabel} />
          <span className={`h-2 w-2 rounded-full ${health?.gemini ? 'bg-sky-glow' : 'bg-orange-400'}`} aria-label={health?.gemini ? 'Gemini connected' : 'Planner demo mode'} />
        </div>
      </aside>

      {/* Mobile / tablet: bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-white/[0.08] bg-ink-950/90 px-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl lg:hidden" aria-label="Primary">
        {NAV.map(({ id, label, Icon }) => { const active = page === id; return (
          <button key={id} onClick={() => navigate(id)} aria-label={label} aria-current={active ? 'page' : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[9px] font-semibold ${active ? 'text-accent' : 'text-slate-500'}`}>
            <Icon size={19} strokeWidth={1.7} /><span className="max-w-full truncate">{label.replace('AI ', '').replace('Community ', '').replace(' Air Detective', '').replace('Daily ', '').replace(' My Day', '')}</span>
          </button>); })}
      </nav>

      <div className="lg:pl-[68px]">
        <Header />
        <main className="mx-auto w-full max-w-[1480px] px-3 pb-24 pt-3 sm:px-5 lg:px-7 lg:pb-12">{children}</main>
      </div>
    </div>
  );
}
