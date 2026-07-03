import { Router } from 'express';
import { getDashboardMetrics } from '../controllers/metrics.controller.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticateToken, getDashboardMetrics);

export default router;
