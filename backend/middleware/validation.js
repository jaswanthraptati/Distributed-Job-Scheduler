import { body, param, query, validationResult } from 'express-validator';

/**
 * Middleware to check validation results and return errors if they exist.
 */
export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 'error',
      errors: errors.array().map((err) => ({
        field: err.path,
        message: err.msg,
      })),
    });
  }
  next();
};

/**
 * Validation rules for user registration.
 */
export const validateRegister = [
  body('email')
    .isEmail()
    .withMessage('Must be a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required'),
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required'),
  body('organizationName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Organization name cannot be empty if provided'),
  body('organizationSlug')
    .optional()
    .trim()
    .isSlug()
    .withMessage('Organization slug must be a valid URL-friendly slug'),
  handleValidationErrors,
];

/**
 * Validation rules for user login.
 */
export const validateLogin = [
  body('email')
    .isEmail()
    .withMessage('Must be a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors,
];

/**
 * Validation rules for Organization CRUD.
 */
export const validateCreateOrg = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Organization name is required'),
  body('slug')
    .optional()
    .trim()
    .isSlug()
    .withMessage('Slug must be a valid URL-friendly slug'),
  handleValidationErrors,
];

export const validateUpdateOrg = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Organization name cannot be empty'),
  body('slug')
    .optional()
    .trim()
    .isSlug()
    .withMessage('Slug must be a valid URL-friendly slug'),
  handleValidationErrors,
];

/**
 * Validation rules for Project CRUD.
 */
export const validateCreateProject = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Project name is required'),
  body('description')
    .optional()
    .trim(),
  handleValidationErrors,
];

export const validateUpdateProject = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Project name cannot be empty'),
  body('description')
    .optional()
    .trim(),
  handleValidationErrors,
];

/**
 * Validation rules for Queue CRUD.
 */
export const validateCreateQueue = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Queue name is required'),
  body('projectId')
    .isUUID()
    .withMessage('Project ID must be a valid UUID'),
  body('maxConcurrency')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Max concurrency must be an integer greater than or equal to 1'),
  body('rateLimit')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Rate limit must be an integer greater than or equal to 1'),
  body('priority')
    .optional()
    .isInt()
    .withMessage('Priority must be an integer'),
  body('defaultRetryPolicyId')
    .custom((value) => {
      if (value === null || value === undefined || value === '') {
        return true;
      }
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(value)) {
        throw new Error('Default retry policy ID must be a valid UUID');
      }
      return true;
    }),
  handleValidationErrors,
];

export const validateUpdateQueue = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Queue name cannot be empty'),
  body('maxConcurrency')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Max concurrency must be an integer greater than or equal to 1'),
  body('rateLimit')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Rate limit must be an integer greater than or equal to 1'),
  body('priority')
    .optional()
    .isInt()
    .withMessage('Priority must be an integer'),
  body('defaultRetryPolicyId')
    .custom((value) => {
      if (value === null || value === undefined || value === '') {
        return true;
      }
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(value)) {
        throw new Error('Default retry policy ID must be a valid UUID');
      }
      return true;
    }),
  handleValidationErrors,
];

/**
 * Pagination & Search query validation.
 */
export const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100'),
  query('search')
    .optional()
    .trim(),
  handleValidationErrors,
];

/**
 * Validation rules for Job CRUD.
 */
export const validateCreateJob = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Job name is required'),
  body('queueId')
    .isUUID()
    .withMessage('Queue ID must be a valid UUID'),
  body('projectId')
    .isUUID()
    .withMessage('Project ID must be a valid UUID'),
  body('payload')
    .optional()
    .custom((val) => {
      if (typeof val === 'object' && val !== null) {
        return true;
      }
      throw new Error('Payload must be a JSON object');
    }),
  body('priority')
    .optional()
    .isInt()
    .withMessage('Priority must be an integer'),
  body('runAt')
    .custom((value) => {
      if (value === null || value === undefined || value === '') {
        return true;
      }
      const d = new Date(value);
      if (isNaN(d.getTime())) {
        throw new Error('runAt must be a valid ISO8601 date string');
      }
      return true;
    }),
  body('retryPolicyId')
    .optional()
    .isUUID()
    .withMessage('Retry policy ID must be a valid UUID'),
  body('maxDuration')
    .optional()
    .isInt({ min: 1 })
    .withMessage('maxDuration must be a positive integer'),
  handleValidationErrors,
];

export const validateBatchJobs = [
  body('jobs')
    .isArray({ min: 1 })
    .withMessage('Jobs must be a non-empty array'),
  body('jobs.*.name')
    .trim()
    .notEmpty()
    .withMessage('Job name is required for all jobs in batch'),
  body('jobs.*.queueId')
    .isUUID()
    .withMessage('Queue ID must be a valid UUID for all jobs in batch'),
  body('jobs.*.projectId')
    .isUUID()
    .withMessage('Project ID must be a valid UUID for all jobs in batch'),
  body('jobs.*.payload')
    .optional()
    .custom((val) => {
      if (typeof val === 'object' && val !== null) {
        return true;
      }
      throw new Error('Payload must be a JSON object');
    }),
  body('jobs.*.priority')
    .optional()
    .isInt()
    .withMessage('Priority must be an integer'),
  body('jobs.*.runAt')
    .optional()
    .isISO8601()
    .withMessage('runAt must be a valid ISO8601 date string'),
  body('jobs.*.retryPolicyId')
    .optional()
    .isUUID()
    .withMessage('Retry policy ID must be a valid UUID'),
  body('jobs.*.maxDuration')
    .optional()
    .isInt({ min: 1 })
    .withMessage('maxDuration must be a positive integer'),
  handleValidationErrors,
];

