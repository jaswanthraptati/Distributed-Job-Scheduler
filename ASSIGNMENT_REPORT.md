# Assignment Compliance Report

This document maps each assignment requirement to its technical implementation details and reviews system boundaries and limitations.

---

## 1. Requirement-to-Feature Mapping Matrix

| Requirement | Implemented Feature File / Module | Compliance Status | Detail / Description |
| :--- | :--- | :--- | :--- |
| **Authentication** | [auth.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/auth.controller.js) | **Fully Compliant** | Bcrypt hashing, JWT token issue, and protected routes using `authenticateToken` middleware. |
| **Organizations** | [org.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/org.controller.js) | **Fully Compliant** | Multi-tenant organization boundaries. |
| **Projects** | [project.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/project.controller.js) | **Fully Compliant** | Workspace sandboxes grouping queues and schedules. |
| **Queues** | [queue.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/queue.controller.js) | **Fully Compliant** | Priority routing, rate limits, active/paused status, and statistical audits. |
| **Retry Policies** | [retryPolicy.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/retryPolicy.controller.js) | **Fully Compliant** | Queue retry rules. Supports fixed, linear, and exponential strategies. |
| **Jobs** | [job.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/job.controller.js) | **Fully Compliant** | Enqueuing immediate, delayed, and batch jobs. |
| **Workers** | [worker.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/worker.controller.js) | **Fully Compliant** | Endpoint endpoints for registrations, polling claims, and metrics aggregation. |
| **Worker Heartbeats** | [worker-daemon.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/workers/worker-daemon.js) | **Fully Compliant** | Periodic 10s node metrics reports. |
| **Job Executions** | [schema.prisma](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/prisma/schema.prisma) | **Fully Compliant** | Scoped `JobExecution` logs every attempt's runtime bounds. |
| **Job Logs** | [job.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/job.controller.js) | **Fully Compliant** | Endpoints and UI view streaming execution console outputs. |
| **Dead Letter Queue** | [DlqPage.jsx](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/frontend/src/pages/DlqPage.jsx) | **Fully Compliant** | Dedicated page containing dead letters logs, bulk re-runs, and deletion buttons. |
| **Scheduled Jobs** | [scheduler.service.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/services/scheduler.service.js) | **Fully Compliant** | `ScheduledJob` table and service parsing cron expressions for recurring ticks. |
| **Metrics Engine** | [metrics.controller.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/controllers/metrics.controller.js) | **Fully Compliant** | Dashboard KPI widgets (Total, Running, Completed, Failed, Retries, Runtimes). |
| **Retry Engine** | [scheduler.helper.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/utils/scheduler.helper.js) | **Fully Compliant** | Backoff math for FIXED, LINEAR, and EXPONENTIAL algorithms. |
| **Scheduler** | [scheduler.service.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/services/scheduler.service.js) | **Fully Compliant** | Background thread loops promoting delayed jobs, triggering crons, and recovering stale nodes. |
| **Workers Recovery** | [scheduler.service.js](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/backend/services/scheduler.service.js) | **Fully Compliant** | Self-healing routine detecting stale workers (>30s) and aborting/re-queuing their active runs. |
| **React Dashboard** | [frontend/src/App.jsx](file:///c:/Users/Rnmurthy/Desktop/Distributed-Job-Scheduler/frontend/src/App.jsx) | **Fully Compliant** | Multi-page layout displaying widgets, interactive SVG bar graphs, and tabular logs. |

---

## 2. System Boundaries & Limitations

### 2.1 Database Lock Contention (SQLite)
*   **Description**: SQLite locks the database file during writes. In deployments with high concurrency (dozens of workers polling simultaneously), transactions may lock.
*   **Design Mitigation**:
    *   Workers poll incrementally (every 2s).
    *   Claiming is wrapped in serialized transactions. If a query locks, it aborts safely and retries on the next tick.
*   **Production recommendation**: For production, transition the database engine to PostgreSQL. The schema has been normalized to support PostgreSQL seamlessly.

### 2.2 HTTP Polling Latency
*   **Description**: Background nodes poll the database every 2 seconds.
*   **Design Mitigation**: This is standard for admin dashboards and background job run triggers, balancing responsiveness with database query loads.

### 2.3 Single-Node Scheduler
*   **Description**: Currently, the Scheduler control loop runs as a `setInterval` thread in the Node server process.
*   **Mitigation**: The loop is stateless. In clustered backend server scenarios, we recommend introducing a lock coordinator (like Redis lock or database-level lock) to prevent redundant runs.
