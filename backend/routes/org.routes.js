import { Router } from 'express';
import { createOrg, listOrgs, getOrg, updateOrg, deleteOrg } from '../controllers/org.controller.js';
import { validateCreateOrg, validateUpdateOrg, validatePagination } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken); // Protect all organization routes

router.post('/', validateCreateOrg, createOrg);
router.get('/', validatePagination, listOrgs);
router.get('/:id', getOrg);
router.put('/:id', validateUpdateOrg, updateOrg);
router.delete('/:id', deleteOrg);

export default router;
