import { Router } from 'express';
import { createProject, listProjects, getProject, updateProject, deleteProject } from '../controllers/project.controller.js';
import { validateCreateProject, validateUpdateProject, validatePagination } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken); // Protect all project routes

router.post('/', validateCreateProject, createProject);
router.get('/', validatePagination, listProjects);
router.get('/:id', getProject);
router.put('/:id', validateUpdateProject, updateProject);
router.delete('/:id', deleteProject);

export default router;
