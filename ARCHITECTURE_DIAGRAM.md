# Architecture Diagram

Below is the architecture flow diagram representing core component boundaries, API request mappings, background loops, and worker communications.

```mermaid
graph TD
    subgraph Client Panel
        UI[React Dashboard UI]
    end

    subgraph API Gateway
        Express[Express REST Server]
        AuthMD[JWT Auth Middleware]
    end

    subgraph Backend Coordination Engine
        Scheduler[Scheduler background loop]
        CronSvc[Cron Trigger Evaluator]
        WorkerRec[Worker Timeout Recovery]
    end

    subgraph Distributed Processing
        WorkerA[Worker Daemon A]
        WorkerB[Worker Daemon B]
    end

    subgraph Database Layer
        Prisma[Prisma Client ORM]
        DB[(SQLite File Database)]
    end

    %% Web UI flows
    UI -->|GET /api/metrics| AuthMD
    UI -->|POST /api/jobs| AuthMD
    UI -->|PATCH /api/queues/:id/pause| AuthMD

    %% Auth validation routing
    AuthMD --> Express
    Express -->|Read/Write| Prisma

    %% Scheduler actions
    Scheduler -->|1. Promotes delayed runAt| Prisma
    Scheduler -->|2. Triggers scheduled crons| CronSvc
    Scheduler -->|3. Recovers stale workers| WorkerRec
    CronSvc -->|Evaluates next date| Prisma
    WorkerRec -->|Reschedules active jobs| Prisma

    %% Workers operations
    WorkerA -->|POST /api/workers/register| Express
    WorkerA -->|POST /api/workers/heartbeat| Express
    WorkerA -->|POST /api/workers/poll| Express
    WorkerA -->|POST /api/workers/executions/:id/status| Express

    WorkerB -->|POST /api/workers/register| Express
    WorkerB -->|POST /api/workers/heartbeat| Express
    WorkerB -->|POST /api/workers/poll| Express
    WorkerB -->|POST /api/workers/executions/:id/status| Express

    Prisma --> DB
```
