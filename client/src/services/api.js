async function request(path, options) {
  let res;
  try {
    res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    throw new Error('Cannot reach the VAYU server. Start it with "npm run dev" and try again.');
  }
  let body = null;
  try { body = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) throw new Error(body?.error?.message || `Server error (${res.status}).`);
  return body;
}

export const getHealth = () => request('/api/health');
export const postPlan = (payload) => request('/api/plan', { method: 'POST', body: JSON.stringify(payload) });
