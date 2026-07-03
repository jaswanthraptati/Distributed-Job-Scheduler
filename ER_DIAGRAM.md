# Entity-Relationship (ER) Diagram

Below is the Mermaid ER diagram representing the normalized Prisma database layout.

```mermaid
erDiagram
    User {
        String id PK
        String email UK
        String password
        String firstName
        String lastName
        String organizationId FK
        DateTime createdAt
        DateTime updatedAt
    }

    Organization {
        String id PK
        String name
        String slug UK
        DateTime createdAt
        DateTime updatedAt
    }

    Project {
        String id PK
        String name
        String description
        String organizationId FK
        DateTime createdAt
        DateTime updatedAt
    }

    Queue {
        String id PK
        String name
        String description
        Int maxConcurrency
        Int rateLimit
        Int priority
        String status
        String projectId FK
        String defaultRetryPolicyId FK
        DateTime createdAt
        DateTime updatedAt
    }

    RetryPolicy {
        String id PK
        String name
        Int maxRetries
        Int backoffFactor
        String strategy
        String projectId FK
        DateTime createdAt
        DateTime updatedAt
    }

    Job {
        String id PK
        String name
        String status
        String payload
        Int priority
        Int attempts
        Int maxDuration
        String queueId FK
        String projectId FK
        DateTime runAt
        DateTime createdAt
        DateTime updatedAt
    }

    JobExecution {
        String id PK
        String job_status
        String status
        String error
        String jobId FK
        String workerId FK
        DateTime startedAt
        DateTime finishedAt
    }

    Worker {
        String id PK
        String name
        String host
        String status
        String queues
        String metadata
        Int jobsCompleted
        Int totalRuntimeMs
        DateTime lastHeartbeat
        DateTime createdAt
        DateTime updatedAt
    }

    WorkerHeartbeat {
        String id PK
        String workerId FK
        String status
        String payload
        DateTime timestamp
    }

    JobLog {
        String id PK
        String level
        String message
        String jobId FK
        String executionId FK
        DateTime timestamp
    }

    ScheduledJob {
        String id PK
        String name
        String cronExpression
        String payload
        String queueId FK
        String projectId FK
        DateTime lastTriggeredAt
        DateTime nextRunAt
        DateTime createdAt
        DateTime updatedAt
    }

    DeadLetterQueue {
        String id PK
        String name
        String payload
        String error
        String queueId FK
        String projectId FK
        DateTime deadAt
    }

    Organization ||--o{ User : contains
    Organization ||--o{ Project : contains
    Project ||--o{ Queue : configures
    Project ||--o{ RetryPolicy : configures
    Project ||--o{ Job : holds
    Project ||--o{ ScheduledJob : executes
    Project ||--o{ DeadLetterQueue : holds
    Queue ||--o{ Job : routes
    Queue ||--o{ ScheduledJob : routes
    Queue ||--o{ DeadLetterQueue : routes
    RetryPolicy ||--o{ Queue : default
    Job ||--o{ JobExecution : attempts
    Job ||--o{ JobLog : records
    Worker ||--o{ JobExecution : processes
    Worker ||--o{ WorkerHeartbeat : records
    JobExecution ||--o{ JobLog : records
```
