import { healthInfo } from '../server/services/planHandler.js';

// Vercel serverless function: GET /api/health
export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(healthInfo());
}
