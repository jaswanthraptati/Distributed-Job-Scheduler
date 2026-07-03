import prisma from '../config/database.js';

/**
 * Enqueue/Schedule a Job.
 */
export async function createJob(req, res, next) {
  const { name, queueId, projectId, payload, priority, runAt, retryPolicyId, maxDuration } = req.body;
  const organizationId = req.user.organizationId;

  try {
    // 1. Verify project belongs to organization
    const project = await prisma.project.findFirst({
      where: { id: projectId, organizationId },
    });

    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found in your organization',
      });
    }

    // 2. Verify queue belongs to project
    const queue = await prisma.queue.findFirst({
      where: { id: queueId, projectId },
    });

    if (!queue) {
      return res.status(404).json({
        status: 'error',
        message: 'Queue not found in this project',
      });
    }

    // 3. Verify retry policy if provided
    if (retryPolicyId) {
      const retryPolicy = await prisma.retryPolicy.findFirst({
        where: { id: retryPolicyId, projectId },
      });

      if (!retryPolicy) {
        return res.status(400).json({
          status: 'error',
          message: 'Retry policy not found in this project',
        });
      }
    }

    // 4. Calculate initial status
    const scheduledTime = runAt ? new Date(runAt) : new Date();
    const isFuture = scheduledTime.getTime() > Date.now();
    const status = isFuture ? 'SCHEDULED' : 'QUEUED';

    // 5. Create Job
    const job = await prisma.job.create({
      data: {
        name,
        status,
        payload: payload ? JSON.stringify(payload) : '{}',
        queueId,
        projectId,
        priority: priority !== undefined ? priority : 0,
        runAt: scheduledTime,
        retryPolicyId: retryPolicyId || null,
        maxDuration: maxDuration !== undefined ? maxDuration : 300,
        attempts: 0,
      },
    });

    // Create initial log
    await prisma.jobLog.create({
      data: {
        jobId: job.id,
        level: 'INFO',
        message: isFuture
          ? `Job scheduled to run at ${scheduledTime.toISOString()}`
          : 'Job enqueued and ready for execution',
      },
    });

    return res.status(201).json({
      status: 'success',
      data: { job: { ...job, payload: JSON.parse(job.payload) } },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List Jobs for the user's organization.
 */
export async function listJobs(req, res, next) {
  const organizationId = req.user.organizationId;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const search = req.query.search || '';
  const projectId = req.query.projectId;
  const queueId = req.query.queueId;
  const status = req.query.status;
  const skip = (page - 1) * limit;

  try {
    const where = {
      project: {
        organizationId,
      },
      ...(projectId ? { projectId } : {}),
      ...(queueId ? { queueId } : {}),
      ...(status ? { status } : {}),
      ...(search ? { name: { contains: search } } : {}),
    };

    const [jobs, total] = await prisma.$transaction([
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        include: {
          queue: { select: { name: true } },
          project: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.job.count({ where }),
    ]);

    // Parse payload string to JSON object for all list response items
    const parsedJobs = jobs.map((job) => ({
      ...job,
      payload: JSON.parse(job.payload),
    }));

    return res.status(200).json({
      status: 'success',
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      data: { jobs: parsedJobs },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get a single Job details.
 */
export async function getJob(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const job = await prisma.job.findFirst({
      where: {
        id,
        project: { organizationId },
      },
      include: {
        queue: true,
        project: true,
        retryPolicy: true,
        deadLetterQueue: true,
      },
    });

    if (!job) {
      return res.status(404).json({
        status: 'error',
        message: 'Job not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { job: { ...job, payload: JSON.parse(job.payload) } },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete / Cancel a Job.
 */
export async function deleteJob(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const job = await prisma.job.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!job) {
      return res.status(404).json({
        status: 'error',
        message: 'Job not found',
      });
    }

    if (job.status === 'RUNNING' || job.status === 'CLAIMED') {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot delete/cancel a job that is currently executing',
      });
    }

    // Cascade deletes in SQLite/Prisma deletes related JobLogs, JobExecutions, and DeadLetterQueue records.
    await prisma.job.delete({
      where: { id },
    });

    return res.status(200).json({
      status: 'success',
      message: 'Job deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Manually retry/replay a failed job (especially from DLQ).
 */
export async function retryJob(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const job = await prisma.job.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!job) {
      return res.status(404).json({
        status: 'error',
        message: 'Job not found',
      });
    }

    const allowRetryStatuses = ['FAILED', 'DEAD_LETTER', 'CANCELLED', 'COMPLETED'];
    if (!allowRetryStatuses.includes(job.status)) {
      return res.status(400).json({
        status: 'error',
        message: `Only jobs in ${allowRetryStatuses.join(', ')} statuses can be retried. Current status is: ${job.status}`,
      });
    }

    const updatedJob = await prisma.$transaction(async (tx) => {
      // 1. Delete dead letter queue association if existed
      if (job.status === 'DEAD_LETTER') {
        await tx.deadLetterQueue.deleteMany({
          where: { jobId: id },
        });
      }

      // 2. Reset job status to QUEUED and runAt to now
      const updated = await tx.job.update({
        where: { id: id },
        data: {
          status: 'QUEUED',
          attempts: 0,
          runAt: new Date(),
        },
      });

      // 3. Create retry log entry
      await tx.jobLog.create({
        data: {
          jobId: id,
          level: 'INFO',
          message: 'Job manually re-queued for execution',
        },
      });

      return updated;
    });

    return res.status(200).json({
      status: 'success',
      data: { job: { ...updatedJob, payload: JSON.parse(updatedJob.payload) } },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Submit a Batch of Jobs.
 */
export async function batchJobs(req, res, next) {
  const { jobs } = req.body;
  const organizationId = req.user.organizationId;

  try {
    // 1. Verify project & queue ownership for all items in batch
    const verifiedJobs = [];

    // Run verification sequentially inside the request or fetch all projects/queues at once
    // To be efficient, let's fetch all project and queue IDs linked to organization first
    const organizationProjects = await prisma.project.findMany({
      where: { organizationId },
      select: { id: true, queues: { select: { id: true } } },
    });

    const projectSet = new Set(organizationProjects.map((p) => p.id));
    const projectQueuesMap = new Map();
    organizationProjects.forEach((p) => {
      projectQueuesMap.set(p.id, new Set(p.queues.map((q) => q.id)));
    });

    for (const [index, jobInput] of jobs.entries()) {
      if (!projectSet.has(jobInput.projectId)) {
        return res.status(400).json({
          status: 'error',
          message: `Batch item at index ${index} contains an invalid Project ID or project not in your organization`,
        });
      }

      const queuesSet = projectQueuesMap.get(jobInput.projectId);
      if (!queuesSet.has(jobInput.queueId)) {
        return res.status(400).json({
          status: 'error',
          message: `Batch item at index ${index} contains a Queue ID that does not belong to Project ${jobInput.projectId}`,
        });
      }

      const runAt = jobInput.runAt ? new Date(jobInput.runAt) : new Date();
      const status = runAt.getTime() > Date.now() ? 'SCHEDULED' : 'QUEUED';

      verifiedJobs.push({
        name: jobInput.name,
        status,
        payload: jobInput.payload ? JSON.stringify(jobInput.payload) : '{}',
        queueId: jobInput.queueId,
        projectId: jobInput.projectId,
        priority: jobInput.priority !== undefined ? jobInput.priority : 0,
        runAt,
        retryPolicyId: jobInput.retryPolicyId || null,
        maxDuration: jobInput.maxDuration !== undefined ? jobInput.maxDuration : 300,
        attempts: 0,
      });
    }

    // 2. Create all jobs in a Prisma transaction
    const createdJobs = await prisma.$transaction(async (tx) => {
      const records = [];
      for (const data of verifiedJobs) {
        const job = await tx.job.create({ data });
        
        await tx.jobLog.create({
          data: {
            jobId: job.id,
            level: 'INFO',
            message: data.status === 'SCHEDULED'
              ? `Job batch scheduled to run at ${data.runAt.toISOString()}`
              : 'Job batch enqueued and ready for execution',
          },
        });

        records.push({ ...job, payload: JSON.parse(job.payload) });
      }
      return records;
    });

    return res.status(201).json({
      status: 'success',
      data: { jobs: createdJobs },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Logs for a Job.
 */
export async function getJobLogs(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const job = await prisma.job.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!job) {
      return res.status(404).json({
        status: 'error',
        message: 'Job not found',
      });
    }

    const logs = await prisma.jobLog.findMany({
      where: { jobId: id },
      orderBy: { timestamp: 'asc' },
    });

    return res.status(200).json({
      status: 'success',
      data: { logs },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Execution history attempts for a Job.
 */
export async function getJobExecutions(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const job = await prisma.job.findFirst({
      where: {
        id,
        project: { organizationId },
      },
    });

    if (!job) {
      return res.status(404).json({
        status: 'error',
        message: 'Job not found',
      });
    }

    const executions = await prisma.jobExecution.findMany({
      where: { jobId: id },
      include: {
        worker: { select: { name: true } },
      },
      orderBy: { startedAt: 'desc' },
    });

    return res.status(200).json({
      status: 'success',
      data: { executions },
    });
  } catch (error) {
    next(error);
  }
}
