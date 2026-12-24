# Cleaning Plan: staff mobile app

An Expo (SDK 58) app for cleaning staff. They see today's rooms, confirm each cleaning by scanning the QR code beside the door, add an optional checklist and photo, and look back at their history. Scans made offline are kept on the phone and sync on their own.

## Setup

```bash
cd mobile
npm install
cp .env.example .env     # set the API address
npm start                # then scan the QR code with Expo Go, or press i for the iOS simulator
```

`.npmrc` sets `legacy-peer-deps`: some packages declare peer ranges behind the SDK's React and TypeScript versions.

| Script | What it does |
| --- | --- |
| `npm start` | Expo dev server |
| `npm run typecheck` | Type-checks only |
| `npm run api:types` | Regenerates `../shared/api/schema.d.ts` from `../backend/openapi.json` |

### Environment variables

| Variable | Example | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `http://192.168.1.22:3001` | Backend base URL |

After changing `.env`, restart with `npx expo start -c`.

### Running on a phone with Expo Go

1. Put the phone on the same Wi-Fi as the Mac.
2. Set the Mac's LAN IP (`ipconfig getifaddr en0`) in `.env`. `localhost` on a phone means the phone itself.
3. In `backend/.env`, set `SUPABASE_PUBLIC_URL=http://<Mac LAN IP>:55321` so the phone can load photos.
4. Run `npm start` and scan the QR code with the Camera app (iPhone) or Expo Go (Android).

To scan rooms, open the dashboard's **Print QR codes** page on the Mac and point the phone at the screen.

## Test accounts

Password: `Demo1234!`

- `staff@demo.com`: Omar Hassan, cleaning staff
- `sara@demo.com`, `youssef@demo.com`, `mariam@demo.com`: cleaning staff

## How a scan works

1. **Read:** the camera reads a code. The app hashes it and looks for it among today's rooms, which the API sends with hashed codes only.
2. **Saved at once:** the scan goes into a queue on the phone with its own id (a UUID) and the time of the scan. From that moment it cannot get lost, even if the app is closed.
3. **Details:** the checklist and photo are optional and written to the queue as they change. Leaving the screen in any way still counts the scan.
4. **Sync:** the queue is sent in one request to `POST /scans/sync`, then the photos are uploaded. The server stores each id once, so sending a scan twice never creates a duplicate. Only a photo the server refuses is given up; after an outage or an expired session it stays in the queue.
5. **When:** on launch, when the connection or the app comes back, after every scan, on pull to refresh, and every 30 seconds while something waits.

A code that is not on today's list is checked by the server right away when online: not a room code, someone else's room, or an unplanned extra scan. Offline, only today's rooms can be scanned, so a wrong code cannot be recorded by mistake.

## Overdue notifications

The backend sends a push notification to the assigned person when a room becomes overdue. Push needs an app build with an Expo project:

1. Run `npx eas-cli init` in `mobile/`. It adds the project id to `app.json`.
2. Set up the push credentials with `npx eas-cli credentials` (Apple needs a paid developer account).
3. Install a development build on a real phone. Expo Go on Android has no push.

Without a project id, such as in Expo Go, the phone plans the same notifications itself for the moment each open window closes. Both can be turned off in Profile.

## Folder structure

```
app/            Screens and navigation (expo-router)
  (auth)/       Sign in, register, forgot password
  (tabs)/       Rooms, Scan, History, Profile
  cleaning/     One scan: checklist and photo, then the confirmation
src/
  api/          The API client for this app, React Query hooks, online state
  auth/         Session store, kept in SecureStore
  components/   Shared UI
  features/     The parts of each screen, with their logic
  sync/         The offline queue and the sync engine. `transitions.ts` holds the queue's rules, tested by `npm test` in `backend/`
  theme/        Colours, fonts, radii, light and dark
```

Code used by the dashboard too (API types and client, status rules, time formatting, icons) is in `../shared`.
