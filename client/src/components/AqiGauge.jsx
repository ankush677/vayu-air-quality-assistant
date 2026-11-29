import { motion } from 'framer-motion';
import { AQI_BANDS, GAUGE_MAX, aqiBand } from '../utils/aqi';

const CX = 110, CY = 110, R = 88, START = 150, SWEEP = 240;
const pt = (deg) => [CX + R * Math.cos((deg * Math.PI) / 180), CY + R * Math.sin((deg * Math.PI) / 180)];
const arc = (a0, a1) => { const [x0, y0] = pt(a0); const [x1, y1] = pt(a1); return `M${x0} ${y0} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
const angleOf = (v) => START + (Math.min(v, GAUGE_MAX) / GAUGE_MAX) * SWEEP;

export default function AqiGauge({ value }) {
  const band = aqiBand(value);
  const v = value ?? 0;
  const [nx, ny] = pt(angleOf(v));
  let prev = 0;
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <svg viewBox="0 0 220 190" className="w-full" role="img" aria-label={`AQI ${value ?? 'unavailable'}, ${band.label}`}>
        <defs><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
        {AQI_BANDS.map((b) => { const lo = prev; const hi = Math.min(b.max, GAUGE_MAX); prev = b.max; return <path key={b.key} d={arc(angleOf(lo) + (lo ? 1 : 0), angleOf(hi) - 1)} stroke={b.color} strokeOpacity="0.22" strokeWidth="12" fill="none" strokeLinecap="butt" />; })}
        <motion.path key={Math.round(v)} d={arc(START, START + SWEEP)} stroke={band.color} strokeWidth="12" fill="none" strokeLinecap="round" filter="url(#glow)"
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.02, Math.min(v, GAUGE_MAX) / GAUGE_MAX) }} transition={{ duration: 1.2, ease: 'easeOut' }} />
        <motion.circle cx={nx} cy={ny} r="7" fill="#08101f" stroke="#fff" strokeWidth="2.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} />
        <text x="110" y="112" textAnchor="middle" fontFamily="Sora" fontWeight="600" fontSize="46" fill="#fff">{value == null ? '--' : Math.round(value)}</text>
        <text x="110" y="136" textAnchor="middle" fontSize="12" fill="#94a3b8">US AQI</text>
        <text x="110" y="162" textAnchor="middle" fontFamily="Sora" fontWeight="600" fontSize="15" fill={band.color}>{band.label}</text>
      </svg>
    </div>
  );
}
