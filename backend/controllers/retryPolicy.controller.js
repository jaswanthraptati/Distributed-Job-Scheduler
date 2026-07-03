import prisma from '../config/database.js';

/**
 * List all Retry Policies scoped to user's organization.
 */
export async function listRetryPolicies(req, res, next) {
  const organizationId = req.user.organizationId;
  const projectId = req.query.projectId;

  try {
    const where = {
      project: {
        organizationId,
      },
      ...(projectId ? { projectId } : {}),
    };

    const retryPolicies = await prisma.retryPolicy.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    return res.status(200).json({
      status: 'success',
      data: { retryPolicies },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create a new Retry Policy.
 */
export async function createRetryPolicy(req, res, next) {
  const { name, projectId, maxRetries, backoffFactor, strategy } = req.body;
  const organizationId = req.user.organizationId;

  try {
    const project = await prisma.project.findFirst({
      where: { id: projectId, organizationId },
    });

    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found in your organization',
      });
    }

    const retryPolicy = await prisma.retryPolicy.create({
      data: {
        name,
        projectId,
        maxRetries: maxRetries !== undefined ? maxRetries : 3,
        backoffFactor: backoffFactor !== undefined ? backoffFactor : 2,
        strategy: strategy || 'EXPONENTIAL',
      },
    });

    return res.status(201).json({
      status: 'success',
      data: { retryPolicy },
    });
  } catch (error) {
    next(error);
  }
}
