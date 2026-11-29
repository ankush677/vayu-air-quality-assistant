import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import planRoutes from './routes/plan.js';
import healthRoutes from './routes/health.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
const PORT = Number(process.env.PORT) || 8787;

const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
app.use(cors({ origin: (origin, cb) => cb(null, !origin || origins.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) }));
app.use(express.json({ limit: '200kb' }));

app.use('/api/health', healthRoutes);
app.use('/api/plan', planRoutes);
app.use('/api', notFound);

// In production, serve the built client
const dist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);

app.listen(PORT, () => {
  const live = Boolean(process.env.GEMINI_API_KEY);
  console.log(`VAYU server listening on http://localhost:${PORT}`);
  console.log(live ? `Gemini: enabled (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})` : 'Gemini: no API key found, planner runs in DEMO mode');
});
