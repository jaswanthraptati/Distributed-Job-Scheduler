import { Router } from 'express';
import {
  registerWorker,
  sendHeartbeat,
  pollJobs,
  updateWorkerStatus,
  listWorkers,
  getWorker,
  updateExecutionStatus
} from '../controllers/worker.controller.js';
import { validatePagination } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// Public / Worker endpoints (No JWT user token required for basic worker operations)
router.post('/register', registerWorker);
router.post('/heartbeat', sendHeartbeat);
router.post('/poll', pollJobs);
router.post('/:id/status', updateWorkerStatus);
router.post('/executions/:executionId/status', updateExecutionStatus);

// Admin / Dashboard endpoints (Protected by user authentication)
router.get('/', authenticateToken, validatePagination, listWorkers);
router.get('/:id', authenticateToken, getWorker);

export default router;
