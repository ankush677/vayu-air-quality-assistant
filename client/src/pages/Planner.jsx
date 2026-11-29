import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, RefreshCw, Save, Pencil, Ban, Check, AlertCircle, FlaskConical, Wallet, Wand2, FolderOpen, Trash2 } from 'lucide-react';
import { Card, CardTitle, DataBanner, EmptyState, PageHeader, Skeleton } from '../components/ui';
import { useApp } from '../context/AppContext';
import { postPlan } from '../services/api';
import { nextHours, bestWindow } from '../utils/forecast';
import { aqiBand } from '../utils/aqi';

const DEFAULT_FORM = { location: '', role: 'College student', commuteType: 'Two-wheeler', commuteMinutes: 40, commuteFlexible: false, budget: 0, outdoorActivities: '', household: 3, hasElderly: false, hasChildren: false, indoorSources: [], schedule: '', constraints: '' };
const EXAMPLE = { role: 'College student', commuteType: 'Two-wheeler', commuteMinutes: 40, commuteFlexible: false, budget: 0, outdoorActivities: 'Cricket in the evening', household: 3, hasElderly: false, hasChildren: false, indoorSources: ['Gas stove'], schedule: 'I am a college student. I travel by bike at 8 AM, return at 4 PM, play cricket at 6 PM, have 0 extra budget, and live with my parents.', constraints: 'I cannot change my college timings.' };
const SOURCES = ['Gas stove', 'Wood / biomass', 'Incense', 'Mosquito coil', 'Smoking', 'Poor ventilation'];
const COMMUTES = ['Walking', 'Bicycle', 'Two-wheeler', 'Auto-rickshaw', 'Bus', 'Metro', 'Car', 'Work from home'];
const RISK = { low: ['Low', '#4ade80'], moderate: ['Moderate', '#facc15'], high: ['High', '#ef4444'] };

const Field = ({ label, children, hint }) => <label className="block"><span className="label">{label}</span><div className="mt-1.5">{children}</div>{hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}</label>;

