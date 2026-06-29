# ABD Live Alive — Backend (Phase 1)

ABD Live Alive is a future developer platform that will help approved users monitor their deployed applications — tracking application health, uptime, and analytics.

**Phase 1** establishes the backend foundation only: server setup, database connection, security middleware, logging, API versioning, and a health-check endpoint. Authentication, user roles, admin panel, dashboards, monitoring engine, notifications, and frontend are intentionally out of scope and will be built in later phases.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (LTS) |
| Framework | Express.js |
| Database | MongoDB Atlas (via Mongoose) |
| Env Management | dotenv |
| Security | Helmet, CORS, express-rate-limit |
| Logging | Morgan |
| Dev Tooling | Nodemon |
| Module System | ES Modules |

---

## Folder Structure

```
backend/
├── src/
│   ├── config/
│   │   └── database.js          # MongoDB Atlas connection logic
│   ├── controllers/
│   │   ├── healthController.js  # Health check handler
│   │   ├── authController.js    # Register / Login / Me handlers
│   │   ├── adminController.js   # User listing, approval workflow, analytics
│   │   ├── projectController.js # Project CRUD + ownership + admin listing
│   │   └── monitoringController.js # Manual checks, project health, logs, overview, scheduler admin APIs
│   ├── routes/
│   │   ├── healthRoutes.js      # /api/v1/health routes
│   │   ├── authRoutes.js        # /api/v1/auth routes
│   │   ├── adminRoutes.js       # /api/v1/admin routes (admin-only)
│   │   ├── projectRoutes.js     # /api/v1/projects routes
│   │   └── monitoringRoutes.js  # /api/v1/monitoring routes
│   ├── services/
│   │   └── monitoringService.js # checkProject() + runProjectCheck() — reusable monitoring core
│   ├── cron/
│   │   └── monitoringCron.js    # Scheduler: batched cycle, lock, pause/resume, status
│   ├── middleware/
│   │   ├── errorMiddleware.js    # Global error handler
│   │   ├── notFoundMiddleware.js # 404 handler
│   │   └── authMiddleware.js     # protect() + authorize() (JWT, RBAC)
│   ├── models/
│   │   ├── User.js              # Mongoose User schema + password hashing
│   │   ├── Project.js           # Mongoose Project schema (platform/status/uptime stats/indexes)
│   │   └── MonitoringLog.js     # One record per health check (status, response time, errors)
│   ├── validators/
│   │   ├── authValidator.js     # Register/login input validation
│   │   └── projectValidator.js  # Project URL/platform detection + validation
│   ├── utils/
│   │   ├── asyncHandler.js      # Wraps async controllers, forwards errors
│   │   ├── ApiError.js          # Custom error class with HTTP status code
│   │   ├── generateToken.js     # JWT signing utility
│   │   └── seedAdmin.js         # Auto-creates admin account on startup
│   ├── app.js                   # Express app config (middleware + routes)
│   └── server.js                # Entry point: connects DB, seeds admin, starts scheduler + server, handles shutdown
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

This structure keeps responsibilities separated so future phases (auth, roles, admin panel, monitoring engine, notifications, analytics) can be added as new controllers/routes/models without touching existing code.

---

## Installation

```bash
cd backend
npm install
```

## Environment Setup

1. Copy the example env file:
   ```bash
   cp .env.example .env
   ```
2. Fill in the values in `.env`:
   ```
   PORT=5000
   MONGODB_URI=your_mongodb_atlas_connection_string
   NODE_ENV=development
   JWT_SECRET=your_long_random_secret_string
   JWT_EXPIRE=7d
   ADMIN_NAME=Super Admin
   ADMIN_EMAIL=admin@abdlivealive.com
   ADMIN_PASSWORD=a_strong_password_here
   ADMIN_GITHUB=https://github.com/your-admin-account
   MONITORING_INTERVAL_MINUTES=30
   MONITORING_BATCH_SIZE=20
   MONITORING_ENABLED=true
   ```

## MongoDB Atlas Setup

1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Under **Database Access**, create a DB user with a username/password.
3. Under **Network Access**, allow your current IP (or `0.0.0.0/0` for development).
4. Under **Database → Connect**, copy the connection string (driver: Node.js).
5. Paste it into `MONGODB_URI` in your `.env` file, replacing `<username>`, `<password>`, and `<dbname>`.

## Running the Server

**Development** (auto-restarts on file changes via nodemon):
```bash
npm run dev
```

**Production**:
```bash
npm start
```

On a successful start, you should see:
```
✅ MongoDB Connected: <cluster-host>
🚀 ABD Live Alive API running on port 5000 [development]
```

If the database connection fails, the server logs the error and exits — it will not run without a working DB connection.

## Testing the Health Endpoint

With the server running, open in browser or test with Postman/curl:

```bash
curl http://localhost:5000/api/v1/health
```

Expected response:
```json
{
  "success": true,
  "message": "ABD Live Alive API is running successfully",
  "timestamp": "2026-06-25T10:00:00.000Z"
}
```

An unknown route (e.g. `/api/v1/foo`) returns:
```json
{
  "success": false,
  "message": "Route not found"
}
```

---

## Security Notes

- **Helmet** sets standard HTTP security headers.
- **CORS** is currently open (`origin: "*"`) for development convenience — restrict this to your real frontend origin before production.
- **Rate limiting** caps each IP at 100 requests per 15-minute window on all API routes.
- No secrets are hardcoded — everything sensitive lives in `.env` (excluded from git via `.gitignore`).

## Authentication (Phase 2)

JWT-based authentication with admin-approval gating. New users register with `status: "pending"` and cannot log in until an admin approves them (approval flow itself ships in a later phase).

### Endpoints

All routes are prefixed with `/api/v1/auth`.

**Register** — `POST /register`
```bash
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"password123","githubProfile":"https://github.com/johndoe"}'
```
Returns `201` and does **not** log the user in or issue a token. Account starts as `pending`.

**Login** — `POST /login`
```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'
```
- `pending` → `403` with an "awaiting approval" message, no token.
- `rejected` → `403` with a "rejected" message, no token.
- `approved` → `200` with a signed JWT + basic user info.

**Get current user** — `GET /me` (protected)
```bash
curl http://localhost:5000/api/v1/auth/me \
  -H "Authorization: Bearer <token>"
