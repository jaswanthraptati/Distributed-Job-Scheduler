import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seed() {
  console.log('Starting database seeding...');

  // 1. Clean existing records (in reverse order of dependency)
  console.log('Cleaning existing records...');
  await prisma.jobLog.deleteMany({});
  await prisma.jobExecution.deleteMany({});
  await prisma.deadLetterQueue.deleteMany({});
  await prisma.job.deleteMany({});
  await prisma.scheduledJob.deleteMany({});
  await prisma.queue.deleteMany({});
  await prisma.retryPolicy.deleteMany({});
  await prisma.project.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.workerHeartbeat.deleteMany({});
  await prisma.worker.deleteMany({});
  await prisma.organization.deleteMany({});

  // 2. Create Organization: CloudOps Labs
  console.log('Creating organization: CloudOps Labs...');
  const org = await prisma.organization.create({
    data: {
      name: 'CloudOps Labs',
      slug: 'cloudops',
    },
  });

  // 3. Create User: Jaswanth Raptati
  console.log('Creating admin user Jaswanth Raptati...');
  const passwordHash = await bcrypt.hash('12345678', 10);
  const user = await prisma.user.create({
    data: {
      email: 'jaswanth.raptati@gmail.com',
      passwordHash,
      firstName: 'Jaswanth',
      lastName: 'Raptati',
      organizationId: org.id,
    },
  });

  // 4. Create Project: Distributed Job Scheduler
  console.log('Creating project: Distributed Job Scheduler...');
  const project = await prisma.project.create({
    data: {
      name: 'Distributed Job Scheduler',
      description: 'A distributed job scheduling platform for asynchronous task execution featuring queue management, worker orchestration, retry mechanisms, scheduled jobs, dead-letter queues, and real-time monitoring.',
      organizationId: org.id,
    },
  });

  // 5. Create Retry Policies
  console.log('Creating retry policies...');
  const expPolicy = await prisma.retryPolicy.create({
    data: {
      name: 'Exponential Backoff 3x',
      projectId: project.id,
      maxRetries: 3,
      backoffFactor: 2,
      strategy: 'EXPONENTIAL',
    },
  });

  const fixedPolicy = await prisma.retryPolicy.create({
    data: {
      name: 'Fixed Backoff 5x',
      projectId: project.id,
      maxRetries: 5,
      backoffFactor: 5,
      strategy: 'FIXED',
    },
  });

  // 6. Create Queues
  console.log('Creating queues...');
  const defaultQueue = await prisma.queue.create({
    data: {
      name: 'Default',
      description: 'Default queue for general tasks',
      projectId: project.id,
      maxConcurrency: 5,
      rateLimit: 100,
      priority: 1,
      defaultRetryPolicyId: fixedPolicy.id,
    },
  });

  const invoiceQueue = await prisma.queue.create({
    data: {
      name: 'Invoice Generation',
      description: 'Processes monthly invoice compilation and PDF compilation',
      projectId: project.id,
      maxConcurrency: 3,
      rateLimit: 60,
      priority: 2,
      defaultRetryPolicyId: expPolicy.id,
    },
  });

  const newsletterQueue = await prisma.queue.create({
    data: {
      name: 'Newsletter Dispatch',
      description: 'Batches and delivers promotional client newsletters',
      projectId: project.id,
      maxConcurrency: 8,
      rateLimit: 200,
      priority: 3,
      defaultRetryPolicyId: fixedPolicy.id,
    },
  });

  const analyticsQueue = await prisma.queue.create({
    data: {
      name: 'Analytics',
      description: 'Processes data exports and CSV compilation',
      projectId: project.id,
      maxConcurrency: 2,
      rateLimit: 30,
      priority: 4,
      defaultRetryPolicyId: expPolicy.id,
    },
  });

  const maintenanceQueue = await prisma.queue.create({
    data: {
      name: 'Maintenance',
      description: 'Routine database cleanup and backup routines',
      projectId: project.id,
      maxConcurrency: 1,
      rateLimit: 10,
      priority: 5,
      defaultRetryPolicyId: fixedPolicy.id,
    },
  });

  // 7. Create Workers
  console.log('Creating worker hosts...');
  const workerA = await prisma.worker.create({
    data: {
      name: 'worker-host-a',
      host: '10.0.1.15',
      status: 'ONLINE',
      queues: JSON.stringify(['Default', 'Invoice Generation', 'Newsletter Dispatch']),
      lastHeartbeat: new Date(),
      createdAt: new Date(Date.now() - 16 * 60 * 1000), // Uptime: 16m
    },
  });

  const workerB = await prisma.worker.create({
    data: {
      name: 'worker-host-b',
      host: '10.0.1.18',
      status: 'OFFLINE',
      queues: JSON.stringify(['Analytics', 'Maintenance']),
      lastHeartbeat: new Date(Date.now() - 15 * 60 * 1000), // Offline
      createdAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
  });

  const workerC = await prisma.worker.create({
    data: {
      name: 'worker-host-c',
      host: '10.0.1.20',
      status: 'OFFLINE',
      queues: JSON.stringify(['Default']),
      lastHeartbeat: new Date(Date.now() - 18 * 60 * 1000), // Offline
      createdAt: new Date(Date.now() - 3 * 3600 * 1000),
    },
  });

  // Create Worker Heartbeat logs for history
  await prisma.workerHeartbeat.createMany({
    data: [
      { workerId: workerA.id, status: 'ONLINE', payload: JSON.stringify({ cpu: 42, memory: 58 }) },
      { workerId: workerB.id, status: 'OFFLINE', payload: 'Last seen offline' },
      { workerId: workerC.id, status: 'OFFLINE', payload: 'Last seen offline' },
    ],
  });

  // 8. Populate Jobs, Executions & Logs
  console.log('Populating job execution feeds...');

  // Helper to insert completed jobs
  const createCompletedJob = async (name, queueId, attempts, runtimeMs, dateOffset = 0) => {
    const job = await prisma.job.create({
      data: {
        name,
        status: 'COMPLETED',
        payload: JSON.stringify({ task: name }),
        queueId,
        projectId: project.id,
        runAt: new Date(Date.now() - 3600 * 1000 - dateOffset),
        attempts,
      },
    });

    // Seed previous failed executions if attempts > 0
    for (let i = 1; i < attempts; i++) {
      await prisma.jobExecution.create({
        data: {
          jobId: job.id,
          workerId: workerA.id,
          status: 'FAILED',
          error: 'Connection timeout',
          startedAt: new Date(Date.now() - 3700 * 1000 - i * 60000),
          finishedAt: new Date(Date.now() - 3700 * 1000 - i * 60000 + 2000),
        },
      });
    }

    const exec = await prisma.jobExecution.create({
      data: {
        jobId: job.id,
        workerId: workerA.id,
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 3600 * 1000 - dateOffset),
        finishedAt: new Date(Date.now() - 3600 * 1000 - dateOffset + runtimeMs),
      },
    });

    await prisma.jobLog.create({
      data: {
        jobId: job.id,
        executionId: exec.id,
        level: 'INFO',
        message: `Task execution successfully completed in ${runtimeMs}ms.`,
        timestamp: new Date(Date.now() - 3600 * 1000 - dateOffset + runtimeMs),
      },
    });
  };

  // 6 Completed jobs (sum of runtimes = 1284 ms, avg = 214 ms)
  await createCompletedJob('Database Optimization', maintenanceQueue.id, 0, 150, 5 * 24 * 3600 * 1000);
  await createCompletedJob('Cleanup Logs', maintenanceQueue.id, 0, 250, 4 * 24 * 3600 * 1000);
  await createCompletedJob('Export Analytics CSV', analyticsQueue.id, 0, 200, 3 * 24 * 3600 * 1000);
  await createCompletedJob('Newsletter Campaign', newsletterQueue.id, 0, 180, 2 * 24 * 3600 * 1000);
  await createCompletedJob('Refresh Cache', defaultQueue.id, 0, 300, 1 * 24 * 3600 * 1000);
  await createCompletedJob('Generate Weekly Metrics', analyticsQueue.id, 2, 204, 0); // attempts: 2

  // 3 Queued jobs
  const indexJob = await prisma.job.create({
    data: {
      name: 'Update Search Index',
      status: 'QUEUED',
      payload: JSON.stringify({ index: 'products' }),
      queueId: defaultQueue.id,
      projectId: project.id,
      attempts: 1,
    },
  });

  // Recent Failed execution for Update Search Index
  const indexExec = await prisma.jobExecution.create({
    data: {
      jobId: indexJob.id,
      workerId: workerA.id,
      status: 'FAILED',
      error: 'Elasticsearch connection timeout error.',
      startedAt: new Date(Date.now() - 5000),
      finishedAt: new Date(Date.now() - 2000),
    },
  });

  await prisma.jobLog.create({
    data: {
      jobId: indexJob.id,
      executionId: indexExec.id,
      level: 'ERROR',
      message: 'Failed to update search index: Connection refused by cluster.',
      timestamp: new Date(),
    },
  });

  await prisma.job.create({
    data: {
      name: 'CRM Synchronization',
      status: 'QUEUED',
      payload: JSON.stringify({ batchSize: 500 }),
      queueId: defaultQueue.id,
      projectId: project.id,
      attempts: 1,
    },
  });

  await prisma.job.create({
    data: {
      name: 'Monthly Billing',
      status: 'QUEUED',
      payload: JSON.stringify({ billingCycle: 'July' }),
      queueId: invoiceQueue.id,
      projectId: project.id,
      attempts: 1,
    },
  });

  // 1 Running job (Customer Usage Report)
  const customerJob = await prisma.job.create({
    data: {
      name: 'Customer Usage Report',
      status: 'RUNNING',
      payload: JSON.stringify({ customerId: 'cust_9013' }),
      queueId: defaultQueue.id,
      projectId: project.id,
      attempts: 2,
    },
  });

  await prisma.jobExecution.create({
    data: {
      jobId: customerJob.id,
      workerId: workerA.id,
      status: 'RUNNING',
      startedAt: new Date(Date.now() - 15000),
    },
  });

  // 1 Scheduled job
  await prisma.job.create({
    data: {
      name: 'Backup Database',
      status: 'SCHEDULED',
      payload: JSON.stringify({ compression: 'gzip' }),
      queueId: analyticsQueue.id,
      projectId: project.id,
      runAt: new Date(Date.now() + 3600 * 1000),
      attempts: 0,
    },
  });

  // 1 Failed / Dead Letter Queue job
  const deadJob = await prisma.job.create({
    data: {
      name: 'Send Invoice Emails',
      status: 'DEAD_LETTER',
      payload: JSON.stringify({ host: 'smtp.cloudops-mail.com', port: 587 }),
      queueId: invoiceQueue.id,
      projectId: project.id,
      runAt: new Date(Date.now() - 7200000),
      attempts: 5,
    },
  });

  for (let i = 1; i <= 5; i++) {
    const delayOffset = i * 24 * 3600 * 1000; // staggered by days
    const deadExec = await prisma.jobExecution.create({
      data: {
        jobId: deadJob.id,
        workerId: workerB.id,
        status: 'FAILED',
        error: 'SMTP connection timeout after maximum retries.',
        startedAt: new Date(Date.now() - delayOffset),
        finishedAt: new Date(Date.now() - delayOffset + 3000),
      },
    });

    await prisma.jobLog.create({
      data: {
        jobId: deadJob.id,
        executionId: deadExec.id,
        level: 'ERROR',
        message: `Attempt ${i}/5: SMTP connection timeout after maximum retries.`,
        timestamp: new Date(Date.now() - delayOffset + 1500),
      },
    });
  }

  await prisma.deadLetterQueue.create({
    data: {
      jobId: deadJob.id,
      projectId: project.id,
      reason: 'SMTP connection timeout after maximum retries.',
      failedAt: new Date(),
    },
  });

  console.log('Database seeding successfully finished!');
}

seed()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
