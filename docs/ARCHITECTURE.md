# Architecture

Status: **Proposed (Phase 0)**. Awaiting approval before implementation.

## 1. Overview

Our Little World is a private, two-person mobile app for Android and iOS, built from a single React Native (Expo) codebase. All data lives in a Supabase project (Postgres, Auth, Storage, Realtime, Edge Functions). The database is the security boundary: every table and storage bucket is protected by Row Level Security (RLS). The app UI is never trusted to enforce access.

```mermaid
flowchart LR
  subgraph Devices
    A[Partner A<br/>Android / iOS app]
    B[Partner B<br/>Android / iOS app]
  end

  subgraph Supabase
    AUTH[Auth<br/>email + password]
    PG[(Postgres<br/>RLS on every table)]
    ST[Storage<br/>private buckets]
    RT[Realtime<br/>RLS-filtered changes]
    EF[Edge Functions<br/>server-only logic]
    CRON[pg_cron<br/>scheduled jobs]
  end

  EXPO[Expo Push Service]
  APNS[APNs / FCM]
  EXT[oEmbed providers<br/>YouTube, Spotify,<br/>Instagram, Pinterest]

  A & B -->|publishable key + user JWT| AUTH
  A & B -->|PostgREST / RPC| PG
  A & B -->|signed URLs| ST
  A & B <-->|subscriptions| RT
  A & B -->|invoke| EF
  CRON -->|every minute| EF
  EF -->|secret key| PG
  EF --> EXPO --> APNS --> A & B
  EF -->|server-side fetch| EXT
```

### Key principles

1. **The backend enforces access.** RLS policies, constraints, triggers and `SECURITY DEFINER` RPCs decide who can see or change what. The client only renders.
2. **Secrets never ship in the app.** The app holds only the Supabase URL and *publishable* key. The Supabase *secret* key, Expo push access token and any third-party secrets exist only as Edge Function secrets.
3. **Time-locks are evaluated by the database.** A locked letter or capsule is not a hidden UI element. Its content lives in a separate table whose RLS policy compares `unlock_at` with `now()`. No cron job is needed to "unlock" anything, so a delayed job can never leak or withhold content. Cron is used only to *notify*.
4. **Themes are data.** All colours, typography, spacing and decorative assets come from theme token objects consumed through a single `ThemeProvider`. Feature components never contain hardcoded colours.
5. **Integrations sit behind interfaces.** Link previews, maps and push go through service modules (`services/*`) with a provider adapter, so a provider can be swapped without touching features.
6. **Not a messenger.** No chat, DMs, inboxes, typing indicators or conversation threads. Interactions are structured (reactions, letters, answers, notes attached to items).

## 2. Technology choices

Versions are pinned at implementation time to the latest mutually compatible stable releases. At the time of writing, Expo SDK 57 (React Native 0.86) is the current stable SDK and SDK 58 is in beta. We'll start on whichever is stable when Phase 1 begins.

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Expo (managed, **development builds**) | Expo Go can't run remote push on Android or custom native modules; we use `expo-dev-client` builds from day one. |
| Language | TypeScript (strict) | `noUncheckedIndexedAccess` on. |
| Routing | Expo Router | File-based routes, typed routes, deep links via the app scheme. |
| Server state | TanStack Query | Query persistence to MMKV for offline read access. |
| Client state | Zustand | UI-only state (theme preview, drafts, filters). |
| Forms / validation | react-hook-form + zod | The same zod schemas are reused by Edge Functions. |
| Dates / timezones | date-fns + `@date-fns/tz` | All timestamps are stored as `timestamptz` (UTC); events also store an IANA timezone. |
| Images | `expo-image`, `expo-image-picker`, `expo-image-manipulator` | Resize/compress and strip EXIF before upload. |
| Video / audio | `expo-video`, `expo-audio` | `expo-av` is deprecated and not used. |
| Secure storage | `expo-secure-store` | Holds the encryption key for the persisted auth session (see SECURITY.md §5). |
| Local cache | `react-native-mmkv` | Query cache and preferences. |
| Maps | `react-native-maps` | Apple Maps on iOS (no key), Google Maps on Android (no per-use cost). Search via native geocoding (`expo-location`). See API_INTEGRATIONS.md. |
| Notifications | `expo-notifications` + Expo Push Service | Sent only from Edge Functions. |
| Backend | Supabase | Postgres 17, Auth, Storage, Realtime, Edge Functions (Deno), `pg_cron`, `pg_net`. |
| DB tests | pgTAP via `supabase test db` | RLS and cross-user access tests. |
| App tests | Jest (`jest-expo`) + React Native Testing Library | Unit and component tests. |
| E2E | Maestro | Runs on real devices and emulators. |
| Build / release | EAS Build, EAS Submit, EAS Update | Credentials are stored in EAS, never in the repo. |
| CI | GitHub Actions | Typecheck, lint, tests, secret scan, DB tests against a local Supabase. |