```

### How protection works

- `protect` middleware (`src/middleware/authMiddleware.js`) reads the `Authorization: Bearer <token>` header, verifies the JWT against `JWT_SECRET`, loads the user from MongoDB, and attaches it as `req.user`. Expired or invalid tokens return `401`.
- `authorize(...roles)` is a reusable role guard for future routes, e.g. `authorize("admin")` on an admin-only endpoint.

### Password & data security

- Passwords are hashed with **bcryptjs** (10 salt rounds) in a Mongoose `pre("save")` hook — plain text is never persisted.
- The `password` field uses `select: false` so it's excluded from queries by default (it's only pulled in explicitly during login, via `.select("+password")`, and never sent back in any response).
- JWT payload contains only `id` and `role` — no sensitive data.

### New environment variables

```
JWT_SECRET=your_long_random_secret_string
JWT_EXPIRE=7d
```
Generate a strong `JWT_SECRET` (e.g. `openssl rand -hex 32`) — never commit it.

### New dependencies

| Package | Why |
|---|---|
| `bcryptjs` | Password hashing (pure JS, no native build step — easier to deploy than `bcrypt`) |
| `jsonwebtoken` | Signing/verifying JWTs |
| `validator` | Email and URL format validation in `authValidator.js` |

## Admin Management & User Approval (Phase 3)

Admin-only endpoints for reviewing, approving, rejecting, disabling, and re-enabling user accounts, plus basic user analytics. Every route below requires `protect()` (valid JWT) **and** `authorize("admin")` — regular users get a `403`.

### Admin bootstrap

On every server start, `seedAdminUser()` (`src/utils/seedAdmin.js`) checks if a user with `ADMIN_EMAIL` already exists:
- **Exists** → does nothing (no duplicates, ever).
- **Doesn't exist** → creates one with `role: "admin"`, `status: "approved"`, password hashed the same way as any other user.

Set these in `.env` before first run:
```
ADMIN_NAME=Super Admin
ADMIN_EMAIL=admin@abdlivealive.com
ADMIN_PASSWORD=a_strong_password_here
ADMIN_GITHUB=https://github.com/your-admin-account
```
If any of the four are missing, bootstrap is skipped with a warning (server still starts).

### Endpoints

All routes are prefixed with `/api/v1/admin`.

| Method | Route | Description |
|---|---|---|
| GET | `/users` | All users, paginated (`?page=1&limit=10`), sorted newest first |
| GET | `/users/pending` | Users with `status: "pending"` |
| GET | `/users/approved` | Users with `status: "approved"` |
| GET | `/users/rejected` | Users with `status: "rejected"` |
| PATCH | `/users/:id/approve` | Sets status to `approved` |
| PATCH | `/users/:id/reject` | Sets status to `rejected` |
| PATCH | `/users/:id/disable` | Sets status to `disabled` (blocks login) |
| PATCH | `/users/:id/enable` | Sets status back to `approved` |
| GET | `/analytics` | User counts by status/role |

```bash
# Example: approve a user (requires admin JWT)
curl -X PATCH http://localhost:5000/api/v1/admin/users/<userId>/approve \
  -H "Authorization: Bearer <admin_token>"
