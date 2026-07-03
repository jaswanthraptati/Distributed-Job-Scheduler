import dns from 'dns';
import os from 'os';

// Parse command line arguments
const args = process.argv.slice(2);
const nameArg = args.find(a => a.startsWith('--name='));
const queuesArg = args.find(a => a.startsWith('--queues='));
const concurrencyArg = args.find(a => a.startsWith('--concurrency='));
const apiUrlArg = args.find(a => a.startsWith('--api-url='));

const workerName = nameArg ? nameArg.split('=')[1] : `worker-${Math.random().toString(36).substring(2, 6)}`;
const queuesList = queuesArg ? queuesArg.split('=')[1].split(',') : ['credit-card-charges', 'invoice-generation', 'newsletter-dispatch'];
const concurrency = concurrencyArg ? parseInt(concurrencyArg.split('=')[1], 10) : 3;
const apiUrl = apiUrlArg ? apiUrlArg.split('=')[1] : 'http://localhost:5000/api';

let workerId = null;
let currentStatus = 'ONLINE';
let isShuttingDown = false;
const activeJobs = new Map(); // executionId -> job details

/**
 * Get host IP address.
 */
function getIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

const hostIp = getIpAddress();

/**
 * Register the worker.
 */
async function register() {
  console.log(`[${workerName}] Registering worker with name: ${workerName}, queues: [${queuesList.join(', ')}]...`);
  try {
    const res = await fetch(`${apiUrl}/workers/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: workerName,
        host: hostIp,
        queues: queuesList,
      }),
    });

    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }

    const json = await res.json();
    workerId = json.data.worker.id;
    console.log(`[${workerName}] Registered successfully! Worker ID: ${workerId}`);
  } catch (err) {
    console.error(`[${workerName}] Registration failed: ${err.message}. Retrying in 5 seconds...`);
    setTimeout(register, 5000);
  }
}

/**
 * Periodic Heartbeat.
 */
async function heartbeat() {
  if (!workerId || isShuttingDown) return;

  const stats = {
    cpu: Math.round(Math.random() * 30 + 5), // simulated
    memory: Math.round((1 - os.freemem() / os.totalmem()) * 100),
    activeJobsCount: activeJobs.size,
  };

  try {
    const res = await fetch(`${apiUrl}/workers/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workerId,
        status: currentStatus,
        payload: stats,
      }),
    });

    if (!res.ok) {
      console.warn(`[${workerName}] Heartbeat failed: HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn(`[${workerName}] Heartbeat network error: ${err.message}`);
  }
}

/**
 * Sleep utility helper.
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Process a claimed job.
 */
async function executeJob(job, execution) {
  const executionId = execution.id;
  activeJobs.set(executionId, { job, execution });
  
  if (activeJobs.size >= concurrency) {
    currentStatus = 'BUSY';
  }

  console.log(`[${workerName}] Running Job execution ${executionId} (Job: "${job.name}")`);

  const logs = [];
  logs.push({ level: 'INFO', message: `Starting task "${job.name}" simulation.`, timestamp: new Date() });

  try {
    // Determine runtime and failure states depending on job naming conventions
    let durationMs = 3000; // default 3s
    let simulateFailure = false;
    let failureReason = 'Simulated job error';

    if (job.name.includes('fail')) {
      durationMs = 1000;
      simulateFailure = true;
    } else if (job.name.includes('slow')) {
      durationMs = 8000;
    } else if (job.name.includes('timeout')) {
      // Exceeds maxDuration
      durationMs = (job.maxDuration + 5) * 1000;
    } else if (job.name.includes('charge')) {
      durationMs = 1500;
    } else if (job.name.includes('invoice')) {
      durationMs = 2500;
    }

    // Step simulation
    const steps = 3;
    for (let s = 1; s <= steps; s++) {
      await sleep(durationMs / steps);
      const progMsg = `Task execution step ${s}/${steps} completed.`;
      console.log(`[${workerName}] [${job.name}] ${progMsg}`);
      logs.push({ level: 'INFO', message: progMsg, timestamp: new Date() });
    }

    if (simulateFailure) {
      throw new Error(failureReason);
    }

    // Report COMPLETED
    const completeRes = await fetch(`${apiUrl}/workers/executions/${executionId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'COMPLETED',
        logs,
      }),
    });
    
    if (completeRes.ok) {
      console.log(`[${workerName}] Completed Job execution ${executionId} successfully.`);
    }

  } catch (err) {
    console.error(`[${workerName}] Execution ${executionId} failed: ${err.message}`);
    logs.push({ level: 'ERROR', message: `Execution failed: ${err.message}`, timestamp: new Date() });

    try {
      // Report FAILED
      await fetch(`${apiUrl}/workers/executions/${executionId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'FAILED',
          error: err.message,
          logs,
        }),
      });
    } catch (postErr) {
      console.error(`[${workerName}] Failed sending execution failure report: ${postErr.message}`);
    }

  } finally {
    activeJobs.delete(executionId);
    if (activeJobs.size < concurrency) {
      currentStatus = 'ONLINE';
    }
  }
}

/**
 * Poll for available jobs.
 */
async function poll() {
  if (!workerId || isShuttingDown) return;
  if (activeJobs.size >= concurrency) return; // Full capacity

  try {
    const res = await fetch(`${apiUrl}/workers/poll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workerId,
        concurrencyLimit: concurrency - activeJobs.size,
      }),
    });

    if (res.status === 204) {
      // No jobs available
      return;
    }

    if (res.ok) {
      const json = await res.json();
      const { job, execution } = json.data;
      executeJob(job, execution); // Execute asynchronously
    }
  } catch (err) {
    console.warn(`[${workerName}] Poll network error: ${err.message}`);
  }
}

/**
 * Graceful Shutdown.
 */
async function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[${workerName}] Shutting down worker gracefully...`);

  // Stop polling and heartbeats
  clearInterval(heartbeatIntervalId);
  clearInterval(pollIntervalId);

  if (workerId) {
    try {
      console.log(`[${workerName}] Setting worker status to OFFLINE...`);
      await fetch(`${apiUrl}/workers/${workerId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'OFFLINE' }),
      });
    } catch (e) {
      console.warn(`[${workerName}] Failed setting status to OFFLINE: ${e.message}`);
    }
  }

  // Wait for active jobs to finish
  if (activeJobs.size > 0) {
    console.log(`[${workerName}] Waiting for ${activeJobs.size} active jobs to complete...`);
    let waitAttempts = 0;
    while (activeJobs.size > 0 && waitAttempts < 10) {
      await sleep(1000);
      waitAttempts++;
    }
  }

  console.log(`[${workerName}] Shutdown complete.`);
  process.exit(0);
}

// Start Loops
register();

const heartbeatIntervalId = setInterval(heartbeat, 10000);
const pollIntervalId = setInterval(poll, 2000);

// Bind signals
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
