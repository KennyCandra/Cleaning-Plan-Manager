# Cleaning Plan: admin dashboard

The web dashboard for admins: today at a glance, rooms and schedules with printable QR codes, and the proof trail with its audit check and export.

Built with Vite, React 19, strict TypeScript, Tailwind CSS v4, React Router, TanStack Query and supabase-js (Realtime only).

## Setup

```bash
cd dashboard
npm install
cp .env.example .env     # set the API address and the Supabase anon key
npm run dev              # http://localhost:5174
```

The backend must be running (see `../backend`). Its CORS allows this origin.

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server on port 5174 |
| `npm run build` | Type-checks and builds to `dist/` |
| `npm run typecheck` | Type-checks only |
| `npm run lint` | Runs oxlint |
| `npm run api:types` | Regenerates `../shared/api/schema.d.ts` from `../backend/openapi.json` |

### Environment variables

| Variable | Example | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:3001` | Backend base URL |
| `VITE_SUPABASE_URL` | `http://127.0.0.1:55321` | Supabase, for the live scan feed |
| `VITE_SUPABASE_ANON_KEY` | `SUPABASE_ANON_KEY` from `backend/.env` | Public anon key for Realtime |

Without the two Supabase variables the dashboard still works, without live updates.

## Test accounts

Password: `Demo1234!`. Only admins can sign in here.

- `admin@demo.com`: admin (Nour Admin)
- `staff@demo.com`: cleaning staff, refused with a message

## Screens

| Path | Screen |
| --- | --- |
| `/login` | Admin sign in |
| `/reset-password` | Where the link in a password-reset email leads, for staff and admins |
| `/` | Today: key figures, every cleaning by priority or on one time axis, live scan feed |
| `/rooms` | Rooms: create, rename, change the floor, pause. `?edit=<id>` opens a room's form |
| `/schedules` | Schedules: who cleans what and when, QR codes. `?room=<id>` opens a room |
| `/rooms/print` | A4 sheets of QR codes, six a page, a new page per floor. `?room=<id>` prints one |
| `/proof` | Proof trail: scans, overdue and missed cleanings, audit check with "Mark as (not) trusted", export |

All filters live in the URL, so a filtered view can be shared or bookmarked.

## Folder structure

```
src/
  api/          The API client for this app and its React Query hooks
  auth/         Session store, sign in, the admin-only route guard
  components/   Shared UI: buttons, forms, tables, status tags, modal, details panel, toast
  lib/          Realtime, theme, URL filters, small helpers and hooks
  pages/        One file per screen, with its parts in a folder of the same name
```

Code used by the phone app too (API types and client, status rules, time formatting, icons) is in `../shared`.
