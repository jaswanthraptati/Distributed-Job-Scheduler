import { Router } from 'express';
import {
  createJob,
  listJobs,
  getJob,
  deleteJob,
  retryJob,
  batchJobs,
  getJobLogs,
  getJobExecutions
} from '../controllers/job.controller.js';
import { validateCreateJob, validateBatchJobs, validatePagination } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken); // Protect all job routes

router.post('/', validateCreateJob, createJob);
router.get('/', validatePagination, listJobs);
router.post('/batch', validateBatchJobs, batchJobs);
router.get('/:id', getJob);
router.delete('/:id', deleteJob);
router.post('/:id/retry', retryJob);
router.get('/:id/logs', getJobLogs);
router.get('/:id/executions', getJobExecutions);

export default router;
