import { createPlan } from '../server/services/planHandler.js';

// Vercel serverless function: POST /api/plan
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: { code: 'method_not_allowed', message: 'Use POST.' } });
  }
  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { return res.status(400).json({ error: { code: 'bad_request', message: 'Request body must be valid JSON.' } }); }
    }
    return res.status(200).json(await createPlan(body));
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error('[plan error]', err.message);
    return res.status(status).json({ error: { code: err.code || 'server_error', message: err.message || 'Something went wrong on the server.' } });
  }
}
