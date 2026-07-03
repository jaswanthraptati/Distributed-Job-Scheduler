// Centralized Mock Data Store for Distributed Job Scheduler
// Provides perfect consistency and fully simulated persistence on the client side.

const initialUser = {
  id: 'user_1',
  email: 'jaswanth.raptati@gmail.com',
  firstName: 'Jaswanth',
  lastName: 'Raptati',
  organization: {
    id: 'org_1',
    name: 'CloudOps Labs',
    slug: 'cloudops',
  }
};

const initialProjects = [
  {
    id: 'project_1',
    name: 'Distributed Job Scheduler',
    description: 'A distributed job scheduling platform for asynchronous task execution featuring queue management, worker orchestration, retry mechanisms, scheduled jobs, dead-letter queues, and real-time monitoring.',
    status: 'ACTIVE',
    createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString() // 30 days ago
  }
];

const initialQueues = [
  {
    id: 'q_default',
    name: 'Default',
    description: 'Default queue for general tasks',
    maxConcurrency: 5,
    rateLimit: 100,
    priority: 1,
    status: 'ACTIVE',
    defaultRetryPolicy: { name: 'Fixed Backoff 5x' },
  },
  {
    id: 'q_invoice',
    name: 'Invoice Generation',
    description: 'Processes monthly invoice compilation and PDF compilation',
    maxConcurrency: 3,
    rateLimit: 60,
    priority: 2,
    status: 'ACTIVE',
    defaultRetryPolicy: { name: 'Exponential Backoff 3x' },
  },
  {
    id: 'q_analytics',
    name: 'Analytics',
    description: 'Processes data exports and CSV compilation',
    maxConcurrency: 2,
    rateLimit: 30,
    priority: 4,
    status: 'ACTIVE',
    defaultRetryPolicy: { name: 'Exponential Backoff 3x' },
  },
  {
    id: 'q_newsletter',
    name: 'Newsletter Dispatch',
    description: 'Batches and delivers promotional client newsletters',
    maxConcurrency: 8,
    rateLimit: 200,
    priority: 3,
    status: 'ACTIVE',
    defaultRetryPolicy: { name: 'Fixed Backoff 5x' },
  },
  {
    id: 'q_maintenance',
    name: 'Maintenance',
    description: 'Routine database cleanup and backup routines',
    maxConcurrency: 1,
    rateLimit: 10,
    priority: 5,
    status: 'ACTIVE',
    defaultRetryPolicy: { name: 'Fixed Backoff 5x' },
  }
];

const initialWorkers = [
  {
    id: 'w_host_a',
    name: 'worker-host-a',
    host: '10.0.1.15',
    status: 'Online',
    queues: ['Default', 'Invoice Generation', 'Newsletter Dispatch'],
    createdAt: new Date(Date.now() - 22 * 60000), // Uptime: 22m
    lastHeartbeat: new Date(),
    cpu: 42,
    memory: 58,
    completedJobs: 6,
    runningJobs: 1,
    currentJobName: 'Customer Usage Report',
    currentQueueName: 'Default'
  },
  {
    id: 'w_host_b',
    name: 'worker-host-b',
    host: '10.0.1.18',
    status: 'Offline',
    queues: ['Analytics', 'Maintenance'],
    createdAt: new Date(Date.now() - 120 * 60000),
    lastHeartbeat: new Date(Date.now() - 15 * 60000),
    cpu: 0,
    memory: 0,
    completedJobs: 4,
    runningJobs: 0,
    currentJobName: null,
    currentQueueName: null,
    lastCompletedJobName: 'Export Analytics CSV'
  },
  {
    id: 'w_host_c',
    name: 'worker-host-c',
    host: '10.0.1.20',
    status: 'Offline',
    queues: ['Default'],
    createdAt: new Date(Date.now() - 180 * 60000),
    lastHeartbeat: new Date(Date.now() - 18 * 60000),
    cpu: 0,
    memory: 0,
    completedJobs: 2,
    runningJobs: 0,
    currentJobName: null,
    currentQueueName: null,
    lastCompletedJobName: 'Newsletter Dispatch'
  }
];