```

A small safety guard prevents an admin from disabling their own account (avoids accidental lockout).

### Updated login rules

`status` now has four possible values, each with a distinct response on `POST /api/v1/auth/login`:

| Status | Can log in? | Message |
|---|---|---|
| `pending` | ❌ | "Your account is waiting for admin approval." |
| `rejected` | ❌ | "Your account has been rejected by the administrator." |
| `disabled` | ❌ | "Your account has been disabled. Please contact the administrator." |
| `approved` | ✅ | Login succeeds, JWT issued |

## Project Management (Phase 4)

Lets **approved** users register and manage their deployed apps; admins can view/filter/delete across everyone. No monitoring engine, cron jobs, or notifications yet — that's Phase 5+.

### Supported platforms (strict allow-list)

Only these exact URL patterns are accepted — anything else is rejected:

| Platform | URL pattern |
|---|---|
| Streamlit | `https://<name>.streamlit.app` |
| Render | `https://<name>.onrender.com` |
| Railway | `https://<name>.up.railway.app` |

Platform is **auto-detected** from `projectUrl` — you never send it yourself.

### Endpoints

All routes are prefixed with `/api/v1/projects` and require a valid JWT.

| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/` | Approved users | Create a project (`projectName`, `projectUrl`) |
| GET | `/my-projects` | Any logged-in user | List your own projects |
| GET | `/:id` | Owner or admin | Project details |
| PATCH | `/:id` | Owner or admin | Update `projectName`/`projectUrl` (re-validates URL, re-detects platform) |
| DELETE | `/:id` | Owner or admin | Delete a project |
| GET | `/admin/all` | Admin only | All projects, paginated (`?page=&limit=`), newest first |
| GET | `/admin/platform/:platform` | Admin only | Filter by `streamlit` / `render` / `railway` |

```bash
# Create a project
curl -X POST http://localhost:5000/api/v1/projects \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"projectName":"My AI App","projectUrl":"https://myapp.streamlit.app"}'
```

### Rules enforced

- Only `status: "approved"` users can **create** projects — pending/rejected/disabled get a `403`, even with a still-valid JWT (covers the edge case where an admin disables a user after a token was already issued).
- `projectUrl` is globally unique — duplicates return `409`.
- **Ownership**: a regular user can only view/update/delete their *own* projects (`403` otherwise). Admins bypass this check entirely.
- `user`, `platform`, and `projectUrl` are indexed for fast lookups and to keep the future monitoring engine's queries cheap.

## Monitoring Engine Foundation (Phase 5A)

Manual health checks for projects, with results stored as logs and rolled up into per-project uptime stats. **Automatic scheduling (cron) is Phase 5B** — for now, every check is triggered on demand via the API.

### How a check works

`src/services/monitoringService.js` is the reusable core (designed to be called by both this phase's manual endpoint and the future cron job):

- **`checkProject(project)`** — sends a `GET` to `project.projectUrl` with a **15s timeout**, measures response time, and returns a standardized result. Never throws.
  - Success: HTTP status **200–399**
  - Failure: HTTP status **400+**, timeout, DNS failure, or connection/network failure — each gets a distinct `errorMessage`.
- **`runProjectCheck(project)`** — calls `checkProject()`, writes a `MonitoringLog` entry, then updates the project's `lastChecked`, `lastResponseTime`, `lastStatusCode`, `totalChecks`, `successfulChecks`/`failedChecks`, `isOnline`, and recalculates `uptimePercentage` as `(successfulChecks / totalChecks) * 100`.

### Endpoints

All routes are prefixed with `/api/v1/monitoring` and require a valid JWT.

| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/check/:projectId` | Owner or admin | Run a health check right now |
| GET | `/project/:projectId` | Owner or admin | Current health/uptime snapshot |
| GET | `/project/:projectId/logs` | Owner or admin | Paginated check history, newest first |
| GET | `/admin/overview` | Admin only | Aggregate stats across all projects |

