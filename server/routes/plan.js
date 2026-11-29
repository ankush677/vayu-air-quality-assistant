import { Router } from 'express';
import { createPlan } from '../services/planHandler.js';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    res.json(await createPlan(req.body));
  } catch (err) {
    next(err);
  }
});

export default router;