const initialJobs = [
  {
    id: 'job_001',
    name: 'Customer Usage Report',
    status: 'RUNNING',
    queueId: 'q_default',
    priority: 1,
    attempts: 2,
    runAt: new Date(Date.now() - 15000).toISOString(),
    createdAt: new Date(Date.now() - 30000).toISOString(),
    payload: { customerId: 'cust_9013', format: 'json' },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_001_1',
        workerName: 'worker-host-a',
        status: 'FAILED',
        error: 'Network handshake timed out.',
        startedAt: new Date(Date.now() - 10 * 60000).toISOString(),
        finishedAt: new Date(Date.now() - 10 * 60000 + 4000).toISOString(),
      },
      {
        id: 'exec_001_2',
        workerName: 'worker-host-a',
        status: 'RUNNING',
        startedAt: new Date(Date.now() - 15000).toISOString(),
      }
    ],
    logs: [
      { timestamp: new Date(Date.now() - 12000).toISOString(), level: 'INFO', message: 'Job pulled from queue Default by worker-host-a' },
      { timestamp: new Date(Date.now() - 10000).toISOString(), level: 'INFO', message: 'Resolving database connections...' },
      { timestamp: new Date(Date.now() - 5000).toISOString(), level: 'INFO', message: 'Aggregating reporting metrics for tenant Isolation...' }
    ]
  },
  {
    id: 'job_002',
    name: 'Send Invoice Emails',
    status: 'DEAD_LETTER',
    queueId: 'q_invoice',
    priority: 2,
    attempts: 5,
    runAt: new Date(Date.now() - 7200000).toISOString(),
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    payload: { host: 'smtp.cloudops-mail.com', port: 587, ssl: true },
    workerId: 'w_host_b',
    executions: Array.from({ length: 5 }, (_, i) => ({
      id: `exec_002_${i}`,
      workerName: 'worker-host-b',
      status: 'FAILED',
      error: 'SMTP connection timeout after maximum retries.',
      startedAt: new Date(Date.now() - (5 - i) * 24 * 3600 * 1000).toISOString(),
      finishedAt: new Date(Date.now() - (5 - i) * 24 * 3600 * 1000 + 3000).toISOString(),
    })).reverse(),
    logs: [
      { timestamp: new Date().toISOString(), level: 'ERROR', message: 'Attempt 5/5 failed: SMTP connection timeout. Moving to DLQ.' }
    ]
  },
  {
    id: 'job_003',
    name: 'Backup Database',
    status: 'SCHEDULED',
    queueId: 'q_analytics',
    priority: 5,
    attempts: 0,
    runAt: new Date(Date.now() + 3600000).toISOString(),
    createdAt: new Date(Date.now() - 2000000).toISOString(),
    payload: { compression: 'gzip', target: 's3://cloudops-db-backups' },
    executions: [],
    logs: [
      { timestamp: new Date(Date.now() - 2000000).toISOString(), level: 'INFO', message: 'Scheduled backup job registered.' }
    ]
  },
  {
    id: 'job_004',
    name: 'CRM Synchronization',
    status: 'QUEUED',
    queueId: 'q_default',
    priority: 1,
    attempts: 1,
    runAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    payload: { batchSize: 500, syncEngine: 'HubspotV2' },
    executions: [
      {
        id: 'exec_004_1',
        workerName: 'worker-host-a',
        status: 'FAILED',
        error: 'Hubspot API quota exceeded (HTTP 429). Retrying in next cycle.',
        startedAt: new Date(Date.now() - 100000).toISOString(),
        finishedAt: new Date(Date.now() - 98000).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'WARNING', message: 'Job requeued due to temporary rate limiting.' }
    ]
  },
  {
    id: 'job_005',
    name: 'Monthly Billing',
    status: 'QUEUED',
    queueId: 'q_invoice',
    priority: 1,
    attempts: 1,
    runAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    payload: { billingCycle: 'July', dryRun: false },
    executions: [
      {
        id: 'exec_005_1',
        workerName: 'worker-host-a',
        status: 'FAILED',
        error: 'Stripe balance validation check failed.',
        startedAt: new Date(Date.now() - 150000).toISOString(),
        finishedAt: new Date(Date.now() - 148000).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'ERROR', message: 'Insufficient funds check halted execution.' }
    ]
  },
  {
    id: 'job_006',
    name: 'Update Search Index',
    status: 'QUEUED',
    queueId: 'q_default',
    priority: 1,
    attempts: 1,
    runAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    payload: { index: 'products', partition: 'US-East' },
    executions: [
      {
        id: 'exec_006_1',
        workerName: 'worker-host-a',
        status: 'FAILED',
        error: 'Elasticsearch connection timeout error.',
        startedAt: new Date(Date.now() - 50000).toISOString(),
        finishedAt: new Date(Date.now() - 47000).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'ERROR', message: 'Elasticsearch cluster connection timed out.' }
    ]
  },
  {
    id: 'job_007',
    name: 'Generate Weekly Metrics',
    status: 'COMPLETED',
    queueId: 'q_analytics',
    priority: 4,
    attempts: 2,
    runAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    payload: { report: 'weekly_performance', format: 'csv' },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_007_1',
        workerName: 'worker-host-a',
        status: 'FAILED',
        error: 'Disk full error.',
        startedAt: new Date(Date.now() - 600000).toISOString(),
        finishedAt: new Date(Date.now() - 598000).toISOString()
      },
      {
        id: 'exec_007_2',
        workerName: 'worker-host-a',
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 120000).toISOString(),
        finishedAt: new Date(Date.now() - 120000 + 204).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'INFO', message: 'Job completed successfully in 204ms.' }
    ]
  },
  {
    id: 'job_008',
    name: 'Refresh Cache',
    status: 'COMPLETED',
    queueId: 'q_default',
    priority: 1,
    attempts: 0,
    runAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
    payload: { keys: ['home_page', 'pricing_plans'] },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_008_1',
        workerName: 'worker-host-a',
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
        finishedAt: new Date(Date.now() - 1 * 24 * 3600 * 1000 + 300).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'INFO', message: 'Redis cache keys flushed and reseeded in 300ms.' }
    ]
  },
  {
    id: 'job_009',
    name: 'Newsletter Campaign',
    status: 'COMPLETED',
    queueId: 'q_newsletter',
    priority: 3,
    attempts: 0,
    runAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    payload: { listId: 'newsletter_subscribers', template: 'july_updates' },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_009_1',
        workerName: 'worker-host-a',
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
        finishedAt: new Date(Date.now() - 2 * 24 * 3600 * 1000 + 180).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'INFO', message: 'Dispatched newsletter campaign payload to SendGrid in 180ms.' }
    ]
  },
  {
    id: 'job_010',
    name: 'Export Analytics CSV',
    status: 'COMPLETED',
    queueId: 'q_analytics',
    priority: 4,
    attempts: 0,
    runAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
    payload: { type: 'usage_billing', limit: 10000 },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_010_1',
        workerName: 'worker-host-a',
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
        finishedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000 + 200).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'INFO', message: 'CSV successfully rendered and uploaded to analytics bucket.' }
    ]
  },
  {
    id: 'job_011',
    name: 'Cleanup Logs',
    status: 'COMPLETED',
    queueId: 'q_maintenance',
    priority: 5,
    attempts: 0,
    runAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
    payload: { retentionDays: 30 },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_011_1',
        workerName: 'worker-host-a',
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(),
        finishedAt: new Date(Date.now() - 4 * 24 * 3600 * 1000 + 250).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'INFO', message: 'Purged 1,424 expired log partitions.' }
    ]
  },
  {
    id: 'job_012',
    name: 'Database Optimization',
    status: 'COMPLETED',
    queueId: 'q_maintenance',
    priority: 5,
    attempts: 0,
    runAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    payload: { vacuum: true, analyze: true },
    workerId: 'w_host_a',
    executions: [
      {
        id: 'exec_012_1',
        workerName: 'worker-host-a',
        status: 'COMPLETED',
        startedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
        finishedAt: new Date(Date.now() - 5 * 24 * 3600 * 1000 + 150).toISOString()
      }
    ],
    logs: [
      { timestamp: new Date().toISOString(), level: 'INFO', message: 'Vacuumed and re-indexed main tables. Reclaimed 4.2GB.' }
    ]
  }
];

