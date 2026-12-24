# Shared code

Plain TypeScript used by `mobile/`, `dashboard/` and `backend/`. The apps import it as `@shared/…`. It needs no install: the only package it imports is React, in `hooks.ts`, which each app resolves from its own `node_modules`.

| File | What it holds |
| --- | --- |
| `api/schema.d.ts` | Generated from `backend/openapi.json`. Run `npm run api:types` in either app after changing the API. |
| `api/types.ts` | Every DTO, derived from the contract |
| `api/api.ts`, `api/http.ts` | The typed API client: token refresh, timeouts, error messages |
| `cleaning.ts` | The cleaning states, their names and counting, floors, and the window bar's geometry. The backend uses it too |
| `time.ts` | Dates and times in the company timezone, and `TIME_ZONE` itself. The backend uses it too |
| `hooks.ts` | `useStore` and `useNow`, the React hooks both apps use |
| `text.ts` | Initials and plurals |
| `icons.ts`, `store.ts`, `checklist.ts` | Icon shapes, a small observable store, the checklist items (also used by the seed) |
