import { Router } from 'express';
import {
  createQueue,
  listQueues,
  getQueue,
  updateQueue,
  deleteQueue,
  pauseQueue,
  resumeQueue,
  getQueueStats
} from '../controllers/queue.controller.js';
import { validateCreateQueue, validateUpdateQueue, validatePagination } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken); // Protect all queue routes

router.post('/', validateCreateQueue, createQueue);
router.get('/', validatePagination, listQueues);
router.get('/:id', getQueue);
router.put('/:id', validateUpdateQueue, updateQueue);
router.delete('/:id', deleteQueue);
router.patch('/:id/pause', pauseQueue);
router.patch('/:id/resume', resumeQueue);
router.get('/:id/stats', getQueueStats);

export default router;
