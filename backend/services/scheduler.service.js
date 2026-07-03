import prisma from '../config/database.js';
import { calculateNextCronRun, calculateBackoff } from '../utils/scheduler.helper.js';

let schedulerIntervalId = null;
const TICK_INTERVAL_MS = 2000; // Run every 2 seconds

/**
 * Handle job failure: calculate retries or move to Dead Letter Queue.
 * @param {string} jobId 
 * @param {string} errorMsg 
 * @param {object} [tx] - Optional Prisma transaction client
 */
export async function handleJobFailure(jobId, errorMsg, tx = prisma) {
  try {
    // 1. Fetch job with its policy and queue policy
    const job = await tx.job.findUnique({
      where: { id: jobId },
      include: {
        retryPolicy: true,
        queue: {
          include: {
            defaultRetryPolicy: true,
          },
        },
      },
    });

    if (!job) {
      console.error(`Scheduler error: Job ${jobId} not found for failure processing.`);
      return;
    }

    // 2. Determine active retry policy (job policy takes precedence over queue default policy)
    const policy = job.retryPolicy || job.queue.defaultRetryPolicy;
    const maxRetries = policy ? policy.maxRetries : 3;

    if (job.attempts < maxRetries) {
      // Retrying
      const delayMs = calculateBackoff(policy || { strategy: 'EXPONENTIAL', backoffFactor: 2 }, job.attempts);
      const runAt = new Date(Date.now() + delayMs);

      console.log(`Job ${jobId} failed (attempt ${job.attempts}/${maxRetries}). Scheduling retry in ${delayMs / 1000}s at ${runAt.toISOString()}`);

      await tx.job.update({
        where: { id: jobId },
        data: {
          status: 'RETRYING',
          runAt,
        },
      });

      await tx.jobLog.create({
        data: {
          jobId,
          level: 'WARN',
          message: `Attempt ${job.attempts} failed. Retrying in ${delayMs / 1000}s. Error: ${errorMsg.substring(0, 500)}`,
        },
      });
    } else {
      // Dead Letter Queue
      console.log(`Job ${jobId} failed all ${job.attempts} attempts. Moving to Dead Letter Queue (DLQ).`);

      await tx.$transaction(async (innerTx) => {
        await innerTx.job.update({
          where: { id: jobId },
          data: {
            status: 'DEAD_LETTER',
          },
        });

        await innerTx.deadLetterQueue.upsert({
          where: { jobId },
          update: {
            reason: errorMsg,
            failedAt: new Date(),
          },
          create: {
            jobId,
            projectId: job.projectId,
            reason: errorMsg,
          },
        });

        await innerTx.jobLog.create({
          data: {
            jobId,
            level: 'ERROR',
            message: `Job failed after exceeding max retries (${maxRetries}). Moved to Dead Letter Queue. Error: ${errorMsg.substring(0, 500)}`,
          },
        });
      });
    }
  } catch (err) {
    console.error(`Error handling job failure for ${jobId}:`, err);
  }
}

/**
 * Perform one tick of the Scheduler.
 */
