import prisma from '../config/database.js';

/**
 * Create a new Queue.
 */
export async function createQueue(req, res, next) {
  const { name, description, projectId, maxConcurrency, rateLimit, priority, defaultRetryPolicyId } = req.body;
  const organizationId = req.user.organizationId;

  try {
    // 1. Verify project belongs to user's organization
    const project = await prisma.project.findFirst({
      where: { id: projectId, organizationId },
    });

    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found in your organization',
      });
    }

    // 2. Check for queue name collision within project
    const existingQueue = await prisma.queue.findFirst({
      where: { projectId, name },
    });

    if (existingQueue) {
      return res.status(400).json({
        status: 'error',
        message: 'A queue with this name already exists in this project',
      });
    }

    // 3. Verify default retry policy if provided
    if (defaultRetryPolicyId) {
      const retryPolicy = await prisma.retryPolicy.findFirst({
        where: { id: defaultRetryPolicyId, projectId },
      });

      if (!retryPolicy) {
        return res.status(400).json({
          status: 'error',
          message: 'Retry policy not found or does not belong to this project',
        });
      }
    }

    // 4. Create Queue
    const queue = await prisma.queue.create({
      data: {
        name,
        description,
        projectId,
        maxConcurrency: maxConcurrency !== undefined ? maxConcurrency : 5,
        rateLimit: rateLimit !== undefined ? rateLimit : null,
        priority: priority !== undefined ? priority : 0,
        defaultRetryPolicyId: defaultRetryPolicyId || null,
      },
    });

    return res.status(201).json({
      status: 'success',
      data: { queue },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List all Queues scoped to user's organization.
 */
export async function listQueues(req, res, next) {
  const organizationId = req.user.organizationId;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const search = req.query.search || '';
  const projectId = req.query.projectId;
  const status = req.query.status;
  const skip = (page - 1) * limit;

  try {
    const where = {
      project: {
        organizationId,
      },
      ...(projectId ? { projectId } : {}),
      ...(status ? { status } : {}),
      ...(search ? { name: { contains: search } } : {}),
    };

    const [queues, total] = await prisma.$transaction([
      prisma.queue.findMany({
        where,
        skip,
        take: limit,
        include: {
          project: {
            select: { name: true },
          },
          defaultRetryPolicy: {
            select: { name: true, maxRetries: true, strategy: true },
          },
        },
        orderBy: [
          { priority: 'desc' },
          { name: 'asc' },
        ],
      }),
      prisma.queue.count({ where }),
    ]);

    const queuesWithPending = await Promise.all(
      queues.map(async (q) => {
        const pendingJobs = await prisma.job.count({
          where: {
            queueId: q.id,
            status: { in: ['QUEUED', 'SCHEDULED'] },
          },
        });
        return {
          ...q,
          pendingJobs,
        };
      })
    );

    return res.status(200).json({
      status: 'success',
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      data: { queues: queuesWithPending },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get a Queue by ID (must belong to user's organization).
 */
export async function getQueue(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        id,
        project: { organizationId },
      },
      include: {
        project: true,
        defaultRetryPolicy: true,
      },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { queue },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update a Queue (must belong to user's organization).
 */
export async function updateQueue(req, res, next) {
  const { id } = req.params;
  const { name, description, maxConcurrency, rateLimit, priority, defaultRetryPolicyId } = req.body;
  const organizationId = req.user.organizationId;

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found',
      });
    }

    const updateData = {};
    if (name && name !== queue.name) {
      // Check collision
      const collision = await prisma.queue.findFirst({
        where: {
          projectId: queue.projectId,
          name,
        },
      });

      if (collision) {
        return res.status(400).json({
          status: 'error',
          message: 'A queue with this name already exists in this project',
        });
      }
      updateData.name = name;
    }
    if (description !== undefined) updateData.description = description;
    if (maxConcurrency !== undefined) updateData.maxConcurrency = maxConcurrency;
    if (rateLimit !== undefined) updateData.rateLimit = rateLimit;
    if (priority !== undefined) updateData.priority = priority;
    
    if (defaultRetryPolicyId !== undefined) {
      if (defaultRetryPolicyId === null) {
        updateData.defaultRetryPolicyId = null;
      } else {
        const retryPolicy = await prisma.retryPolicy.findFirst({
          where: { id: defaultRetryPolicyId, projectId: queue.projectId },
        });

        if (!retryPolicy) {
          return res.status(400).json({
            status: 'error',
            message: 'Retry policy not found or does not belong to this project',
          });
        }
        updateData.defaultRetryPolicyId = defaultRetryPolicyId;
      }
    }

    const updatedQueue = await prisma.queue.update({
      where: { id },
      data: updateData,
    });

    return res.status(200).json({
      status: 'success',
      data: { queue: updatedQueue },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete a Queue.
 */
export async function deleteQueue(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found',
      });
    }

    await prisma.queue.delete({
      where: { id },
    });

    return res.status(200).json({
      status: 'success',
      message: 'Queue deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Pause a Queue.
 */
export async function pauseQueue(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found',
      });
    }

    const updated = await prisma.queue.update({
      where: { id },
      data: { status: 'PAUSED' },
    });

    return res.status(200).json({
      status: 'success',
      data: { queue: updated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Resume a Queue.
 */
export async function resumeQueue(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found',
      });
    }

    const updated = await prisma.queue.update({
      where: { id },
      data: { status: 'ACTIVE' },
    });

    return res.status(200).json({
      status: 'success',
      data: { queue: updated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Queue statistics.
 */
export async function getQueueStats(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const queue = await prisma.queue.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found',
      });
    }

    // 1. Job counts by status
    const statusCounts = await prisma.job.groupBy({
      by: ['status'],
      where: { queueId: id },
      _count: { _all: true },
    });

    const counts = {
      QUEUED: 0,
      SCHEDULED: 0,
      CLAIMED: 0,
      RUNNING: 0,
      COMPLETED: 0,
      FAILED: 0,
      RETRYING: 0,
      DEAD_LETTER: 0,
    };

    statusCounts.forEach((group) => {
      if (counts[group.status] !== undefined) {
        counts[group.status] = group._count._all;
      }
    });

    // 2. Average execution duration
    const recentExecutions = await prisma.jobExecution.findMany({
      where: {
        job: { queueId: id },
        status: 'COMPLETED',
        finishedAt: { not: null },
      },
      select: {
        startedAt: true,
        finishedAt: true,
      },
      take: 100,
      orderBy: { finishedAt: 'desc' },
    });

    let avgDurationMs = 0;
    if (recentExecutions.length > 0) {
      const sum = recentExecutions.reduce((acc, exec) => {
        return acc + (new Date(exec.finishedAt) - new Date(exec.startedAt));
      }, 0);
      avgDurationMs = Math.round(sum / recentExecutions.length);
    }

    // 3. Last activity
    const lastExecution = await prisma.jobExecution.findFirst({
      where: { job: { queueId: id } },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    });

    // 4. Total attempts for retry rate
    const totalAttemptsGroup = await prisma.job.aggregate({
      where: { queueId: id },
      _sum: { attempts: true },
    });
    const totalAttempts = totalAttemptsGroup._sum.attempts || 0;

    return res.status(200).json({
      status: 'success',
      data: {
        queueId: id,
        name: queue.name,
        stats: {
          jobCounts: counts,
          avgDurationMs,
          totalJobs: Object.values(counts).reduce((a, b) => a + b, 0),
          lastActivity: lastExecution ? lastExecution.startedAt : null,
          totalAttempts,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}