```bash
# Trigger a manual check
curl -X POST http://localhost:5000/api/v1/monitoring/check/<projectId> \
  -H "Authorization: Bearer <token>"
```

Ownership is enforced by reusing `assertProjectAccess()` from `projectController.js` (Phase 4) — no duplicated access-control logic between project and monitoring routes.

### Performance notes

- `MonitoringLog` is indexed on `project` and `checkedAt` (logs are always queried "by project, newest first").
- Read-only endpoints use `.lean()` to skip Mongoose document overhead.
- The admin overview uses a single `Project.aggregate()` `$group` pass instead of looping over projects in JS.

## Automatic Scheduler & Background Monitoring (Phase 5B)

A production-style cron scheduler that automatically runs health checks on every `active` project at a fixed interval — no manual triggering needed. Built entirely on top of the Phase 5A monitoring engine: the scheduler contains zero duplicated check/stat logic, it just orchestrates calls to `runProjectCheck()`.

### How it works (`src/cron/monitoringCron.js`)

- On server start, `initScheduler()` reads `MONITORING_INTERVAL_MINUTES` / `MONITORING_BATCH_SIZE` / `MONITORING_ENABLED` from `.env` and schedules a `node-cron` job (`*/N * * * *`).
- Each tick runs `runMonitoringCycle()`, which:
  1. Skips immediately if monitoring is disabled/paused (unless `force: true`, used by the manual-trigger endpoint).
  2. Skips and logs a warning if a cycle is **already running** — an in-memory `isRunning` lock prevents overlapping runs if a slow cycle is still going when the next tick fires.
  3. Fetches only `status: "active"` projects, **paginated in batches** of `MONITORING_BATCH_SIZE` (never loads the whole collection into memory).
  4. Processes each batch **sequentially** (no `Promise.all()` fan-out) — protects against memory/socket spikes if there are thousands of projects.
  5. Calls `runProjectCheck(project)` for each one (the exact same Phase 5A function used by the manual `/check/:projectId` endpoint).
  6. Tracks `lastRun`, `lastCompleted`, `projectsProcessed`, `successfulProjects`, `failedProjects` in memory.
- On `SIGINT`/`SIGTERM` (Ctrl+C, container stop, PM2 restart, etc.), `server.js` calls `stopScheduler()` to cancel the cron job, then closes the HTTP server cleanly before exiting.

### New environment variables

```
MONITORING_INTERVAL_MINUTES=30
MONITORING_BATCH_SIZE=20
MONITORING_ENABLED=true
```
`MONITORING_INTERVAL_MINUTES` must be between 1–59 (a `node-cron` minute-field limitation) — invalid values silently fall back to 30.

### Admin scheduler endpoints

All under `/api/v1/monitoring/admin`, admin-only, JWT required.

| Method | Route | Description |
|---|---|---|
| GET | `/scheduler` | Current status: `enabled`, `intervalMinutes`, `batchSize`, `isRunning`, `lastRun`, `lastCompleted`, plus last-cycle counts |
| POST | `/scheduler/run` | Trigger a full cycle immediately (bypasses the paused flag; still blocked if one is already running → `409`) |
| POST | `/scheduler/pause` | Pause automatic monitoring — **runtime only**, resets to `.env` default on restart |
| POST | `/scheduler/resume` | Resume automatic monitoring |

```bash
curl http://localhost:5000/api/v1/monitoring/admin/scheduler \
  -H "Authorization: Bearer <admin_token>"
```

## Roadmap (Future Phases)

- Notification system (email/webhook) when a project goes offline
- Analytics & dashboard UI
