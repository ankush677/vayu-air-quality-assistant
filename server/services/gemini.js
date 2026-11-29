import { HttpError } from '../middleware/errorHandler.js';

const SYSTEM = `You are VAYU, a pollution-aware daily planning assistant for people living with poor air quality.
Rules:
- Respect the user's real constraints. If the commute is NOT flexible, never tell them to skip or reschedule it; recommend only mitigations that fit their budget (timing of other tasks, route/lane choices, mask use if affordable).
- Never exceed the user's stated extra budget when recommending paid items. If budget is 0, every estimatedCost must be 0.
- Use ONLY the air-quality and weather numbers provided. Do not invent readings. If dataSource is "demo", say plainly that the data is sample data.
- Do not give medical diagnoses or precise health-benefit claims. Use cautious language ("may reduce", "tends to").
- Prefer low-cost, practical actions. Each item needs a realistic alternative if the main recommendation is not possible.
- Use 24-hour HH:MM times, ordered chronologically. Costs are in Indian rupees (INR) unless the location is clearly elsewhere (then still use a plain number and mention currency assumptions in impact).
- Keep text concise: recommendation <= 40 words, reason <= 35 words, alternative <= 30 words, impact <= 30 words.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          time: { type: 'STRING' },
          activity: { type: 'STRING' },
          risk: { type: 'STRING', enum: ['low', 'moderate', 'high'] },
          recommendation: { type: 'STRING' },
          reason: { type: 'STRING' },
          alternative: { type: 'STRING' },
          estimatedCost: { type: 'NUMBER' },
          impact: { type: 'STRING' },
        },
        required: ['time', 'activity', 'risk', 'recommendation', 'reason', 'alternative', 'estimatedCost', 'impact'],
      },
    },
  },
  required: ['summary', 'items'],
};

function buildPrompt({ profile, context, previousPlan, feedback }) {
  const hourly = context.hourly.filter((h) => h.aqi !== null).map((h) => `${String(h.hour).padStart(2, '0')}:00=${Math.round(h.aqi)}`).join(', ');
  const lines = [
    `Create a pollution-aware plan for today (${context.localTime || 'local time unknown'}) in ${context.location || profile.location}.`,
    `Data source: ${context.dataSource}.`,
    `Current: US AQI ${context.current.aqi ?? 'n/a'}, PM2.5 ${context.current.pm25 ?? 'n/a'} ug/m3, PM10 ${context.current.pm10 ?? 'n/a'} ug/m3, dominant pollutant ${context.current.dominant || 'n/a'}.`,
    `Weather: ${context.weather.temp ?? 'n/a'} C, humidity ${context.weather.humidity ?? 'n/a'}%, wind ${context.weather.wind ?? 'n/a'} km/h, ${context.weather.condition || 'n/a'}.`,
    `Hourly US AQI forecast (local hour=AQI): ${hourly || 'not available'}.`,
    context.bestWindow ? `Lowest-AQI daytime window: ${context.bestWindow.startHour}:00-${context.bestWindow.endHour}:00 (avg AQI ${Math.round(context.bestWindow.avgAqi)}).` : '',
    '',
    'USER PROFILE',
    `Role: ${profile.role}. Household size: ${profile.household}. Elderly at home: ${profile.hasElderly ? 'yes' : 'no'}. Children at home: ${profile.hasChildren ? 'yes' : 'no'}.`,
    `Commute: ${profile.commuteType}, ${profile.commuteMinutes} min each way. Commute can be changed: ${profile.commuteFlexible ? 'yes' : 'NO (fixed, do not tell them to avoid it)'}.`,
    `Extra budget available today: INR ${profile.budget}.`,
    `Outdoor activities: ${profile.outdoorActivities || 'none stated'}.`,
    `Indoor pollution sources: ${profile.indoorSources.join(', ') || 'none stated'}.`,
    `Daily schedule (user's words): ${profile.schedule || 'not provided'}`,
    `Other constraints: ${profile.constraints || 'none'}`,
  ];
  if (previousPlan.length) {
    lines.push('', 'PREVIOUS PLAN (being revised):', ...previousPlan.map((i) => `- ${i.time} ${i.activity}: ${i.recommendation}`));
  }
  if (feedback.length) {
    lines.push('', 'THE USER SAID THEY CANNOT DO THESE. Do not repeat them. Offer a feasible alternative that fits the constraints:', ...feedback.map((f) => `- ${f.activity}: ${f.reason || 'no reason given'}`));
  }
  lines.push('', 'Return 6-9 items covering the whole day, in time order.');
  return lines.filter((l) => l !== null).join('\n');
}

