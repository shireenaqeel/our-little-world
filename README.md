# Our Little World

A private digital world for two: a shared scrapbook, journal, calendar, gifting space, memory archive, bucket list and inspiration board, with a customisable theme store.

It is deliberately **not** a messaging app. It's for shared experiences rather than chat.

**Platform:** one installable web app for both phones. On Android, open it in Chrome and choose *Install app*; on iPhone, open it in Safari and choose *Add to Home Screen*. The icon then opens the app full-screen.

## Status

Released to the two of us: sign-up and pairing, our world (avatars, the room, mood), memories, plans (calendar, lists, countdowns), letters, gratitude and the jar, the Discover board, the theme store, notifications and a gym tracker, on the installable web app, an Android APK and an iOS simulator build. The plan is in [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md); progress is tracked in [`docs/DEVLOG.md`](docs/DEVLOG.md).

## Getting started

Requirements: Node 26 (see `.nvmrc`) and Docker (for the local Supabase stack).

```sh
npm install
npx supabase start            # local Postgres, Auth, Storage and a mail catcher
cp .env.example .env          # then fill in the values printed by `npx supabase status`
npm start                     # then press w to open the web app
```

The local stack only allows sign-up for the test addresses in `supabase/seed.sql`. Confirmation codes appear in the local mail catcher (Mailpit, URL shown by `npx supabase status`).

| Command | What it does |
| --- | --- |
| `npm run typecheck` / `npm run lint` / `npm run format:check` | Static checks |
| `npm test` | Unit tests |
| `npm run test:db` | pgTAP security tests against the local database |
| `npm run test:db:hosted` | The same tests against the hosted project, each in a rolled-back transaction (asks before running) |
| `npm run test:integration` | Resets the local database, then signs up, pairs and uploads against the local stack |
| `npm run build:web` | Production web build in `dist/`, including the hosting security headers |
| `npm run preview` | Serves that build at http://localhost:8080 with the same headers and deep links as hosting |
| `bash scripts/setup-email.sh` | One-time: sends auth emails through Gmail (asks for the address and app password) |
| `npm run deploy:web` | Builds against the hosted project (values from the git-ignored `.env.deploy`) and deploys to Cloudflare Pages |

### Installing on a phone

Once deployed (Cloudflare Pages), open the app's address:

- **Android:** in Chrome, menu (⋮) → *Install app*.
- **iPhone:** in Safari, Share → *Add to Home Screen*.

The address is permanent: changing it later means reinstalling the icon and signing in again.

### Native apps (Android and iOS)

The same code also builds as real Android and iOS apps, using Expo's cloud build service (EAS). Nothing native is compiled on this machine, and the generated `android/` and `ios/` folders are never committed.

| Command | What it makes |
| --- | --- |
| `npx eas-cli build -p android --profile personal` | Android `.apk` to install directly on our phones, against the live backend |
| `npx eas-cli build -p ios --profile preview` | iOS simulator app against the live backend |
| `npx eas-cli build -p ios --profile simulator-local` | iOS simulator app against the local Supabase stack, for testing with seeded accounts |
| `npx eas-cli build:run -p ios --latest` | Downloads the latest iOS simulator build and opens it in the simulator |
| `npx eas-cli build --profile production` | Store builds (Play Store bundle, App Store), for later |

Installing the Android app: open the build's download link on the phone (or scan its QR code on the build page), download the `.apk`, and allow installing from that browser when Android asks. Later builds install over the top and keep you signed in.

Real iPhones need an Apple Developer account before an iOS build can be installed (TestFlight). Until then iPhone uses the web app or the simulator build.

### Trying changes in Expo Go

For a quick look on an Android phone without a new build, use Expo Go (from the Play Store, matching the app's Expo SDK). The phone and this computer must be on the same Wi-Fi, and the phone uses the local Supabase stack, so sign in with a seeded account:

```sh
EXPO_PUBLIC_SUPABASE_URL=http://<this computer's LAN IP>:54321 npx expo start --go --lan
```

Scan the QR code with Expo Go. MMKV isn't part of Expo Go, so there the session is kept in memory only and a full restart means signing in again. Push notifications don't work in Expo Go either.

## Stack

- **App:** React Native, Expo, TypeScript, Expo Router, TanStack Query, Zustand
- **Backend:** Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
- **Delivery:** Expo web export as an installable PWA, hosted on Cloudflare Pages

## Security

- No secrets are committed. Copy `.env.example` to `.env` for local values.
- Server-side secrets live in Supabase Edge Function secrets / GitHub Actions secrets only.
- All data access is enforced with Postgres Row Level Security.

## Documentation

| Doc | Purpose |
| --- | --- |
| `docs/DEVLOG.md` | Running log of work, decisions and next steps |
| `docs/ARCHITECTURE.md` | System architecture |
| `docs/DATABASE_SCHEMA.md` | Schema and relationships |
| `docs/API_INTEGRATIONS.md` | External services, keys needed, quotas |
| `docs/SECURITY.md` | Threat model and privacy model |
| `docs/IMPLEMENTATION_PLAN.md` | Phases and milestones |
