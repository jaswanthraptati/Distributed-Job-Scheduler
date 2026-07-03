import { Router } from 'express';
import authRoutes from './auth.routes.js';
import orgRoutes from './org.routes.js';
import projectRoutes from './project.routes.js';
import queueRoutes from './queue.routes.js';
import jobRoutes from './job.routes.js';
import workerRoutes from './worker.routes.js';
import metricsRoutes from './metrics.routes.js';
import retryPolicyRoutes from './retryPolicy.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/organizations', orgRoutes);
router.use('/projects', projectRoutes);
router.use('/queues', queueRoutes);
router.use('/jobs', jobRoutes);
router.use('/workers', workerRoutes);
router.use('/metrics', metricsRoutes);
router.use('/retry-policies', retryPolicyRoutes);

export default router;
