import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  RefreshCw,
  Save,
  Pencil,
  Ban,
  Check,
  Wallet,
  Wand2,
  FolderOpen,
  Trash2,
  MessageSquareText,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardTitle, DataBanner, EmptyState, PageHeader } from '../components/ui';
import { useApp } from '../context/AppContext';
import { nextHours, bestWindow } from '../utils/forecast';
import { aqiBand } from '../utils/aqi';
import {
  ROLES,
  SENSITIVITY_OPTIONS,
  COMMUTES,
  OUTDOOR_OPTIONS,
  INDOOR_SOURCES,
  HOME_TOOLS,
  BUDGET_PRESETS,
  DEFAULT_ANSWERS,
  EXAMPLE_ANSWERS,
  buildQAPlan,
} from '../utils/planner';

const RISK = { low: ['Low', '#4ade80'], moderate: ['Moderate', '#facc15'], high: ['High', '#ef4444'] };
const STEPS = ['Role', 'Commute', 'Outdoor', 'Indoor', 'Budget'];

function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex items-center gap-2.5 text-sm text-slate-300">
      <span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-accent' : 'bg-white/15'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

function ItemCard({ item, onToggle, onSave, onCant }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item);
  const [cant, setCant] = useState(false);
  const [why, setWhy] = useState('');
  const [label, color] = RISK[item.risk] || RISK.moderate;
  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={`card relative overflow-hidden p-5 ${item.done ? 'opacity-60' : ''}`}>
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
      <div className="flex flex-wrap items-start gap-4">
        <button onClick={onToggle} aria-label={item.done ? 'Mark not done' : 'Mark done'} className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border transition ${item.done ? 'border-accent bg-accent text-ink-950' : 'border-white/20 hover:border-accent'}`}>
          {item.done && <Check size={14} strokeWidth={3} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-semibold text-sky-glow">{item.time}</span>
            <h3 className={`text-base font-semibold text-white ${item.done ? 'line-through' : ''}`}>{item.activity}</h3>
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: `${color}22`, color }}>{label} risk</span>
            <span className="ml-auto flex items-center gap-1 text-xs text-slate-400"><Wallet size={12} />{item.estimatedCost > 0 ? `₹${item.estimatedCost}` : 'Free'}</span>
          </div>
          {editing ? (
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <input className="input" type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} aria-label="Time" />
              <input className="input" value={draft.activity} onChange={(e) => setDraft({ ...draft, activity: e.target.value })} aria-label="Activity" />
              <textarea className="input sm:col-span-2" rows={2} value={draft.recommendation} onChange={(e) => setDraft({ ...draft, recommendation: e.target.value })} aria-label="Recommendation" />
              <div className="flex gap-2 sm:col-span-2">
                <button className="btn-primary !py-2" onClick={() => { onSave(draft); setEditing(false); }}>Save changes</button>
                <button className="btn-ghost !py-2" onClick={() => { setDraft(item); setEditing(false); }}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="mt-2.5 space-y-2 text-sm">
              <p className="text-slate-200">{item.recommendation}</p>
              <p className="text-slate-400"><span className="font-medium text-slate-300">Why:</span> {item.reason}</p>
              <p className="text-slate-400"><span className="font-medium text-slate-300">If you can't:</span> {item.alternative}</p>
              <p className="text-slate-400"><span className="font-medium text-slate-300">Impact:</span> {item.impact}</p>
            </div>
          )}
          {!editing && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setEditing(true)}><Pencil size={13} />Edit</button>
              <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setCant((c) => !c)}><Ban size={13} />I cannot do this</button>
            </div>
          )}
          <AnimatePresence>
            {cant && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-3 flex flex-wrap gap-2">
                  <input className="input flex-1" placeholder="Why not? (e.g. no budget for a mask, fixed timing)" value={why} onChange={(e) => setWhy(e.target.value)} />
                  <button className="btn-sky" onClick={() => { onCant(why); setCant(false); setWhy(''); }}><Wand2 size={14} />Replan</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

export default function Planner() {
  const { plannerForm, setPlannerForm, plan, setPlan, savedPlans, setSavedPlans, air, location, toast } = useApp();
  const answers = { ...DEFAULT_ANSWERS, ...(plannerForm || {}) };
  const set = (patch) => setPlannerForm({ ...answers, ...patch });
  const toggleInList = (key, val) => {
    const list = Array.isArray(answers[key]) ? answers[key] : [];
    set({ [key]: list.includes(val) ? list.filter((x) => x !== val) : [...list, val] });
  };

  const [step, setStep] = useState(0);
  const [showSaved, setShowSaved] = useState(false);

  const ctx = useMemo(() => {
    if (!air.data) return null;
    const rows = nextHours(air.data, 24);
    const bw = bestWindow(rows, 2);
    return {
      location: location.name,
      dataSource: air.data.source,
      localTime: air.data.current.time,
      current: { aqi: air.data.current.aqi, pm25: air.data.current.pm25, pm10: air.data.current.pm10, dominant: air.data.current.dominant?.label || '' },
      weather: air.data.weather,
      hourly: rows.map((r) => ({ time: r.time, hour: r.hour, aqi: r.aqi, pm25: r.pm25 })),
      bestWindow: bw && { startHour: bw.startHour, endHour: bw.endHour, avgAqi: bw.avgAqi },
    };
  }, [air.data, location.name]);

  function generate(feedback = [], customAnswers = answers) {
    if (!ctx) {
      toast('Air data still loading', 'Try again in a moment.', 'warn');
      return;
    }
    const res = buildQAPlan({ answers: customAnswers, context: ctx, feedback });
    setPlan({ ...res, feedback, aqiAtCreation: ctx.current.aqi, locationName: location.name });
    toast('Day plan ready', 'Built from your Q&A answers and today’s AQI forecast.', 'success');
  }

  const useExample = () => {
    setPlannerForm(EXAMPLE_ANSWERS);
    setStep(STEPS.length - 1);
    if (ctx) generate([], EXAMPLE_ANSWERS);
  };

  const updateItem = (id, patch) =>
    setPlan({ ...plan, items: plan.items.map((i) => (i.id === id ? { ...i, ...patch } : i)).sort((a, b) => a.time.localeCompare(b.time)) });

  const savePlan = () => {
    setSavedPlans([{ ...plan, savedAt: new Date().toISOString(), savedId: Math.random().toString(36).slice(2) }, ...savedPlans].slice(0, 10));
    toast('Plan saved', 'Find it under Saved plans.', 'success');
  };

  const done = plan ? plan.items.filter((i) => i.done).length : 0;

  return (
    <>
      <PageHeader title="Daily Q&A planner" subtitle="Answer 5 quick questions about your day. VAYU builds a pollution-aware plan from your answers and today's forecast — instant and reliable.">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-glow/30 bg-sky-glow/10 px-3 py-1.5 text-xs font-semibold text-sky-glow">
          <MessageSquareText size={13} />Q&A Guided · Instant
        </span>
      </PageHeader>
      <DataBanner />
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <Card className="space-y-5 xl:sticky xl:top-28">
            <CardTitle
              icon={MessageSquareText}
              title={`Question ${step + 1} of ${STEPS.length}`}
              right={<button type="button" className="text-xs font-semibold text-sky-glow" onClick={useExample}>Use example</button>}
            />

            <div className="flex gap-1.5">
              {STEPS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(idx)}
                  className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    idx === step
                      ? 'bg-accent text-ink-950'
                      : idx < step
                        ? 'bg-white/10 text-sky-glow'
                        : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <p className="label mb-2">1. What best describes your day?</p>
                  <div className="flex flex-wrap gap-2">
                    {ROLES.map((r) => (
                      <button type="button" key={r} onClick={() => set({ role: r })} className={`chip ${answers.role === r ? 'chip-on' : ''}`}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="label mb-2">2. Anyone at home sensitive to poor air? (optional)</p>
                  <div className="flex flex-wrap gap-2">
                    {SENSITIVITY_OPTIONS.map((opt) => {
                      const on = answers.sensitivities.includes(opt.label);
                      return (
                        <button type="button" key={opt.id} onClick={() => toggleInList('sensitivities', opt.label)} className={`chip ${on ? 'chip-on' : ''}`}>
                          {on && <Check size={12} />}{opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <p className="label mb-2">3. How do you usually commute?</p>
                  <div className="flex flex-wrap gap-2">
                    {COMMUTES.map((c) => (
                      <button type="button" key={c} onClick={() => set({ commuteType: c })} className={`chip ${answers.commuteType === c ? 'chip-on' : ''}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                {answers.commuteType !== 'Work from home' && (
                  <>
                    <div className="grid grid-cols-3 gap-2.5">
                      <label className="block">
                        <span className="label">Leave at</span>
                        <input className="input mt-1.5" type="time" value={answers.departTime} onChange={(e) => set({ departTime: e.target.value })} />
                      </label>
                      <label className="block">
                        <span className="label">Return at</span>
                        <input className="input mt-1.5" type="time" value={answers.returnTime} onChange={(e) => set({ returnTime: e.target.value })} />
                      </label>
                      <label className="block">
                        <span className="label">Minutes</span>
                        <input className="input mt-1.5" type="number" min="0" max="300" value={answers.commuteMinutes} onChange={(e) => set({ commuteMinutes: e.target.value })} />
                      </label>
                    </div>
                    <Toggle on={answers.commuteFlexible} onChange={(v) => set({ commuteFlexible: v })} label="I can shift my commute timing or route" />
                  </>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <p className="label mb-2">4. Any outdoor exercise, sport, or errands today?</p>
                  <div className="flex flex-wrap gap-2">
                    {OUTDOOR_OPTIONS.map((o) => (
                      <button type="button" key={o.id} onClick={() => set({ outdoorType: o.id })} className={`chip ${answers.outdoorType === o.id ? 'chip-on' : ''}`}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
                {answers.outdoorType !== 'none' && (
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="label">Usual time</span>
                      <input className="input mt-1.5" type="time" value={answers.outdoorTime} onChange={(e) => set({ outdoorTime: e.target.value })} />
                    </label>
                    <label className="block">
                      <span className="label">Activity name (optional)</span>
                      <input className="input mt-1.5" placeholder="e.g. Cricket, walk" value={answers.outdoorNote} onChange={(e) => set({ outdoorNote: e.target.value })} />
                    </label>
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <p className="label mb-2">5. Any indoor smoke or dust sources at home?</p>
                  <div className="flex flex-wrap gap-2">
                    {INDOOR_SOURCES.map((s) => {
                      const on = answers.indoorSources.includes(s);
                      return (
                        <button type="button" key={s} onClick={() => toggleInList('indoorSources', s)} className={`chip ${on ? 'chip-on' : ''}`}>
                          {on && <Check size={12} />}{s}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <p className="label mb-2">6. What air tools do you have at home?</p>
                  <div className="flex flex-wrap gap-2">
                    {HOME_TOOLS.map((t) => {
                      const on = answers.homeTools.includes(t);
                      return (
                        <button type="button" key={t} onClick={() => toggleInList('homeTools', t)} className={`chip ${on ? 'chip-on' : ''}`}>
                          {on && <Check size={12} />}{t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <p className="label mb-2">7. Extra budget available today for air protection?</p>
                  <div className="flex flex-wrap gap-2">
                    {BUDGET_PRESETS.map((b) => (
                      <button type="button" key={b.value} onClick={() => set({ budget: b.value })} className={`chip ${Number(answers.budget) === b.value ? 'chip-on' : ''}`}>
                        {b.label}
                      </button>
                    ))}
                  </div>
                  <label className="mt-3 block">
                    <span className="label">Or enter exact amount (₹)</span>
                    <input className="input mt-1.5" type="number" min="0" value={answers.budget} onChange={(e) => set({ budget: e.target.value })} />
                  </label>
                </div>
                <label className="block">
                  <span className="label">Any other fixed rules? (optional)</span>
                  <input className="input mt-1.5" placeholder="e.g. Fixed college timings, no vehicle" value={answers.constraints} onChange={(e) => set({ constraints: e.target.value })} />
                </label>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button type="button" className="btn-ghost" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <ChevronLeft size={16} />Back
              </button>
              {step < STEPS.length - 1 ? (
                <button type="button" className="btn-primary" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                  Next<ChevronRight size={16} />
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={() => generate([])}>
                  <CheckCircle2 size={16} />{plan ? 'Update my plan' : 'Build my day plan'}
                </button>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-7">
          {!plan && (
            <EmptyState
              icon={MessageSquareText}
              title="No plan yet"
              body="Answer the 5 quick questions on the left (or tap Use example), then click Build my day plan."
            />
          )}
          {plan && (
            <>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-sky-glow/30 bg-sky-glow/10 px-2.5 py-1 text-[11px] font-semibold text-sky-glow">
                      Q&A Guided Plan
                    </span>
                    <span className="text-xs text-slate-500">
                      {plan.locationName} · AQI {plan.aqiAtCreation == null ? '--' : Math.round(plan.aqiAtCreation)} ({aqiBand(plan.aqiAtCreation).label}) · {done}/{plan.items.length} done
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">{plan.summary}</p>
                  {plan.feedback?.length > 0 && (
                    <p className="mt-1.5 text-xs text-slate-500">Respecting: {plan.feedback.map((f) => f.activity).join(', ')}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost" onClick={() => generate(plan.feedback || [])}><RefreshCw size={15} />Regenerate</button>
                  <button className="btn-primary" onClick={savePlan}><Save size={15} />Save plan</button>
                </div>
              </Card>
              <div className="space-y-3">
                {plan.items.map((it) => (
                  <ItemCard
                    key={it.id}
                    item={it}
                    onToggle={() => updateItem(it.id, { done: !it.done })}
                    onSave={(d) => { updateItem(it.id, d); toast('Activity updated'); }}
                    onCant={(reason) => generate([...(plan.feedback || []), { activity: it.activity, reason }])}
                  />
                ))}
              </div>
            </>
          )}
          {savedPlans.length > 0 && (
            <Card>
              <button className="flex w-full items-center justify-between text-sm font-semibold text-white" onClick={() => setShowSaved((s) => !s)}>
                <span className="flex items-center gap-2"><FolderOpen size={16} className="text-sky-glow" />Saved plans ({savedPlans.length})</span>
                <span className="text-xs text-slate-500">{showSaved ? 'Hide' : 'Show'}</span>
              </button>
              {showSaved && (
                <ul className="mt-3 space-y-2">
                  {savedPlans.map((p) => (
                    <li key={p.savedId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-900/60 px-4 py-3 text-sm">
                      <span className="text-slate-300">
                        {new Date(p.savedAt).toLocaleString()} · {p.locationName} · {p.items.length} activities ·{' '}
                        <span className="text-slate-500">{p.mode === 'qa' ? 'Q&A' : p.mode === 'gemini' ? 'Gemini' : 'Rule-based'}</span>
                      </span>
                      <span className="flex gap-2">
                        <button className="btn-ghost !px-3 !py-1 text-xs" onClick={() => { setPlan(p); toast('Plan loaded'); }}>Load</button>
                        <button className="btn-ghost !px-2.5 !py-1 text-xs" aria-label="Delete saved plan" onClick={() => setSavedPlans(savedPlans.filter((x) => x.savedId !== p.savedId))}><Trash2 size={13} /></button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