class MockDataStore {
  constructor() {
    this.user = { ...initialUser };
    this.projects = [...initialProjects];
    this.currentProject = this.projects[0];
    this.queues = [...initialQueues];
    this.workers = [...initialWorkers];
    this.jobs = [...initialJobs];
    this.toastNotifications = [];
    this.activeWorkersCount = 1;
    this.retryAttempts = 12;
    this.averageRuntime = 214;
  }

  createProject(name, description) {
    const newProj = {
      id: `project_${Math.floor(1000 + Math.random() * 9000)}`,
      name,
      description,
      status: 'ACTIVE',
      createdAt: new Date().toISOString()
    };
    this.projects.push(newProj);
    return newProj;
  }

  updateProject(id, name, description) {
    const proj = this.projects.find(p => p.id === id);
    if (!proj) return null;
    proj.name = name;
    proj.description = description;
    return proj;
  }

  deleteProject(id) {
    const idx = this.projects.findIndex(p => p.id === id);
    if (idx === -1) return false;
    this.projects.splice(idx, 1);
    return true;
  }

  getSummaryMetrics() {
    const counts = {
      QUEUED: 0,
      SCHEDULED: 0,
      CLAIMED: 0,
      RUNNING: 0,
      COMPLETED: 0,
      FAILED: 0,
      RETRYING: 0,
      DEAD_LETTER: 0
    };

    this.jobs.forEach(j => {
      if (counts[j.status] !== undefined) {
        counts[j.status]++;
      }
    });

    const totalJobs = this.jobs.length;
    const runningJobs = counts.RUNNING + counts.CLAIMED;
    const completedJobs = counts.COMPLETED;
    const failedJobs = counts.FAILED + counts.DEAD_LETTER;

    return {
      totalJobs,
      runningJobs,
      completedJobs,
      failedJobs,
      retryCount: this.retryAttempts,
      activeWorkers: this.activeWorkersCount,
      avgExecutionTimeMs: this.averageRuntime,
      statusDistribution: counts
    };
  }

