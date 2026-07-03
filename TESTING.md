# Testing Guide

We have created self-contained integration test scripts for every functional module. They boot an isolation server on separate ports, interface directly with the database, and verify status codes and DB rows.

All integration test scripts reside in the directory:
`<App Data Directory>/brain/dd3fbd81-9528-45ac-9ae5-832769ee558e/scratch/`
*(Resolved globally on this system as:* `C:\Users\Rnmurthy\.gemini\antigravity\brain\dd3fbd81-9528-45ac-9ae5-832769ee558e/scratch/`*)*

---

## 1. Running the Integration Tests

Navigate to the `backend/` folder and run the scripts using Node:

### 1.1 Priority 1: Authentication & Database Tests
Tests registration validations, bcrypt hashing matching, login token generation, profile retrievals, and global express error handling.
```bash
node C:\Users\Rnmurthy\.gemini\antigravity\brain\dd3fbd81-9528-45ac-9ae5-832769ee558e\scratch\test-auth.js
```

### 1.2 Priority 2: Multi-Tenant Workspace Entities Tests
Tests scoped Organization and Project CRUD boundary protections, Queue creations, concurrency specifications, status transitions, and statistics calculator.
```bash
node C:\Users\Rnmurthy\.gemini\antigravity\brain\dd3fbd81-9528-45ac-9ae5-832769ee558e\scratch\test-priority2.js
```

### 1.3 Priority 3: Job Scheduling Engine Tests
Tests job creations, cron expression parser evaluations, background delayed-jobs promotions loop, linear/exponential backoff retry calculations, and Dead Letter Queue transitions.
```bash
node C:\Users\Rnmurthy\.gemini\antigravity\brain\dd3fbd81-9528-45ac-9ae5-832769ee558e\scratch\test-priority3.js
```

### 1.4 Priority 4 & 5: Distributed Workers & API Connectivity Tests
Tests worker registrations, heartbeats, concurrent claims, status reporting, average runtimes tracking, and automatic stale worker timeout recoveries.
```bash
node C:\Users\Rnmurthy\.gemini\antigravity\brain\dd3fbd81-9528-45ac-9ae5-832769ee558e\scratch\test-priority4.js
```

---

## 2. Programmatic Dashboard APIs Verification

To verify that all REST endpoints connected to the React Dashboard are working and returning correct payload formats, run the dashboard api checker:
```bash
# Ensure the backend server is running (npm start) in another terminal
node C:\Users\Rnmurthy\.gemini\antigravity\brain\dd3fbd81-9528-45ac-9ae5-832769ee558e\scratch\verify-dashboard-apis.js
```
*Note: If running behind a corporate network proxy, remember to prefix the command with `set NO_PROXY=*`.*
