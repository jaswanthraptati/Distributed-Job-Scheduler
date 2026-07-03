import { Router } from 'express';
import { listRetryPolicies, createRetryPolicy } from '../controllers/retryPolicy.controller.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

router.get('/', listRetryPolicies);
router.post('/', createRetryPolicy);

export default router;
