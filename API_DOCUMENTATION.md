# API Documentation

All API requests must include the header `Authorization: Bearer <token>`, except for `/auth/login` and `/auth/register`.

---

## 1. Authentication Module

### Register a User & Organization
*   **Endpoint**: `POST /api/auth/register`
*   **Payload**:
    ```json
    {
      "email": "alice@acme.com",
      "password": "password123",
      "firstName": "Alice",
      "lastName": "Smith",
      "organizationName": "Acme Corp",
      "organizationSlug": "acme"
    }
    ```
*   **Response (201)**:
    ```json
    {
      "status": "success",
      "data": {
        "token": "eyJhbGciOi...",
        "user": { "id": "uuid-...", "email": "alice@acme.com" }
      }
    }
    ```

### Login
*   **Endpoint**: `POST /api/auth/login`
*   **Payload**:
    ```json
    {
      "email": "alice@acme.com",
      "password": "password123"
    }
    ```
*   **Response (200)**: Login tokens and profile details.

### Get Me
*   **Endpoint**: `GET /api/auth/me`
*   **Response (200)**: Returns user profiles and tenant organization bounds.

---

## 2. Project Workspace CRUD

### List Projects
*   **Endpoint**: `GET /api/projects`
*   **Response (200)**: List of projects under the user's organization.

### Create Project
*   **Endpoint**: `POST /api/projects`
*   **Payload**: `{ "name": "Billing System", "description": "Payment workflows" }`
*   **Response (201)**: Newly created project.

### Update Project
*   **Endpoint**: `PUT /api/projects/:id`
*   **Payload**: `{ "name": "Core Billing", "description": "Updated" }`

### Delete Project
*   **Endpoint**: `DELETE /api/projects/:id`

---

## 3. Queue Management

### List Queues
*   **Endpoint**: `GET /api/queues?projectId=<project-id>`

### Create Queue
*   **Endpoint**: `POST /api/queues`
*   **Payload**:
    ```json
    {
      "name": "credit-card-charges",
      "description": "Charging logs",
      "projectId": "uuid-...",
      "maxConcurrency": 5,
      "rateLimit": 60,
      "priority": 10,
      "defaultRetryPolicyId": "uuid-..."
    }
    ```

### Update Queue
*   **Endpoint**: `PUT /api/queues/:id`

### Delete Queue
*   **Endpoint**: `DELETE /api/queues/:id`

### Pause Queue
*   **Endpoint**: `PATCH /api/queues/:id/pause`
*   **Response (200)**: Queue transitions to status `PAUSED`.

### Resume Queue
*   **Endpoint**: `PATCH /api/queues/:id/resume`
*   **Response (200)**: Queue transitions to status `ACTIVE`.

### Queue Statistics
*   **Endpoint**: `GET /api/queues/:id/stats`
*   **Response (200)**: Aggregates total jobs, average runtime, and job status breakdown.

---

## 4. Job Scheduling Engine

### Enqueue Job
*   **Endpoint**: `POST /api/jobs`
*   **Payload**:
    ```json
    {
      "name": "invoice_generation",
      "queueId": "uuid-...",
      "projectId": "uuid-...",
      "payload": { "invoiceId": 9897 },
      "priority": 1,
      "runAt": "2026-07-03T15:00:00Z", // optional delay
      "maxDuration": 180
    }
    ```

### Batch Enqueue
*   **Endpoint**: `POST /api/jobs/batch`
*   **Payload**:
    ```json
    {
      "jobs": [
        { "name": "batch_item_1", "queueId": "uuid-...", "payload": {} }
      ],
      "projectId": "uuid-..."
    }
    ```

### List Jobs
*   **Endpoint**: `GET /api/jobs?projectId=<project-id>&page=1&limit=10&search=sync&status=FAILED`

### Cancel / Delete Job
*   **Endpoint**: `DELETE /api/jobs/:id`

### Manual Retry
*   **Endpoint**: `POST /api/jobs/:id/retry`
*   **Response (200)**: Re-queues the job (`status = QUEUED`, `attempts = 0`).

### Get Job Logs
*   **Endpoint**: `GET /api/jobs/:id/logs`

### Get Job Executions
*   **Endpoint**: `GET /api/jobs/:id/executions`

---

## 5. Distributed Workers API

### Register Worker
*   **Endpoint**: `POST /api/workers/register`
*   **Payload**: `{ "name": "worker-a", "host": "192.168.1.10", "queues": ["newsletter-dispatch"] }`

### Send Heartbeat
*   **Endpoint**: `POST /api/workers/heartbeat`
*   **Payload**: `{ "workerId": "uuid-...", "status": "ONLINE", "payload": { "cpu": 15, "memory": 40 } }`

### Poll for Jobs
*   **Endpoint**: `POST /api/workers/poll`
*   **Payload**: `{ "workerId": "uuid-...", "concurrencyLimit": 2 }`
*   **Response (200)**: Returns job details and execution ID. Returns **204 No Content** if no jobs are available.

### Update Execution Status
*   **Endpoint**: `POST /api/workers/executions/:executionId/status`
*   **Payload**: `{ "status": "COMPLETED", "logs": [{ "level": "INFO", "message": "Done" }] }`

### Update Worker Status
*   **Endpoint**: `POST /api/workers/:id/status`
*   **Payload**: `{ "status": "OFFLINE" }`

---

## 6. Dashboard Metrics

### Get Dashboard Metrics
*   **Endpoint**: `GET /api/metrics?projectId=<project-id>`
*   **Response (200)**:
    ```json
    {
      "status": "success",
      "data": {
        "summary": { "totalJobs": 20, "runningJobs": 2, "avgExecutionTimeMs": 1820 },
        "queueHealth": [ { "name": "credit-card-charges", "utilizationPercent": 40 } ],
        "chartData": [ { "date": "Jul 3", "success": 10, "failed": 1 } ]
      }
    }
    ```
