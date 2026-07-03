# Distributed Job Scheduler

A production-ready, distributed job scheduling engine and worker daemon system featuring high-throughput atomic polling, cron schedules, linear/exponential backoffs, multi-tenant organization project sandboxes, and a professional real-time monitoring React dashboard.

---

## Folder Structure

```text
Distributed-Job-Scheduler/
├── backend/
│   ├── config/              # Configuration (Express, Database)
│   ├── controllers/         # MVC Controllers (Auth, Org, Project, Queue, Job, Worker, Metrics)
│   ├── middleware/          # Validation, Auth, Error-handling middlewares
│   ├── prisma/              # Schema, migrations, database seeders
│   ├── routes/              # Routing configurations
│   ├── services/            # Scheduler core tick engine
│   ├── utils/               # Helpers (Cron parser, retry backoffs)
│   ├── workers/             # Worker Daemon runner
│   ├── server.js            # Backend Entrypoint
│   └── package.json
├── frontend/
│   ├── public/              # Static assets
│   ├── src/
│   │   ├── components/      # UI components (Guards, Loaders)
│   │   ├── context/         # AuthContext, ToastContext
│   │   ├── layouts/         # Navigation panels
│   │   ├── pages/           # Views (Dashboard, Projects, Queues, Jobs, Workers, DLQ, Settings)
│   │   ├── services/        # Axios API client
│   │   └── App.jsx          # Route mapping
│   ├── package.json
│   └── vite.config.js
├── ARCHITECTURE.md          # Core architecture breakdown
├── DESIGN_DECISIONS.md      # Trade-offs and technology decisions
├── API_DOCUMENTATION.md     # Full REST API endpoints details
├── ER_DIAGRAM.md            # Database schema entities
├── ARCHITECTURE_DIAGRAM.md  # Core workflows and routing map
├── TESTING.md               # Diagnostic integration test runner instructions
└── ASSIGNMENT_REPORT.md     # Full requirements compliance map
```

---

## Features

1. **Robust Database Normalization**: Full multi-tenant schema separating organizations, workspace projects, isolated priority queues, jobs execution attempts, worker registries, heartbeats logs, cron schedules, and a Dead Letter Queue (DLQ).
2. **Immediate & Scheduled Jobs**: Support for immediate execution runs, delayed scheduling (`runAt`), recurring Cron jobs (resolves next tick dates), and bulk batch enqueuing.
3. **Atomic Polling**: wrapped in Prisma database transactions (`prisma.$transaction`) to guarantee isolation and prevent multiple workers from claiming the same job under SQLite constraints.
4. **Retry Backoff Engine**: Supporting Fixed Delay, Linear Backoff, and Exponential Backoff parameters set per queue.
5. **Distributed Worker Daemon**: Standalone background runner that automatically registers, broadcasts CPU/memory heartbeats, polls active queues, processes jobs concurrently, and handles graceful signal terminations.
6. **Self-Healing Recovery**: Scheduler loop monitors worker heartbeats. If a worker goes offline for >30s, the scheduler automatically aborts its active runs and schedules the jobs for retries.
7. **Professional Dashboard**: React dashboard showing metrics (Running, Completed, Failed, Retries, Runtime widgets), interactive SVG charts, log terminal drawers, and pause/resume buttons.

---

## Installation & Setup

Ensure you have **Node.js (v18+)** installed.

### 1. Database Migrations and Seeding
In the `backend/` directory:
1. Copy `.env.example` to `.env` (already populated).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run migrations and client generation:
   ```bash
   npx prisma migrate dev --name init
   ```
4. Seed the database with sample organizations, users, projects, and queues:
   ```bash
   node prisma/seed.js
   ```

### 2. Frontend Setup
In the `frontend/` directory:
1. Install dependencies:
   ```bash
   npm install
   ```

---

## Running the Application

### 1. Run the Backend Server
From the `backend/` folder, run:
```bash
npm start
```
*Port:* `http://localhost:5000` (API endpoint `/api`)

### 2. Run the Frontend Developer Server
From the `frontend/` folder, run:
```bash
npm run dev
```
*Vite Server:* `http://localhost:5173`

### 3. Deploy Worker Daemon instances
You can spawn multiple worker nodes to claim and execute queued workloads concurrently. 
From the `backend/` folder:
```bash
# Run Worker A subscribing to credit card charges
node workers/worker-daemon.js --name=worker-a --queues=credit-card-charges --concurrency=2

# Run Worker B subscribing to invoice generation
node workers/worker-daemon.js --name=worker-b --queues=invoice-generation --concurrency=3
```

---

## API Summary Overview

All REST requests must map through header: `Authorization: Bearer <JWT_TOKEN>` (except `/auth/login` and `/auth/register`).

*   **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
*   **Projects**: CRUD `GET/POST/PUT/DELETE /api/projects`
*   **Queues**: CRUD `GET/POST/PUT/DELETE /api/queues`, `PATCH /api/queues/:id/pause`, `PATCH /api/queues/:id/resume`
*   **Jobs**: Enqueue `POST /api/jobs`, batch `POST /api/jobs/batch`, manual retry `POST /api/jobs/:id/retry`, logs `GET /api/jobs/:id/logs`
*   **Workers**: `POST /api/workers/register`, `POST /api/workers/heartbeat`, `POST /api/workers/poll`
*   **Metrics**: Dashboard KPI summary `GET /api/metrics`
