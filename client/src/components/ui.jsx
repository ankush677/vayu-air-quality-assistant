import { motion, AnimatePresence, animate } from 'framer-motion';
import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X, FlaskConical, Wifi, DatabaseZap, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Skeleton = ({ className = '' }) => <div className={`skeleton ${className}`} />;

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export const Card = ({ className = '', children, ...rest }) => <div className={`card card-pad ${className}`} {...rest}>{children}</div>;

export function CardTitle({ icon: Icon, title, right }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        {Icon && <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/5 text-sky-glow"><Icon size={16} /></span>}
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      {right}
    </div>
  );
}

export function SourceBadge({ source }) {
  const map = {
    live: { Icon: Wifi, text: 'Live data', cls: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' },
    cached: { Icon: DatabaseZap, text: 'Cached data', cls: 'border-amber-400/30 bg-amber-400/10 text-amber-300' },
    demo: { Icon: FlaskConical, text: 'Demo data', cls: 'border-orange-400/40 bg-orange-400/10 text-orange-300' },
  }[source] || {};
  if (!map.Icon) return null;
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${map.cls}`}><map.Icon size={12} />{map.text}</span>;
}

export const DemoTag = ({ children = 'Sample data' }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/40 bg-orange-400/10 px-2 py-0.5 text-[10px] font-semibold text-orange-300"><FlaskConical size={10} />{children}</span>
);

export function DataBanner() {
  const { air, refresh } = useApp();
  if (air.status !== 'ready' || air.data.source === 'live') return null;
  const demo = air.data.source === 'demo';
  return (
    <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${demo ? 'border-orange-400/30 bg-orange-400/10 text-orange-200' : 'border-amber-400/30 bg-amber-400/10 text-amber-200'}`}>
      <p>
        <strong>{demo ? 'Showing sample data.' : 'Showing last saved reading.'}</strong>{' '}
        {air.error ? `${air.error.replace(/\.?$/, '.')} ` : ''}{demo ? 'Numbers below are illustrative, not real measurements.' : `Saved ${new Date(air.data.fetchedAt).toLocaleString()}.`}
      </p>
      <button className="btn-ghost !py-1.5 text-xs" onClick={() => refresh()}><RefreshCw size={13} />Retry live data</button>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  const icons = { info: Info, success: CheckCircle2, warn: AlertTriangle, error: XCircle };
  const tone = { info: 'text-sky-glow', success: 'text-accent', warn: 'text-amber-300', error: 'text-red-400' };
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[2000] flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = icons[t.type] || Info;
          return (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 30 }}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-ink-700/95 p-3.5 shadow-2xl backdrop-blur">
              <Icon size={18} className={`mt-0.5 shrink-0 ${tone[t.type]}`} />
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-white">{t.title}</p>{t.message && <p className="mt-0.5 text-xs text-slate-400">{t.message}</p>}</div>
              <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="text-slate-500 hover:text-white"><X size={14} /></button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export function AnimatedNumber({ value, decimals = 0, className = '' }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    const c = animate(prev.current, value, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => c.stop();
  }, [value]);
  return <span className={className}>{shown.toFixed(decimals)}</span>;
}

export function Logo({ size = 34 }) {
  const gid = `lg${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3fd2ff" /><stop offset="1" stopColor="#5b9dff" /></linearGradient></defs>
      <rect width="32" height="32" rx="9" fill="#0f1a31" stroke="rgba(255,255,255,0.08)" />
      <path d="M7 11h13a3 3 0 1 0-3-3M7 16h18a3.5 3.5 0 1 1-3.5 3.5M7 21h9a2.5 2.5 0 1 1-2.5 2.5" fill="none" stroke={`url(#${gid})`} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
      <span className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-white/5 text-sky-glow"><Icon size={22} /></span>
      <p className="font-semibold text-white">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-400">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