## 3. Application layers

```
┌───────────────────────────────────────────────┐
│ app/          Routes and screens (Expo Router)│  thin: layout and composition
├───────────────────────────────────────────────┤
│ features/<x>/ hooks, queries, mutations,      │  business logic per module
│               zod schemas, feature components │
├───────────────────────────────────────────────┤
│ components/   design-system primitives        │  themed, no data fetching
├───────────────────────────────────────────────┤
│ services/     supabase client, storage,       │  provider adapters
│               notifications, maps, links      │
├───────────────────────────────────────────────┤
│ theme/        tokens, theme registry, provider│
└───────────────────────────────────────────────┘
```

Rules:
- Screens never call Supabase directly. They use feature hooks (`useMemories()`, `useCreateLetter()`).
- Feature hooks talk to `services/supabase` with generated database types (`supabase gen types typescript`).
- Components read styling only from `useTheme()`.
- Realtime subscriptions invalidate TanStack Query caches instead of mutating them by hand, so the server stays the source of truth.

## 4. Repository structure

```text
our-little-world/
├── src/
│   ├── app/                        # Expo Router routes
│   │   ├── _layout.tsx             # providers: query, theme, auth gate
│   │   ├── (auth)/                 # sign-in, sign-up, forgot password
│   │   ├── (onboarding)/           # create or join workspace, profile setup
│   │   ├── (tabs)/                 # Home, Memories, Plans, Discover, Us
│   │   ├── memories/
│   │   ├── letters/
│   │   ├── gifts/
│   │   ├── calendar/
│   │   ├── lists/
│   │   ├── inspiration/
│   │   ├── updates/
│   │   ├── questions/
│   │   ├── map/
│   │   ├── experiences/            # jar, wheel, garden, rituals, challenges...
│   │   ├── theme-store/
│   │   └── settings/
│   ├── components/
│   │   ├── ui/                     # Button, Card, Text, Input, Modal, Sheet...
│   │   ├── feedback/               # EmptyState, ErrorState, Skeleton, Toast
│   │   ├── layout/                 # Screen, Header, TabBar
│   │   └── decor/                  # Polaroid, Tape, Sticker, PaperTexture
│   ├── features/
│   │   ├── auth/
│   │   ├── workspace/
│   │   ├── dashboard/
│   │   ├── memories/
│   │   ├── letters/
│   │   ├── gifts/
│   │   ├── calendar/
│   │   ├── lists/
│   │   ├── inspiration/
│   │   ├── updates/
│   │   ├── questions/
│   │   ├── map/
│   │   ├── experiences/
│   │   ├── notifications/
│   │   └── theme-store/
│   ├── services/
│   │   ├── supabase/               # client, session storage, generated types
│   │   ├── storage/                # upload pipeline, signed URL cache
│   │   ├── notifications/          # token registration, deep-link routing
│   │   ├── maps/                   # MapProvider interface + adapter
│   │   └── links/                  # LinkPreviewProvider interface + client
│   ├── theme/
│   │   ├── tokens/                 # base scales (spacing, radii, type)
│   │   ├── themes/                 # one folder per theme: tokens + assets
│   │   ├── registry.ts             # bundled theme catalogue
│   │   └── ThemeProvider.tsx
│   ├── hooks/
│   ├── stores/                     # zustand stores
│   ├── lib/                        # date/tz helpers, validation, errors
│   └── types/
├── assets/                         # fonts, original illustrations, icons
├── supabase/
│   ├── config.toml
│   ├── migrations/                 # ordered SQL migrations (the only way schema changes)
│   ├── functions/                  # Edge Functions (Deno)
│   │   ├── _shared/                # auth helpers, zod schemas, rate limiter
│   │   ├── accept-invitation/
│   │   ├── link-preview/
│   │   ├── send-notifications/
│   │   ├── delete-account/
│   │   └── export-data/
│   ├── tests/                      # pgTAP RLS / security tests
│   └── seed.sql                    # local-only seed (question bank, themes, test users)
├── e2e/                            # Maestro flows
├── docs/
├── .github/workflows/
├── app.config.ts                   # reads env vars; no secrets inlined
├── eas.json
├── .env.example
└── package.json
```