function sanitiseItems(raw) {
  if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) throw new HttpError(502, 'Gemini returned a plan in an unexpected format. Try regenerating.', 'bad_model_output');
  const risks = ['low', 'moderate', 'high'];
  const t = (v, n) => String(v ?? '').slice(0, n);
  return {
    summary: t(raw.summary, 500),
    items: raw.items.slice(0, 14).map((i, idx) => ({
      id: `g${Date.now().toString(36)}${idx}`,
      time: /^\d{1,2}:\d{2}$/.test(String(i.time)) ? String(i.time).padStart(5, '0') : '12:00',
      activity: t(i.activity, 120),
      risk: risks.includes(i.risk) ? i.risk : 'moderate',
      recommendation: t(i.recommendation, 500),
      reason: t(i.reason, 400),
      alternative: t(i.alternative, 400),
      estimatedCost: Math.max(0, Math.round(Number(i.estimatedCost) || 0)),
      impact: t(i.impact, 400),
      done: false,
    })),
  };
}

const DEFAULT_MODEL = 'gemini-3.8-flash';

async function callGemini(url, prompt, withThinkingConfig, signal) {
  const generationConfig = {
    temperature: 0.5,
    maxOutputTokens: 8192,
    responseMimeType: 'application/json',
    responseSchema: RESPONSE_SCHEMA,
  };
  // Keep latency low by turning thinking off where the model allows it. Retried without if rejected.
  if (withThinkingConfig) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  return fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    }),
  });
}

const readError = async (res) => { try { return (await res.json())?.error?.message || ''; } catch { return ''; } };

const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One model attempt. Returns { res } or throws HttpError for hard failures. Retryable statuses are returned for the caller to handle. */
async function attemptModel(model, prompt, signal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let res = await callGemini(url, prompt, true, signal);
  if (res.status === 400) {
    const detail = await readError(res);
    if (/thinking/i.test(detail)) res = await callGemini(url, prompt, false, signal); // model rejects the thinking setting
    else throw hardError(400, detail, model);
  }
  return res;
}

function hardError(status, detail, model) {
  if (status === 404) return new HttpError(502, `The Gemini model "${model}" is not available for your API key. Set the GEMINI_MODEL environment variable to a current model (for example ${DEFAULT_MODEL}) and redeploy.`, 'bad_model');
  if (status === 400 && /api key/i.test(detail)) return new HttpError(502, 'The Gemini API key was rejected. Check GEMINI_API_KEY.', 'bad_api_key');
  if (status === 401 || status === 403) return new HttpError(502, 'Gemini rejected the request (permission denied). Check your API key and its allowed APIs.', 'bad_api_key');
  return new HttpError(502, `Gemini request failed (${status}). ${detail}`.trim(), 'upstream_error');
}

/**
 * Calls Gemini. If the main model is overloaded (500/503/504) it retries once, then tries a backup model
 * (GEMINI_FALLBACK_MODEL, default gemini-3.5-flash-lite). Rate limits (429) also move to the backup model.
 */
export async function generateGeminiPlan(payload) {
  const primary = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const backup = process.env.GEMINI_FALLBACK_MODEL || FALLBACK_MODEL;
  const plan = [{ model: primary, retries: 1 }];
  if (backup && backup !== primary) plan.push({ model: backup, retries: 0 });

  const prompt = buildPrompt(payload);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 52000);
  let last = { status: 0, detail: '' };

  try {
    for (const { model, retries } of plan) {
      for (let i = 0; i <= retries; i++) {
        let res;
        try {
          res = await attemptModel(model, prompt, controller.signal);
        } catch (err) {
          if (err instanceof HttpError) {
            // a bad backup model must not hide a working primary failure, but a bad primary is a real configuration problem
            if (model === primary) throw err;
            break;
          }
          if (err.name === 'AbortError') throw new HttpError(504, 'Gemini took too long to respond. Please try again.', 'timeout');
          throw new HttpError(502, 'Could not reach the Gemini API from the server.', 'upstream_unreachable');
        }

        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
          if (!text) throw new HttpError(502, 'Gemini returned an empty response (it may have been blocked). Try regenerating.', 'empty_output');
          let parsed;
          try { parsed = JSON.parse(text.replace(/^```json|```$/g, '').trim()); }
          catch { throw new HttpError(502, 'Gemini returned malformed JSON. Try regenerating.', 'bad_model_output'); }
          return { ...sanitiseItems(parsed), model };
        }

        const detail = await readError(res);
        last = { status: res.status, detail };
        if ([500, 503, 504].includes(res.status)) { if (i < retries) await sleep(1500); continue; } // overloaded: retry, then next model
        if (res.status === 429) break; // quota on this model: try the backup
        if (model === primary || ![404].includes(res.status)) throw hardError(res.status, detail, model);
        break;
      }
    }
  } finally {
    clearTimeout(timer);
  }

  if (last.status === 429) throw new HttpError(429, 'Gemini rate limit reached. Wait a moment and try again.', 'rate_limited');
  throw new HttpError(503, 'Gemini is very busy right now (Google reported high demand). Please try again in a minute.', 'upstream_busy');
}