import { Router } from 'express';
import { healthInfo } from '../services/planHandler.js';

const router = Router();
router.get('/', (_req, res) => res.json(healthInfo()));

export default router;
