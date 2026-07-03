# Design Decisions & Trade-Offs

This document details the architectural decisions and engineering trade-offs made during the implementation of the Distributed Job Scheduler.

---

## 1. SQLite as the Database Engine

### Trade-Offs & Decisions
*   **The Constraint**: SQLite is a file-based database. It does not support native `enum` declarations (modeled as `String` checks), and has limited support for concurrently writing transactions (database locks).
*   **Why we chose it**: It requires zero setup or external installation from the user, making it ideal for self-contained submissions and local testing.
*   **How we mitigated concurrency limitations**:
    -   Wrapped the select-and-claim logic in serialized write transactions (`prisma.$transaction`).
    -   Designed worker processes to fetch jobs incrementally via a polling loop to prevent write collisions.

---

## 2. Prisma ORM

### Trade-Offs & Decisions
*   **Pros**:
    -   Strong type safety and auto-generated clients.
    -   Declarative schema migration system (`prisma migrate`).
    -   Sleek model relation helpers that resolve complex joins cleanly.
*   **Cons**: Slight performance overhead compared to raw SQL queries.
*   **Decision**: Accepted the minor latency trade-off in favor of code maintainability, clean relations mapping, and robust cascade delete structures.

---

## 3. HTTP Polling vs. WebSockets for Live Updates

### Trade-Offs & Decisions
*   **WebSockets**: Excellent for real-time sub-second latency, but requires persistent socket connections, session state management, reconnect logic, and higher memory consumption on the server.
*   **HTTP Polling (5s interval)**:
    -   Highly stateless and resilient. If a node loses connection momentarily, it recovers gracefully on the next poll.
    -   Simplifies load balancers and horizontal scaling.
    -   Reduces complexity while meeting the real-time monitoring requirements of administrative dashboards.
*   **Decision**: Implemented HTTP Polling on the dashboard and worker daemons for simplicity and reliability.

---

## 4. Transaction Isolation for Job Claiming

### Trade-Offs & Decisions
*   **The Risk**: In a distributed worker system, multiple workers could query for ready jobs simultaneously, resulting in a race condition where the same job is claimed twice.
*   **The Mitigation**:
    -   The poll controller isolates the fetch-and-update steps inside a transaction block.
    -   The query retrieves candidate jobs, immediately filters them, and updates the status of the chosen job to `CLAIMED` and assigns it to the worker ID.
    -   If the write locks, the transaction fails and the worker safely retries on the next poll tick.

---

## 5. Queue-Defined Retry Policies

### Trade-Offs & Decisions
*   **Decision**: Decoupled the retry policies from specific jobs. Instead, retry parameters are assigned to a `Queue`.
*   **Trade-off**: While this prevents setting custom backoffs per individual job, it promotes consistency across specific feature components (e.g., mail dispatch queue has linear retries, while charging payment gateways uses exponential backoffs).

---

## 6. Stateless Worker Daemons

### Trade-Offs & Decisions
*   **Decision**: Workers store no state in-memory. If a worker process crashes, it registers again with the same name, and the scheduler handles the recovery of orphaned runs.
*   **Benefit**: Simplifies scale-out deployment, as new instances can be added dynamically under high-load conditions.
