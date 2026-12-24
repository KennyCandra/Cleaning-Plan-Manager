# Cleaning Plan: backend API

The REST API for the mobile app and the admin dashboard. Built with Fastify 5, strict TypeScript, Zod, TypeORM and Supabase (Postgres, Auth, Storage, Realtime).

## Setup

You need Node.js 20+ and Docker (for the local Supabase).

```bash
cd backend
npm install
npx supabase start            # first run downloads the images; prints the URLs and keys
cp .env.example .env          # then paste SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY from the output
npm run migration:run         # tables, constraints, RLS, audit triggers, storage buckets, realtime
npm run seed                  # demo users, rooms, schedules and one week of scans
npm run dev                   # http://localhost:3001
```

- **API docs:** `http://localhost:3001/docs` (Swagger UI). Log in with `POST /auth/login`, then paste the access token into **Authorize**.
- **Database UI:** Supabase Studio at `http://localhost:55323`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the API and restarts it on changes |
| `npm run build` / `npm start` | Compiles to `dist/` and runs it |
| `npm run typecheck` | Type-checks only, tests included |
| `npm test` | Unit tests for the rules that need no database: dates, schedule versions, error handling and the phone's scan queue |
| `npm run migration:run` / `migration:revert` | Creates the schema / **drops every table and all data** |
| `npm run seed` | **Deletes all rooms, schedules, scans and audit entries**, then recreates the demo data |
| `npm run smoke` | End-to-end checks against a running API. Seed first; it changes the demo data |
| `npm run openapi` | Writes `openapi.json`, the contract both apps generate their types from |

`.env.example` lists every environment variable. They are validated at startup, and the API refuses to start if one is missing or invalid.

## Test accounts

The password is `Demo1234!`.

- `admin@demo.com`: admin
- `staff@demo.com`: cleaning staff. The room "Kitchen" can always be scanned for about two hours after seeding
- `sara@demo.com`, `youssef@demo.com`, `mariam@demo.com`: cleaning staff

## Routes

| Area | Routes | Access |
| --- | --- | --- |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password` | Public |
| Profile | `GET /auth/me`, `POST /me/push-tokens`, `DELETE /me/push-tokens/:token` | Signed in |
| My work | `GET /rooms/my`, `GET /scans/my` | Own data |
| Scans | `POST /scans`, `/scans/sync`, `/scans/:id/photo` | Own data |
| Rooms | `GET /rooms`, `POST /rooms`, `PATCH /rooms/:id` | Admin |
| Schedules | `POST /rooms/:id/schedules`, `PATCH /schedules/:id`, `GET /staff` | Admin |
| Proof trail | `GET /scans`, `/reports/kpis`, `/reports/overdue`, `/reports/proof`, `/audit/verify`, `POST /audit/distrust`, `POST /audit/trust` | Admin |

Every error has the same shape: `{ "statusCode": 404, "error": "Not Found", "message": "Unknown QR code" }`.

## Folder structure

```
src/
  app.ts, server.ts       Fastify setup and startup
  config/env.ts           Validated environment variables
  entities/               TypeORM entities
  migrations/             The schema: tables, constraints, RLS, audit chain, cleaning status
  modules/<feature>/      routes.ts (HTTP), schemas.ts (Zod), service.ts (logic)
  plugins/                auth (JWT and roles) and the error handler
  lib/                    Dates, CSV, errors, images, Supabase clients
  seed.ts, migrate.ts     Command-line entry points
scripts/smoke.ts          End-to-end checks
test/                     Unit tests
supabase/                 Local Supabase configuration
```

## Decisions

- **The phone creates the scan's id, and it is the primary key.** Sending a scan again returns the stored one, even if two copies arrive at the same moment. `/scans/sync` applies the same rules one scan at a time and returns one result each, so a bad scan never blocks the queue. The results are read once the whole batch is stored.
- **The database writes the audit log.** A trigger adds an entry for every scan and photo. Each entry stores a copy of the scan and `sha256(previous hash + entry)`. Other triggers reject edits and deletes. `/audit/verify` recomputes the chain and also compares each scan with its newest entry. It starts where the last check stopped, so a change to an older entry is found by the next full check: once a day, or with `?full=true`.
- **A broken record can be marked as trusted or not trusted.** The mark is a log entry too, with a reason and an admin's name, and the check goes on with the other records. A scan that is not trusted stays visible but no longer counts as a cleaning. An admin can change the decision later, with a new reason. If the record changes again, the check fails again. A removed entry or scan can't be marked: that needs a backup.
- **One definition of due, done, overdue and missed.** The `cleaning_occurrences()` SQL function compares schedules with scans. The app, KPIs, reports and exports all read it, so they always agree.
- **Changing a schedule never changes the past.** The old settings are kept as a closed version, and a cleaning that is already done or overdue today keeps its plan. The change then starts tomorrow (`activeFrom`).
- **Staff never receive a QR token.** They could otherwise confirm a room without visiting it. `GET /rooms/my` returns the token's SHA-256 hash, so the app can still recognise a room offline. Row-level security blocks the token for direct Supabase access too.
- **`frequency` is computed from `weekdays`.** Daily means all seven days. The column is generated by Postgres, so the two can never disagree.
- **`photo_url` holds a path, not a public address.** The bucket is private, so the API turns the path into a signed URL that works for one hour.
- **A reset link only resets a password.** `/auth/reset-password` accepts the token from the email and refuses a normal session token. Afterwards no session of that account can be renewed. An access token that is already out keeps working until it expires, at most one hour, because the API checks its signature and not the session.
- **Overdue push notifications are sent by the API.** Once a minute it looks for cleanings that have just become overdue and sends each one once through Expo. If Expo can't be reached, the next check tries again.
- **A 401 always means a refused session.** Clients sign people out on it, so when Supabase Auth, its signing keys or Storage can't be reached the API answers 503, and a rate limit stays a 429.
- **Two layers of access control.** The API checks the JWT's `user_role` claim on every protected route. Row-level security protects the same tables when they are reached directly through Supabase, where clients can only read.

### Business rules

- Only the staff member assigned to a room can confirm it.
- A scan after the window closes counts as done, marked late. Without a scan, a cleaning is overdue until midnight and missed afterwards.
- A scan before the window opens is stored but completes nothing (`extra`).
- An offline scan uses the phone's clock, since nothing else is available. Future times are rejected, and scans that arrive over 5 minutes later are flagged (`isDelayedSync`).
- Replacing a room's QR code takes effect at once. An offline scan of the old code is rejected when it syncs.
- Days and times are in `TIME_ZONE` from `shared/time.ts` (`Africa/Cairo`). The backend, its SQL queries and both apps read that one constant.

### Known limits

- The hash chain reveals tampering, but someone with full database access could rebuild the whole chain. Comparing `headHash` with a copy kept elsewhere, such as the one printed on every PDF, reveals that too.
- The PDF uses a built-in font that only covers Latin text. Use the CSV for Arabic room names.