`src/` keeps app code apart from config and backend. Expo Router supports `src/app` natively.

## 5. Navigation

```mermaid
flowchart TD
  ROOT[Root layout<br/>auth gate] --> AUTHG{Signed in?}
  AUTHG -- no --> AUTH["(auth): Sign in / Sign up / Reset"]
  AUTHG -- yes --> WS{In a workspace?}
  WS -- no --> ONB["(onboarding): Create workspace / Join with code"]
  WS -- yes --> TABS

  subgraph TABS ["(tabs)"]
    HOME[Home<br/>dashboard + quick actions]
    MEM[Memories<br/>library, albums, timeline, museum]
    PLANS[Plans<br/>calendar, countdowns, lists, map]
    DISC[Discover<br/>inspiration, date ideas, wheel, jar, corners]
    US[Us<br/>letters, gifts, updates, questions,<br/>milestones, garden, settings, Theme Store]
  end

  HOME -.shortcut.-> TS[Theme Store]
  US --> TS
```

Deep links use the scheme `ourlittleworld://` (e.g. `ourlittleworld://letters/<id>`). Notifications carry a route path, and the router resolves it only after the auth gate passes. Universal/App Links on a domain can be added later.

## 6. Data flow examples

**Upload a memory photo**
1. User picks a photo. It's resized to at most 2048px, re-encoded (JPEG/WebP), and EXIF (including GPS) is stripped.
2. The app inserts a `memories` row (RLS checks couple membership) and receives the `id`.
3. The app uploads to the private `memories` bucket at `<couple_id>/<memory_id>/<uuid>.jpg`. The storage policy checks membership via the path.
4. The app inserts a `memory_media` row with the storage path.
5. Realtime notifies the partner's app, which invalidates its memories query and fetches a short-lived signed URL.

**Open a scheduled letter**
1. The recipient's app lists `letters` (metadata: title, sender, `unlock_at`).
2. The body is in `letter_contents`. Its RLS policy only returns the row to the recipient when `now() >= unlock_at`. A direct API call before then returns nothing.
3. On open, the app calls `rpc('mark_letter_opened')`, which writes `letter_unlocks`.
4. Separately, a `pg_cron` job calls `send-notifications`, which finds letters that just became unlocked and pushes a notification. If the job is late, only the notification is late; access is unaffected.

## 7. Environments

| Environment | Supabase | App build | Purpose |
| --- | --- | --- | --- |
| local | `supabase start` (Docker) | dev client on simulator/device | Day-to-day development, pgTAP tests |
| staging | Supabase project #1 | EAS `preview` profile | Testing on real devices with test accounts |
| production | Supabase project #2 | EAS `production` profile | The two real users |

Each environment has its own keys, configured in local `.env` files (git-ignored) and EAS environment variables. Migrations are applied via `supabase db push`, never by hand in the dashboard.

## 8. Web companion (later)

The architecture leaves room for a web client: Expo Router supports web output, all business logic lives in `features/` hooks, and all security lives in the database. A web companion would mainly need responsive layouts and a web storage adapter for the session.