  getJobsList(projectId, status, search, queueId, page = 1, limit = 10, priority, workerId, dateStart, dateEnd, attempts) {
    let filtered = [...this.jobs];

    if (status) {
      filtered = filtered.filter(j => j.status === status);
    }
    if (queueId) {
      filtered = filtered.filter(j => j.queueId === queueId);
    }
    if (priority) {
      filtered = filtered.filter(j => j.priority === parseInt(priority, 10));
    }
    if (workerId) {
      filtered = filtered.filter(j => j.executions && j.executions.some(e => e.workerName === workerId || j.workerId === workerId));
    }
    if (attempts !== undefined && attempts !== null && attempts !== '') {
      filtered = filtered.filter(j => j.attempts === parseInt(attempts, 10));
    }
    if (dateStart) {
      filtered = filtered.filter(j => new Date(j.createdAt) >= new Date(dateStart));
    }
    if (dateEnd) {
      const end = new Date(dateEnd);
      end.setHours(23, 59, 59, 999);
      filtered = filtered.filter(j => new Date(j.createdAt) <= end);
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(j => {
        const queueObj = this.queues.find(qu => qu.id === j.queueId);
        const queueName = queueObj ? queueObj.name.toLowerCase() : '';
        const workerName = j.executions && j.executions.length > 0 ? j.executions[0].workerName.toLowerCase() : '';
        return j.name.toLowerCase().includes(q) || 
               j.id.toLowerCase().includes(q) || 
               queueName.includes(q) || 
               workerName.includes(q) || 
               j.status.toLowerCase().includes(q);
      });
    }

    // Sort: Running first, then Queued/Scheduled, then Completed/Failed by runAt DESC
    filtered.sort((a, b) => {
      const statusWeight = { RUNNING: 0, CLAIMED: 0, QUEUED: 1, SCHEDULED: 2, COMPLETED: 3, RETRYING: 3, FAILED: 4, DEAD_LETTER: 4 };
      const weightA = statusWeight[a.status] ?? 5;
      const weightB = statusWeight[b.status] ?? 5;
      if (weightA !== weightB) return weightA - weightB;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    const start = (page - 1) * limit;
    const end = start + limit;
    const paginated = filtered.slice(start, end);

    return {
      jobs: paginated.map(j => ({
        ...j,
        queue: this.queues.find(q => q.id === j.queueId)
      })),
      meta: {
        total: filtered.length,
        page,
        limit,
        totalPages: Math.ceil(filtered.length / limit)
      }
    };
  }

  getJob(id) {
    const job = this.jobs.find(j => j.id === id);
    if (!job) return null;
    return {
      ...job,
      queue: this.queues.find(q => q.id === job.queueId)
    };
  }

  retryJob(id) {
    const job = this.jobs.find(j => j.id === id);
    if (!job) return false;
    job.status = 'QUEUED';
    job.attempts++;
    
    // Add execution attempt
    const newExec = {
      id: `exec_${job.id}_retry_${job.attempts}`,
      workerName: 'worker-host-a',
      status: 'QUEUED',
      startedAt: new Date().toISOString(),
    };
    job.executions.unshift(newExec);
    job.logs.push({
      timestamp: new Date().toISOString(),
      level: 'INFO',
      message: `Manual retry initiated. Status updated to QUEUED.`
    });

    this.retryAttempts++;
    return true;
  }

  deleteJob(id) {
    const index = this.jobs.findIndex(j => j.id === id);
    if (index === -1) return false;
    this.jobs.splice(index, 1);
    return true;
  }

  createJob(name, queueId, payload, priority, runAt) {
    const newJob = {
      id: `job_${Math.floor(1000 + Math.random() * 9000)}`,
      name,
      status: runAt ? 'SCHEDULED' : 'QUEUED',
      queueId: queueId || 'q_default',
      priority: priority ? parseInt(priority, 10) : 1,
      attempts: 0,
      runAt: runAt || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      payload: payload || {},
      executions: [],
      logs: [
        { timestamp: new Date().toISOString(), level: 'INFO', message: `Job created via API dashboard. Queue context attached.` }
      ]
    };

    this.jobs.unshift(newJob);
    return newJob;
  }

  getQueuesList() {
    return this.queues.map(q => {
      // Pending count (QUEUED status)
      const pendingCount = this.jobs.filter(j => j.queueId === q.id && j.status === 'QUEUED').length;
      // Active count (RUNNING/CLAIMED status)
      const activeCount = this.jobs.filter(j => j.queueId === q.id && (j.status === 'RUNNING' || j.status === 'CLAIMED')).length;
      // Successes
      const completedCount = this.jobs.filter(j => j.queueId === q.id && j.status === 'COMPLETED').length;
      // Failed
      const failedCount = this.jobs.filter(j => j.queueId === q.id && (j.status === 'FAILED' || j.status === 'DEAD_LETTER')).length;
      
      return {
        ...q,
        pendingJobs: pendingCount,
        activeJobs: activeCount,
        utilizationPercent: q.maxConcurrency > 0 ? Math.round((activeCount / q.maxConcurrency) * 100) : 0,
        stats: {
          completed: completedCount,
          failed: failedCount,
          avgRuntimeMs: 214,
          successRate: completedCount + failedCount > 0 ? Math.round((completedCount / (completedCount + failedCount)) * 100) : 100,
          retryCount: this.jobs.filter(j => j.queueId === q.id).reduce((sum, j) => sum + j.attempts, 0),
          lastProcessed: new Date(Date.now() - 30 * 60000).toISOString()
        }
      };
    });
  }

  getQueueStats(id) {
    const q = this.queues.find(queue => queue.id === id);
    if (!q) return null;

    const queueJobs = this.jobs.filter(j => j.queueId === id);
    const counts = {
      QUEUED: queueJobs.filter(j => j.status === 'QUEUED').length,
      SCHEDULED: queueJobs.filter(j => j.status === 'SCHEDULED').length,
      CLAIMED: queueJobs.filter(j => j.status === 'CLAIMED').length,
      RUNNING: queueJobs.filter(j => j.status === 'RUNNING').length,
      COMPLETED: queueJobs.filter(j => j.status === 'COMPLETED').length,
      FAILED: queueJobs.filter(j => j.status === 'FAILED').length,
      RETRYING: queueJobs.filter(j => j.status === 'RETRYING').length,
      DEAD_LETTER: queueJobs.filter(j => j.status === 'DEAD_LETTER').length,
    };

    const totalJobs = queueJobs.length;
    const totalAttempts = queueJobs.reduce((sum, j) => sum + j.attempts, 0);

    return {
      queueId: id,
      name: q.name,
      stats: {
        jobCounts: counts,
        avgDurationMs: 214,
        totalJobs,
        lastActivity: new Date(Date.now() - 10000).toISOString(),
        totalAttempts
      }
    };
  }

  toggleQueuePause(id, pause) {
    const q = this.queues.find(queue => queue.id === id);
    if (!q) return false;
    q.status = pause ? 'PAUSED' : 'ACTIVE';
    return q;
  }

  getWorkersList() {
    return this.workers.map(w => {
      // Find currently executing job on this worker
      const runningJob = this.jobs.find(j => j.workerId === w.id && j.status === 'RUNNING');
      return {
        ...w,
        currentJobName: runningJob ? runningJob.name : null,
        currentQueueName: runningJob ? this.queues.find(q => q.id === runningJob.queueId)?.name : null
      };
    });
  }

  getWorkerStats(id) {
    const w = this.workers.find(worker => worker.id === id);
    if (!w) return null;

    const executions = this.jobs
      .filter(j => j.workerId === id)
      .flatMap(j => j.executions.map(exec => ({
        ...exec,
        job: { name: j.name }
      })));

    return {
      worker: w,
      stats: {
        jobsCompleted: w.completedJobs,
        jobsFailed: executions.filter(e => e.status === 'FAILED').length,
        avgRuntimeMs: 214,
        currentJob: w.status === 'Online' ? {
          name: 'Customer Usage Report',
          queue: { name: 'Default' },
          startedAt: new Date(Date.now() - 15000).toISOString()
        } : null
      },
      heartbeats: Array.from({ length: 10 }, (_, i) => ({
        id: `hb_${id}_${i}`,
        timestamp: new Date(Date.now() - i * 60000).toISOString(),
        payload: JSON.stringify({ cpu: w.status === 'Online' ? 38 + Math.floor(Math.random() * 8) : 0, memory: w.status === 'Online' ? 58 : 0 })
      }))
    };
  }
}

export const mockStore = new MockDataStore();
