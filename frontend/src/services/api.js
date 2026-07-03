import axios from 'axios';
import { mockStore } from './mockStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Custom Client-Side Adapter to Mock REST APIs and use the Centralized Mock Store
api.defaults.adapter = async function (config) {
  const url = config.url || '';
  const method = (config.method || 'get').toLowerCase();

  const getParams = () => {
    if (config.params) return config.params;
    try {
      const urlObj = new URL(url, 'http://localhost');
      return Object.fromEntries(urlObj.searchParams.entries());
    } catch (e) {
      return {};
    }
  };

  const getBody = () => {
    if (!config.data) return {};
    try {
      return typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
    } catch (e) {
      return {};
    }
  };

  // Simulate network latency (50-100ms)
  await new Promise((resolve) => setTimeout(resolve, 50 + Math.random() * 50));

  try {
    // 1. Auth routes
    if (url.includes('/auth/login') || url.includes('/login')) {
      const { email } = getBody();
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            token: 'mock_jwt_token',
            user: {
              email: email || 'jaswanth.raptati@gmail.com',
              firstName: 'Jaswanth',
              lastName: 'Raptati',
            },
          },
        },
      };
    }

    if (url.includes('/health')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { status: 'ok', timestamp: new Date().toISOString() }
      };
    }

    if (url.includes('/auth/me')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            user: mockStore.user,
          },
        },
      };
    }

    // 2. Projects
    if (method === 'post' && url.includes('/projects')) {
      const { name, description } = getBody();
      const project = mockStore.createProject(name, description);
      return {
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
        data: {
          status: 'success',
          data: { project }
        }
      };
    }

    if (method === 'put' && url.match(/\/projects\/[a-zA-Z0-9_]+$/)) {
      const match = url.match(/\/projects\/([a-zA-Z0-9_]+)$/);
      const { name, description } = getBody();
      const project = mockStore.updateProject(match[1], name, description);
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: { project }
        }
      };
    }

    if (method === 'delete' && url.match(/\/projects\/[a-zA-Z0-9_]+$/)) {
      const match = url.match(/\/projects\/([a-zA-Z0-9_]+)$/);
      const success = mockStore.deleteProject(match[1]);
      return {
        status: success ? 200 : 404,
        statusText: success ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: success ? 'success' : 'error',
          message: success ? 'Project deleted successfully' : 'Project not found'
        }
      };
    }

    if (url.includes('/projects')) {
      const summary = mockStore.getSummaryMetrics();
      const queues = mockStore.getQueuesList();
      const projectsWithStats = mockStore.projects.map(p => ({
        ...p,
        totalQueues: queues.length,
        totalJobs: summary.totalJobs,
        activeWorkers: summary.activeWorkers
      }));
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            projects: projectsWithStats,
          },
        },
      };
    }

    // 3. Metrics (Dashboard Overview Stats)
    if (url.includes('/metrics')) {
      const summary = mockStore.getSummaryMetrics();
      const queues = mockStore.getQueuesList();
      const recentJobs = mockStore.getJobsList(null, null, '', null, 1, 6).jobs;

      // Queue Health representation
      const queueHealth = queues.map((q) => ({
        id: q.id,
        name: q.name,
        activeJobs: q.activeJobs,
        maxConcurrency: q.maxConcurrency,
        utilizationPercent: q.utilizationPercent,
        status: q.status,
      }));

      // Execution History data (mostly success, 1 failure, fluctuations)
      const chartData = [
        { date: 'Mon', success: 12, failed: 1 },
        { date: 'Tue', success: 18, failed: 0 },
        { date: 'Wed', success: 15, failed: 2 },
        { date: 'Thu', success: 22, failed: 1 },
        { date: 'Fri', success: 19, failed: 0 },
        { date: 'Sat', success: 8, failed: 0 },
        { date: 'Sun', success: 6, failed: 1 }, // today
      ];

      // Recent Executions
      const recentExecutions = recentJobs.map((j, idx) => {
        const lastExec = j.executions && j.executions[0];
        return {
          id: lastExec ? lastExec.id : `exec_mock_${idx}`,
          status: j.status,
          startedAt: lastExec ? lastExec.startedAt : new Date(Date.now() - idx * 3600000).toISOString(),
          finishedAt: lastExec ? lastExec.finishedAt : (j.status === 'COMPLETED' ? new Date(Date.now() - idx * 3600000 + 214).toISOString() : null),
          job: { name: j.name },
          worker: { name: lastExec ? lastExec.workerName : 'worker-host-a' },
        };
      });

      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            summary,
            queueHealth,
            chartData,
            recentExecutions,
          },
        },
      };
    }

    // 4. Retry Policies
    if (url.includes('/retry-policies')) {
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            retryPolicies: [
              { id: 'rp_1', name: 'Fixed Backoff 5x' },
              { id: 'rp_2', name: 'Exponential Backoff 3x' },
            ],
          },
        },
      };
    }

    // 5. Job Details
    if (url.match(/\/jobs\/job_[0-9]+$/)) {
      const match = url.match(/\/jobs\/(job_[0-9]+)$/);
      const job = mockStore.getJob(match[1]);
      return {
        status: job ? 200 : 404,
        statusText: job ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: job ? 'success' : 'error',
          data: job ? { job } : { message: 'Job not found' },
        },
      };
    }

    // 6. Job executions history
    if (url.match(/\/jobs\/job_[0-9]+\/executions$/)) {
      const match = url.match(/\/jobs\/(job_[0-9]+)\/executions$/);
      const job = mockStore.getJob(match[1]);
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            executions: job ? job.executions : [],
          },
        },
      };
    }

    // 7. Job Logs
    if (url.match(/\/jobs\/job_[0-9]+\/logs$/)) {
      const match = url.match(/\/jobs\/(job_[0-9]+)\/logs$/);
      const job = mockStore.getJob(match[1]);
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: {
            logs: job ? job.logs : [],
          },
        },
      };
    }

    // 8. Retry specific job
    if (method === 'post' && url.match(/\/jobs\/job_[0-9]+\/retry$/)) {
      const match = url.match(/\/jobs\/(job_[0-9]+)\/retry$/);
      const success = mockStore.retryJob(match[1]);
      return {
        status: success ? 200 : 404,
        statusText: success ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: success ? 'success' : 'error',
          message: success ? 'Job re-queued successfully' : 'Failed to retry job',
        },
      };
    }

    // 9. Delete job
    if (method === 'delete' && url.match(/\/jobs\/job_[0-9]+$/)) {
      const match = url.match(/\/jobs\/(job_[0-9]+)$/);
      const success = mockStore.deleteJob(match[1]);
      return {
        status: success ? 200 : 404,
        statusText: success ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: success ? 'success' : 'error',
          message: success ? 'Job deleted successfully' : 'Failed to delete job',
        },
      };
    }

    // 10. Create job
    if (method === 'post' && url.includes('/jobs')) {
      const { name, queueId, payload, priority, runAt } = getBody();
      const newJob = mockStore.createJob(name, queueId, payload, priority, runAt);
      return {
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
        data: {
          status: 'success',
          data: { job: newJob },
        },
      };
    }

    // 11. Jobs list query
    if (url.includes('/jobs')) {
      const params = getParams();
      const res = mockStore.getJobsList(
        params.projectId,
        params.status,
        params.search,
        params.queueId,
        parseInt(params.page || 1, 10),
        parseInt(params.limit || 10, 10),
        params.priority,
        params.workerId,
        params.dateStart,
        params.dateEnd,
        params.attempts
      );
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: { jobs: res.jobs },
          meta: res.meta,
        },
      };
    }

    // 12. Queue stats
    if (url.match(/\/queues\/q_[a-zA-Z0-9_]+\/stats$/)) {
      const match = url.match(/\/queues\/(q_[a-zA-Z0-9_]+)\/stats$/);
      const stats = mockStore.getQueueStats(match[1]);
      return {
        status: stats ? 200 : 404,
        statusText: stats ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: stats ? 'success' : 'error',
          data: stats,
        },
      };
    }

    // 13. Pause queue
    if (method === 'patch' && url.match(/\/queues\/q_[a-zA-Z0-9_]+\/pause$/)) {
      const match = url.match(/\/queues\/(q_[a-zA-Z0-9_]+)\/pause$/);
      const queue = mockStore.toggleQueuePause(match[1], true);
      return {
        status: queue ? 200 : 404,
        statusText: queue ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: queue ? 'success' : 'error',
          data: { queue },
        },
      };
    }

    // 14. Resume queue
    if (method === 'patch' && url.match(/\/queues\/q_[a-zA-Z0-9_]+\/resume$/)) {
      const match = url.match(/\/queues\/(q_[a-zA-Z0-9_]+)\/resume$/);
      const queue = mockStore.toggleQueuePause(match[1], false);
      return {
        status: queue ? 200 : 404,
        statusText: queue ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: queue ? 'success' : 'error',
          data: { queue },
        },
      };
    }

    // 15. Queues list
    if (url.includes('/queues')) {
      const queues = mockStore.getQueuesList();
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: { queues },
        },
      };
    }

    // 16. Worker Stats
    if (url.match(/\/workers\/w_host_[a-z]+\/stats$/) || url.match(/\/workers\/w_host_[a-z]+$/)) {
      const match = url.match(/\/workers\/(w_host_[a-z]+)/);
      const stats = mockStore.getWorkerStats(match[1]);
      return {
        status: stats ? 200 : 404,
        statusText: stats ? 'OK' : 'Not Found',
        headers: {},
        config,
        data: {
          status: stats ? 'success' : 'error',
          data: stats,
        },
      };
    }

    // 17. Workers list
    if (url.includes('/workers')) {
      const workers = mockStore.getWorkersList();
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: {
          status: 'success',
          data: { workers },
        },
      };
    }

    // Fallback response for unhandled endpoints
    return {
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: { status: 'success', message: 'Mock matched fallback.' },
    };
  } catch (err) {
    return {
      status: 500,
      statusText: 'Internal Server Error',
      headers: {},
      config,
      data: { status: 'error', message: err.message },
    };
  }
};

export default api;
