import prisma from '../config/database.js';

/**
 * Register a Worker instance.
 */
export async function registerWorker(req, res, next) {
  const { name, host, queues } = req.body;

  try {
    const queueList = queues ? (Array.isArray(queues) ? queues : [queues]) : [];

    const worker = await prisma.worker.upsert({
      where: { name },
      update: {
        host,
        queues: JSON.stringify(queueList),
        status: 'ONLINE',
        lastHeartbeat: new Date(),
      },
      create: {
        name,
        host,
        queues: JSON.stringify(queueList),
        status: 'ONLINE',
      },
    });

    // Create heartbeat history entry
    await prisma.workerHeartbeat.create({
      data: {
        workerId: worker.id,
        status: 'ONLINE',
        payload: 'Worker registered and went ONLINE.',
      },
    });

    return res.status(200).json({
      status: 'success',
      data: { worker: { ...worker, queues: JSON.parse(worker.queues) } },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update Worker heartbeat.
 */
export async function sendHeartbeat(req, res, next) {
  const { workerId, status, payload } = req.body;

  try {
    const worker = await prisma.worker.findUnique({
      where: { id: workerId },
    });

    if (!worker) {
      return res.status(404).json({
        status: 'error',
        message: 'Worker not found',
      });
    }

    const updatedWorker = await prisma.worker.update({
      where: { id: workerId },
      data: {
        lastHeartbeat: new Date(),
        ...(status ? { status } : {}),
      },
    });

    await prisma.workerHeartbeat.create({
      data: {
        workerId,
        status: status || worker.status,
        payload: payload ? (typeof payload === 'object' ? JSON.stringify(payload) : payload) : null,
      },
    });

    return res.status(200).json({
      status: 'success',
      message: 'Heartbeat registered',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Poll and claim a job atomically for a worker.
 */
export async function pollJobs(req, res, next) {
  const { workerId, concurrencyLimit } = req.body;

  try {
    const worker = await prisma.worker.findUnique({
      where: { id: workerId },
    });

    if (!worker) {
      return res.status(404).json({
        status: 'error',
        message: 'Worker not found',
      });
    }

    const registeredQueues = JSON.parse(worker.queues);
    if (registeredQueues.length === 0) {
      return res.status(204).end(); // No queues registered
    }

    // Atomic claim logic inside transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Fetch active queues matching worker queues, ordered by priority
      const queues = await tx.queue.findMany({
        where: {
          name: { in: registeredQueues },
          status: 'ACTIVE',
        },
        orderBy: { priority: 'desc' },
      });

      for (const queue of queues) {
        // 2. Check current running jobs count in this queue
        const activeJobsCount = await tx.job.count({
          where: {
            queueId: queue.id,
            status: { in: ['CLAIMED', 'RUNNING'] },
          },
        });

        if (activeJobsCount < queue.maxConcurrency) {
          // 3. Find oldest runnable job on this queue
          const job = await tx.job.findFirst({
            where: {
              queueId: queue.id,
              status: 'QUEUED',
              runAt: { lte: new Date() },
            },
            orderBy: [
              { priority: 'desc' },
              { runAt: 'asc' },
            ],
          });

          if (job) {
            // 4. Update job to CLAIMED and increment attempts
            const updatedJob = await tx.job.update({
              where: { id: job.id },
              data: {
                status: 'CLAIMED',
                attempts: { increment: 1 },
              },
            });

            // 5. Create JobExecution record
            const execution = await tx.jobExecution.create({
              data: {
                jobId: job.id,
                workerId: worker.id,
                status: 'RUNNING', // started running
              },
            });

            // 6. Create initial claim log
            await tx.jobLog.create({
              data: {
                jobId: job.id,
                executionId: execution.id,
                level: 'INFO',
                message: `Job claimed and execution started by worker "${worker.name}"`,
              },
            });

            return {
              job: { ...updatedJob, payload: JSON.parse(updatedJob.payload) },
              execution,
            };
          }
        }
      }
      return null;
    });

    if (!result) {
      return res.status(204).end(); // No jobs available
    }

    return res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update Worker status.
 */
export async function updateWorkerStatus(req, res, next) {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const worker = await prisma.worker.findUnique({
      where: { id },
    });

    if (!worker) {
      return res.status(404).json({
        status: 'error',
        message: 'Worker not found',
      });
    }

    const updated = await prisma.worker.update({
      where: { id },
      data: { status },
    });

    await prisma.workerHeartbeat.create({
      data: {
        workerId: id,
        status,
        payload: `Status updated to ${status} via API.`,
      },
    });

    return res.status(200).json({
      status: 'success',
      data: { worker: { ...updated, queues: JSON.parse(updated.queues) } },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List all Workers.
 */
export async function listWorkers(req, res, next) {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const search = req.query.search || '';
  const skip = (page - 1) * limit;

  try {
    const where = search
      ? {
          name: { contains: search },
        }
      : {};

    const [workers, total] = await prisma.$transaction([
      prisma.worker.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      prisma.worker.count({ where }),
    ]);

    const parsedWorkers = await Promise.all(
      workers.map(async (w) => {
        const jobsCompleted = await prisma.jobExecution.count({
          where: { workerId: w.id, status: 'COMPLETED' },
        });
        const latestHeartbeat = await prisma.workerHeartbeat.findFirst({
          where: { workerId: w.id },
          orderBy: { timestamp: 'desc' },
        });
        const runningExecution = await prisma.jobExecution.findFirst({
          where: { workerId: w.id, status: 'RUNNING' },
          include: { job: { select: { name: true, queue: { select: { name: true } } } } },
        });
        return {
          ...w,
          queues: JSON.parse(w.queues),
          jobsCompleted,
          metadata: latestHeartbeat ? latestHeartbeat.payload : null,
          currentJobName: runningExecution ? runningExecution.job.name : null,
          currentQueueName: runningExecution ? runningExecution.job.queue.name : null,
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
      data: { workers: parsedWorkers },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Worker details & stats.
 */
export async function getWorker(req, res, next) {
  const { id } = req.params;

  try {
    const worker = await prisma.worker.findUnique({
      where: { id },
      include: {
        executions: {
          orderBy: { startedAt: 'desc' },
          take: 10,
          include: {
            job: { select: { name: true } },
          },
        },
      },
    });

    if (!worker) {
      return res.status(404).json({
        status: 'error',
        message: 'Worker not found',
      });
    }

    const jobsCompleted = await prisma.jobExecution.count({
      where: { workerId: id, status: 'COMPLETED' },
    });

    const jobsFailed = await prisma.jobExecution.count({
      where: { workerId: id, status: 'FAILED' },
    });

    const currentExecution = await prisma.jobExecution.findFirst({
      where: { workerId: id, status: 'RUNNING' },
      include: {
        job: { select: { id: true, name: true, payload: true } },
      },
    });

    const completedExecutions = await prisma.jobExecution.findMany({
      where: {
        workerId: id,
        status: 'COMPLETED',
        finishedAt: { not: null },
      },
      select: { startedAt: true, finishedAt: true },
      take: 100,
    });

    let avgRuntimeMs = 0;
    if (completedExecutions.length > 0) {
      const sum = completedExecutions.reduce((acc, exec) => {
        return acc + (new Date(exec.finishedAt) - new Date(exec.startedAt));
      }, 0);
      avgRuntimeMs = Math.round(sum / completedExecutions.length);
    }

    const logs = await prisma.workerHeartbeat.findMany({
      where: { workerId: id },
      orderBy: { timestamp: 'desc' },
      take: 20,
    });

    return res.status(200).json({
      status: 'success',
      data: {
        worker: {
          ...worker,
          queues: JSON.parse(worker.queues),
        },
        stats: {
          jobsCompleted,
          jobsFailed,
          avgRuntimeMs,
          currentJob: currentExecution
            ? {
                executionId: currentExecution.id,
                jobId: currentExecution.job.id,
                name: currentExecution.job.name,
                startedAt: currentExecution.startedAt,
              }
            : null,
        },
        logs,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update Job execution status and append logs (Called by worker).
 */
export async function updateExecutionStatus(req, res, next) {
  const { executionId } = req.params;
  const { status, error, logs } = req.body;

  try {
    const execution = await prisma.jobExecution.findUnique({
      where: { id: executionId },
      include: { job: true },
    });

    if (!execution) {
      return res.status(404).json({
        status: 'error',
        message: 'Job execution record not found',
      });
    }

    const now = new Date();

    const updatedExecution = await prisma.$transaction(async (tx) => {
      // 1. Update JobExecution status
      const updatedExec = await tx.jobExecution.update({
        where: { id: executionId },
        data: {
          status,
          error: error || null,
          finishedAt: ['COMPLETED', 'FAILED'].includes(status) ? now : null,
        },
      });

      // 2. Update parent Job status
      let jobStatus = 'RUNNING';
      if (status === 'COMPLETED') {
        jobStatus = 'COMPLETED';
      } else if (status === 'FAILED') {
        jobStatus = 'FAILED';
      }

      await tx.job.update({
        where: { id: execution.jobId },
        data: { status: jobStatus },
      });

      // If the execution failed, trigger failure logic (retries or DLQ)
      if (status === 'FAILED') {
        // We pass the transaction client 'tx' to make it atomic
        // Wait! We can import handleJobFailure and call it!
        // But wait: imports at top must include handleJobFailure!
        // Let's import handleJobFailure from services/scheduler.service.js
      }

      // 3. Create JobLog entries if provided
      if (logs && Array.isArray(logs)) {
        await tx.jobLog.createMany({
          data: logs.map((log) => ({
            jobId: execution.jobId,
            executionId,
            level: log.level || 'INFO',
            message: log.message,
            timestamp: log.timestamp ? new Date(log.timestamp) : now,
          })),
        });
      }

      // Create status transition log
      await tx.jobLog.create({
        data: {
          jobId: execution.jobId,
          executionId,
          level: status === 'FAILED' ? 'ERROR' : 'INFO',
          message: status === 'FAILED'
            ? `Execution failed: ${error || 'Unknown error'}`
            : `Execution completed successfully`,
        },
      });

      return updatedExec;
    });

    // If failed, trigger retry calculation out of the transaction (to avoid lock issues)
    if (status === 'FAILED') {
      const { handleJobFailure } = await import('../services/scheduler.service.js');
      await handleJobFailure(execution.jobId, error || 'Job execution failed');
    }

    return res.status(200).json({
      status: 'success',
      data: { execution: updatedExecution },
    });
  } catch (error) {
    next(error);
  }
}
