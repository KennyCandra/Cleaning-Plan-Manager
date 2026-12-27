# Cleaning Plan Manager

Cleaning staff confirm each room by scanning the QR code beside its door. Admins plan the work, watch it live and export proof.

| Folder | What it is |
| --- | --- |
| [`backend/`](backend/README.md) | REST API: Fastify, Supabase (PostgreSQL, Auth, Storage) |
| [`mobile/`](mobile/README.md) | Staff app: Expo, React Native |
| [`dashboard/`](dashboard/README.md) | Admin dashboard: React, Vite, Tailwind CSS |
| `shared/` | TypeScript used by all three: API types, time and status rules |

## Videos

- [Walkthrough](https://drive.google.com/file/d/163YBrsl3cx01ZSD3nMoguG5cClgG0ibW/view?usp=sharing) (4 minutes)
- [Strength showcase: Backend](https://drive.google.com/file/d/1w1QGN1PuRWxlmrB_TIw33vG3t1I0h_Ld/view?usp=sharing) (2.5 minutes)

## Start

Set up the [backend](backend/README.md) first, then the [dashboard](dashboard/README.md) and the [mobile app](mobile/README.md). Each README has the steps, the environment variables and the test accounts.

| Test account | Role |
| --- | --- |
| `admin@demo.com` | Admin (dashboard) |
| `staff@demo.com` | Cleaning staff (mobile app) |

The password for both is `Demo1234!`. The accounts exist only in the local demo data.
