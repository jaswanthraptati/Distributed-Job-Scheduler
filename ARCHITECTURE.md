# System Architecture

The Distributed Job Scheduler is built on a clean decoupling of the scheduling coordination engine, distributed worker nodes, and an administrative control panel.

---

## 1. Scheduler Service (The Control Loop)

The Scheduler resides in the backend server and runs as an asynchronous ticking loop (every 2 seconds). It is fully stateless regarding process memory, drawing its state directly from the database, allowing multiple instances to run safely. 

Its key responsibilities are:
1.  **Delayed Jobs Promotion**: Scans for jobs with status `SCHEDULED` whose scheduled execution date (`runAt <= now`) has passed, promoting them to `QUEUED` state.
2.  **Cron Recurring Evaluator**: Evaluates active `ScheduledJob` crons. If it is time to trigger a tick, it inserts a new `Job` record in the queue, calculates the next execution timestamp using `cron-parser`, and schedules the cron pointer to the next date.
3.  **Worker Timeout & Self-Healing**: Checks the `Worker` registry. If any worker is marked `ONLINE` or `BUSY` but has not sent a heartbeat for more than 30 seconds, it transitions the worker to `OFFLINE`. Any active job execution associated with this worker is aborted (marked `FAILED` with status logs detailing the worker timeout), and the parent job is rescheduled for retry or moved to the Dead Letter Queue.
4.  **Job Duration Timeout Monitor**: Scans for execution runs (`RUNNING`) exceeding the job's `maxDuration` threshold, marking them as `FAILED` and scheduling retries.

---

## 2. Distributed Worker Daemon (The Executing Engine)

Worker instances are separate, lightweight processes running independently of the Express API.

Their core features are:
-   **Register**: On startup, workers submit their hostname, custom process names, and subscribed queue tags.
-   **Heartbeat Loop (10s)**: Sends regular process indicators. If the worker is running at max capacity, it marks its status as `BUSY`, otherwise `ONLINE`. The payload includes CPU and memory metrics.
-   **Poll Loop (2s)**: If active jobs count is less than concurrency limits, workers request `/api/workers/poll`, offering their remaining capacity and queue list.
-   **Execution Handler**: When a job is received, workers execute simulated workloads asynchronously, updating step logs, and reporting statuses (`COMPLETED`/`FAILED`) on completion.
-   **Graceful Termination**: Handles `SIGINT` / `SIGTERM`. It stops polling, marks itself `OFFLINE` in the database, waits for active tasks to complete, and exits.

---

## 3. Database Layer

SQLite is used for data persistence, coordinated through Prisma ORM. Strict normalization separates multi-tenant scopes:
*   **Organizations & Users**: Authentication boundaries.
*   **Projects**: Sandboxed namespaces isolate queues and workloads.
*   **Queues**: Concurrency parameters, priority levels, and retry rules.
*   **Jobs & Executions**: Full audit history trail of every attempt made.

---

## 4. Retry Engine

Every queue has a linked `RetryPolicy` supporting:
-   **FIXED**: `delay = backoffFactor`
-   **LINEAR**: `delay = attempt * backoffFactor`
-   **EXPONENTIAL**: `delay = Math.pow(backoffFactor, attempt)`

When a job execution reports a failure, the controller queries the queue's retry policy, calculates the backoff delay, increments attempts, and updates the job's state to `RETRYING` with `runAt = now + delay`. If `attempts >= maxRetries`, it moves the job permanently to `DEAD_LETTER` (DLQ).

---

## 5. Authentication

-   **Bcrypt**: Used for hashing user passwords securely.
-   **JSON Web Tokens (JWT)**: Signed with a server secret on login.
-   **Auth Middleware**: Decodes token payloads and appends `req.user.id`, `req.user.organizationId`, and scoped parameters to incoming requests.

---

## 6. Dashboard (React UI)

*   **Sleek State Routing**: Uses client routing via React Router DOM.
*   **Scoped Tenancy**: Scopes all views using the user's active organization ID, and provides a dropdown to select workspace projects.
*   **Data Aggregation**: Polls every 5s to fetch aggregated KPI statistics, charts, active queues concurrency ratios, and active worker CPU/memory loads.