function Toggle({ on, onChange, label }) {
  return <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex items-center gap-2.5 text-sm text-slate-300"><span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-accent' : 'bg-white/15'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} /></span>{label}</button>;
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
        <button onClick={onToggle} aria-label={item.done ? 'Mark not done' : 'Mark done'} className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border transition ${item.done ? 'border-accent bg-accent text-ink-950' : 'border-white/20 hover:border-accent'}`}>{item.done && <Check size={14} strokeWidth={3} />}</button>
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
              <div className="flex gap-2 sm:col-span-2"><button className="btn-primary !py-2" onClick={() => { onSave(draft); setEditing(false); }}>Save changes</button><button className="btn-ghost !py-2" onClick={() => { setDraft(item); setEditing(false); }}>Cancel</button></div>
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
  const { plannerForm, setPlannerForm, plan, setPlan, savedPlans, setSavedPlans, air, location, toast, health } = useApp();
  const form = plannerForm || DEFAULT_FORM;
  const set = (patch) => setPlannerForm({ ...form, ...patch });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [showSaved, setShowSaved] = useState(false);

  const ctx = useMemo(() => {
    if (!air.data) return null;
    const rows = nextHours(air.data, 24);
    const bw = bestWindow(rows, 2);
    return {
      location: location.name, dataSource: air.data.source, localTime: air.data.current.time,
      current: { aqi: air.data.current.aqi, pm25: air.data.current.pm25, pm10: air.data.current.pm10, dominant: air.data.current.dominant?.label || '' },
      weather: air.data.weather,
      hourly: rows.map((r) => ({ time: r.time, hour: r.hour, aqi: r.aqi, pm25: r.pm25 })),
      bestWindow: bw && { startHour: bw.startHour, endHour: bw.endHour, avgAqi: bw.avgAqi },
    };
  }, [air.data, location.name]);

  async function generate(feedback = plan?.feedback || [], keepPrevious = false) {
    if (!ctx) { toast('Air data still loading', 'Try again in a moment.', 'warn'); return; }
    setBusy(true); setError(null);
    try {
      const res = await postPlan({
        profile: { ...form, location: form.location || location.name },
        context: ctx,
        previousPlan: keepPrevious && plan ? plan.items.map(({ time, activity, recommendation }) => ({ time, activity, recommendation })) : [],
        feedback,
      });
      setPlan({ ...res, feedback, aqiAtCreation: ctx.current.aqi, locationName: location.name });
      toast(res.mode === 'demo' ? 'Demo plan ready' : 'Plan ready', res.mode === 'demo' ? 'Generated by built-in rules, not Gemini.' : 'Generated by Gemini.', 'success');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  const submit = (e) => { e.preventDefault(); generate([], false); };
  const updateItem = (id, patch) => setPlan({ ...plan, items: plan.items.map((i) => (i.id === id ? { ...i, ...patch } : i)).sort((a, b) => a.time.localeCompare(b.time)) });
  const savePlan = () => {
    setSavedPlans([{ ...plan, savedAt: new Date().toISOString(), savedId: Math.random().toString(36).slice(2) }, ...savedPlans].slice(0, 10));
    toast('Plan saved', 'Find it under Saved plans.', 'success');
  };
  const done = plan ? plan.items.filter((i) => i.done).length : 0;

  return (
    <>
      <PageHeader title="AI daily planner" subtitle="Tell VAYU how your day really works. It plans around your constraints, budget and today's forecast.">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${health?.gemini ? 'border-sky-glow/30 bg-sky-glow/10 text-sky-glow' : 'border-orange-400/40 bg-orange-400/10 text-orange-300'}`}>{health?.gemini ? <><Sparkles size={13} />Gemini connected</> : <><FlaskConical size={13} />Demo mode: no Gemini key</>}</span>
      </PageHeader>
      <DataBanner />
      <div className="grid gap-5 xl:grid-cols-12">
        <form onSubmit={submit} className="xl:col-span-4">
          <Card className="space-y-5 xl:sticky xl:top-28">
            <CardTitle icon={Wand2} title="Your day" right={<button type="button" className="text-xs font-semibold text-sky-glow" onClick={() => setPlannerForm({ ...DEFAULT_FORM, ...EXAMPLE })}>Use example</button>} />
            <Field label="Describe your day" hint="Times, activities, who you live with, anything fixed."><textarea className="input" rows={4} required value={form.schedule} onChange={(e) => set({ schedule: e.target.value })} placeholder="I am a college student. I travel by bike at 8 AM, return at 4 PM, play cricket in the evening…" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Occupation"><select className="input" value={form.role} onChange={(e) => set({ role: e.target.value })}>{['College student', 'School student', 'Office worker', 'Gig / delivery worker', 'Outdoor worker', 'Homemaker', 'Retired'].map((o) => <option key={o}>{o}</option>)}</select></Field>
              <Field label="Commute"><select className="input" value={form.commuteType} onChange={(e) => set({ commuteType: e.target.value })}>{COMMUTES.map((o) => <option key={o}>{o}</option>)}</select></Field>
              <Field label="Minutes each way"><input className="input" type="number" min="0" max="300" value={form.commuteMinutes} onChange={(e) => set({ commuteMinutes: e.target.value })} /></Field>
              <Field label="Extra budget (₹)"><input className="input" type="number" min="0" value={form.budget} onChange={(e) => set({ budget: e.target.value })} /></Field>
            </div>
            <Toggle on={form.commuteFlexible} onChange={(v) => set({ commuteFlexible: v })} label="My commute can change" />
            <Field label="Outdoor activities"><input className="input" value={form.outdoorActivities} onChange={(e) => set({ outdoorActivities: e.target.value })} placeholder="Cricket, morning run…" /></Field>
            <div className="grid grid-cols-2 gap-3"><Field label="People at home"><input className="input" type="number" min="1" max="30" value={form.household} onChange={(e) => set({ household: e.target.value })} /></Field>
              <div className="space-y-2.5 pt-6"><Toggle on={form.hasElderly} onChange={(v) => set({ hasElderly: v })} label="Elderly" /><Toggle on={form.hasChildren} onChange={(v) => set({ hasChildren: v })} label="Children" /></div></div>
            <div><span className="label">Indoor pollution sources</span><div className="mt-2 flex flex-wrap gap-2">{SOURCES.map((s) => { const on = form.indoorSources.includes(s); return <button type="button" key={s} className={`chip ${on ? 'chip-on' : ''}`} aria-pressed={on} onClick={() => set({ indoorSources: on ? form.indoorSources.filter((x) => x !== s) : [...form.indoorSources, s] })}>{s}</button>; })}</div></div>
            <Field label="Other constraints"><input className="input" value={form.constraints} onChange={(e) => set({ constraints: e.target.value })} placeholder="Fixed timings, no vehicle, asthma…" /></Field>
            <button className="btn-primary w-full" disabled={busy || !form.schedule.trim()}>{busy ? <RefreshCw size={16} className="animate-spin" /> : <Sparkles size={16} />}{busy ? 'Planning…' : plan ? 'Generate new plan' : 'Generate my plan'}</button>
          </Card>
        </form>

        <div className="space-y-4 xl:col-span-8">
          {error && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200"><AlertCircle size={18} /><p className="flex-1">{error}</p><button className="btn-ghost !py-1.5 text-xs" onClick={() => generate()}>Try again</button></div>}
          {busy && <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 w-full" />)}</div>}
          {!busy && !plan && !error && <EmptyState icon={Sparkles} title="No plan yet" body="Fill in your day on the left, or tap Use example, then generate a pollution-aware plan." />}
          {!busy && plan && (
            <>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${plan.mode === 'gemini' ? 'border-sky-glow/30 bg-sky-glow/10 text-sky-glow' : 'border-orange-400/40 bg-orange-400/10 text-orange-300'}`}>{plan.mode === 'gemini' ? `Generated by Gemini (${plan.model})` : 'Demo mode: rule-based sample, not Gemini'}</span>
                    <span className="text-xs text-slate-500">{plan.locationName} · AQI {plan.aqiAtCreation == null ? '--' : Math.round(plan.aqiAtCreation)} ({aqiBand(plan.aqiAtCreation).label}) · {done}/{plan.items.length} done</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">{plan.summary}</p>
                  {plan.feedback?.length > 0 && <p className="mt-1.5 text-xs text-slate-500">Respecting: {plan.feedback.map((f) => f.activity).join(', ')}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-ghost" onClick={() => generate(plan.feedback || [], false)}><RefreshCw size={15} />Regenerate</button>
                  <button className="btn-primary" onClick={savePlan}><Save size={15} />Save plan</button>
                </div>
              </Card>
              <div className="space-y-3">
                {plan.items.map((it) => (
                  <ItemCard key={it.id} item={it} onToggle={() => updateItem(it.id, { done: !it.done })} onSave={(d) => { updateItem(it.id, d); toast('Activity updated'); }}
                    onCant={(reason) => generate([...(plan.feedback || []), { activity: it.activity, reason }], true)} />
                ))}
              </div>
            </>
          )}
          {savedPlans.length > 0 && (
            <Card>
              <button className="flex w-full items-center justify-between text-sm font-semibold text-white" onClick={() => setShowSaved((s) => !s)}><span className="flex items-center gap-2"><FolderOpen size={16} className="text-sky-glow" />Saved plans ({savedPlans.length})</span><span className="text-xs text-slate-500">{showSaved ? 'Hide' : 'Show'}</span></button>
              {showSaved && <ul className="mt-3 space-y-2">{savedPlans.map((p) => (
                <li key={p.savedId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-900/60 px-4 py-3 text-sm">
                  <span className="text-slate-300">{new Date(p.savedAt).toLocaleString()} · {p.locationName} · {p.items.length} activities · <span className="text-slate-500">{p.mode === 'gemini' ? 'Gemini' : 'Demo'}</span></span>
                  <span className="flex gap-2"><button className="btn-ghost !px-3 !py-1 text-xs" onClick={() => { setPlan(p); toast('Plan loaded'); }}>Load</button><button className="btn-ghost !px-2.5 !py-1 text-xs" aria-label="Delete saved plan" onClick={() => setSavedPlans(savedPlans.filter((x) => x.savedId !== p.savedId))}><Trash2 size={13} /></button></span>
                </li>))}</ul>}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