async function tick() {
  const now = new Date();

  try {
    // === 1. Worker Heartbeat Monitor ===
    const staleHeartbeatLimit = new Date(Date.now() - 30 * 1000); // 30s ago
    const staleWorkers = await prisma.worker.findMany({
      where: {
        status: { in: ['ONLINE', 'BUSY'] },
        lastHeartbeat: { lt: staleHeartbeatLimit },
      },
    });

    for (const worker of staleWorkers) {
      console.log(`Worker "${worker.name}" (${worker.id}) heartbeat timeout. Marking OFFLINE.`);
      
      await prisma.$transaction(async (tx) => {
        // Mark worker offline
        await tx.worker.update({
          where: { id: worker.id },
          data: { status: 'OFFLINE' },
        });

        // Record offline heartbeat history entry
        await tx.workerHeartbeat.create({
          data: {
            workerId: worker.id,
            status: 'OFFLINE',
            payload: 'Heartbeat missed, set OFFLINE by scheduler.',
          },
        });

        // Find running executions
        const activeExecutions = await tx.jobExecution.findMany({
          where: {
            workerId: worker.id,
            status: 'RUNNING',
          },
        });

        for (const exec of activeExecutions) {
          // Mark execution failed
          await tx.jobExecution.update({
            where: { id: exec.id },
            data: {
              status: 'FAILED',
              error: 'Worker heartbeat timeout: worker went offline',
              finishedAt: now,
            },
          });

          // Handle job retry/DLQ transition
          await handleJobFailure(exec.jobId, 'Worker offline', tx);
        }
      });
    }

    // === 2. Job Timeout Checker ===
    // Find all running executions
    const runningExecutions = await prisma.jobExecution.findMany({
      where: { status: 'RUNNING' },
      include: { job: true },
    });

    for (const exec of runningExecutions) {
      const elapsedSeconds = (Date.now() - new Date(exec.startedAt).getTime()) / 1000;
      if (elapsedSeconds > exec.job.maxDuration) {
        console.log(`Job execution ${exec.id} (Job: ${exec.jobId}) exceeded maxDuration of ${exec.job.maxDuration}s. Terminating.`);
        
        await prisma.$transaction(async (tx) => {
          await tx.jobExecution.update({
            where: { id: exec.id },
            data: {
              status: 'FAILED',
              error: `Execution exceeded maximum duration limit of ${exec.job.maxDuration}s`,
              finishedAt: now,
            },
          });

          await tx.jobLog.create({
            data: {
              jobId: exec.jobId,
              executionId: exec.id,
              level: 'ERROR',
              message: `Job timed out after running for ${elapsedSeconds.toFixed(1)} seconds.`,
            },
          });

          await handleJobFailure(exec.jobId, `Timeout after ${exec.job.maxDuration}s`, tx);
        });
      }
    }

    // === 3. Trigger Scheduled/Retrying Jobs to QUEUED ===
    // Scan for SCHEDULED or RETRYING jobs where runAt <= now
    const runnableScheduledJobs = await prisma.job.findMany({
      where: {
        status: { in: ['SCHEDULED', 'RETRYING'] },
        runAt: { lte: now },
      },
    });

    if (runnableScheduledJobs.length > 0) {
      console.log(`Scheduler: Moving ${runnableScheduledJobs.length} delayed/retrying jobs to QUEUED.`);
      await prisma.job.updateMany({
        where: {
          id: { in: runnableScheduledJobs.map(j => j.id) },
        },
        data: {
          status: 'QUEUED',
        },
      });
    }

    // === 4. Trigger Scheduled Cron Jobs ===
    const triggeredCronJobs = await prisma.scheduledJob.findMany({
      where: {
        status: 'ACTIVE',
        nextRunAt: { lte: now },
      },
    });

    for (const cronJob of triggeredCronJobs) {
      console.log(`Cron Trigger: Creating job instance for scheduled cron job "${cronJob.name}"`);

      await prisma.$transaction(async (tx) => {
        // Enqueue job instance
        await tx.job.create({
          data: {
            name: `${cronJob.name}_run_${Date.now()}`,
            status: 'QUEUED',
            payload: cronJob.payload,
            queueId: cronJob.queueId,
            projectId: cronJob.projectId,
            runAt: now,
            attempts: 0,
          },
        });

        // Calculate next run date
        const nextRunAt = calculateNextCronRun(cronJob.cronExpression, now);

        // Update schedule metadata
        await tx.scheduledJob.update({
          where: { id: cronJob.id },
          data: {
            lastRunAt: now,
            nextRunAt,
          },
        });
      });
    }

  } catch (err) {
    console.error('Error during scheduler tick:', err);
  }
}

/**
 * Start the Scheduler Service polling loop.
 */
export function startScheduler() {
  if (schedulerIntervalId) {
    console.log('Scheduler is already running.');
    return;
  }

  console.log(`Starting Scheduler Service (ticking every ${TICK_INTERVAL_MS / 1000}s)...`);
  schedulerIntervalId = setInterval(tick, TICK_INTERVAL_MS);
}

/**
 * Stop the Scheduler Service polling loop.
 */
export function stopScheduler() {
  if (!schedulerIntervalId) {
    console.log('Scheduler is not running.');
    return;
  }

  console.log('Stopping Scheduler Service...');
  clearInterval(schedulerIntervalId);
  schedulerIntervalId = null;
}
