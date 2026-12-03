# Architecture

Status: **Proposed (Phase 0)**. Awaiting approval before implementation.

## 1. Overview

Our Little World is a private, two-person app built from a single React Native (Expo) codebase and shipped two ways:

- **Android:** a native app (EAS build, installed from an APK link).
- **iPhone:** an **installable web app (PWA)** built from the same code with Expo's web output and hosted as a static site. It's added to the Home Screen from Safari, opens full-screen with its own icon like an app, and needs no App Store or Apple Developer account.

All data lives in a Supabase project (Postgres, Auth, Storage, Realtime, Edge Functions). The database is the security boundary: every table and storage bucket is protected by Row Level Security (RLS). The app UI is never trusted to enforce access.

```mermaid
flowchart LR
  subgraph Devices
    A[Android<br/>native app]
    B[iPhone<br/>Home Screen web app]
  end

  HOST[Static hosting<br/>web app + service worker]
  B -->|loads app shell| HOST

  subgraph Supabase
    AUTH[Auth<br/>email + password]
    PG[(Postgres<br/>RLS on every table)]
    ST[Storage<br/>private buckets]
    RT[Realtime<br/>RLS-filtered changes]
    EF[Edge Functions<br/>server-only logic]
    CRON[pg_cron<br/>scheduled jobs]
  end

  EXPO[Expo Push Service] --> FCM[FCM]
  WP[Web Push<br/>Apple push service]
  EXT[oEmbed providers<br/>YouTube, Spotify,<br/>Instagram, Pinterest]

  A & B -->|publishable key + user JWT| AUTH
  A & B -->|PostgREST / RPC| PG
  A & B -->|signed URLs| ST
  A & B <-->|subscriptions| RT
  A & B -->|invoke| EF
  CRON -->|every minute| EF
  EF -->|secret key| PG
  EF --> EXPO
  FCM --> A
  EF -->|VAPID-signed| WP --> B
  EF -->|server-side fetch| EXT
```

### Key principles

1. **The backend enforces access.** RLS policies, constraints, triggers and `SECURITY DEFINER` RPCs decide who can see or change what. The client only renders.
2. **Secrets never ship in the app.** The app holds only the Supabase URL and *publishable* key. The Supabase *secret* key, Expo push access token and any third-party secrets exist only as Edge Function secrets.
3. **Time-locks are evaluated by the database.** A locked letter or capsule is not a hidden UI element. Its content lives in a separate table whose RLS policy compares `unlock_at` with `now()`. No cron job is needed to "unlock" anything, so a delayed job can never leak or withhold content. Cron is used only to *notify*.
4. **Themes are data.** All colours, typography, spacing and decorative assets come from theme token objects consumed through a single `ThemeProvider`. Feature components never contain hardcoded colours.
5. **Integrations sit behind interfaces.** Link previews, maps and push go through service modules (`services/*`) with a provider adapter, so a provider can be swapped without touching features.
6. **Platform differences live in platform files, never in features.** Where Android and web need different implementations (push, session storage, image processing, maps, haptics), the service has `index.native.ts` and `index.web.ts` behind one interface. Metro picks the right file per platform, so feature code is identical.
7. **Not a messenger.** No chat, DMs, inboxes, typing indicators or conversation threads. Interactions are structured (reactions, letters, answers, notes attached to items).

## 2. Technology choices

Versions are pinned to the latest mutually compatible stable releases. M1 started on **Expo SDK 58** (React Native 0.88, React 19.3, TypeScript 6.0), the current stable SDK at the time; SDK 57 docs no longer apply.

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
| Secure storage | Android: `expo-secure-store`. Web: browser storage | See SECURITY.md §5 for the per-platform session model. |
| Local cache | `react-native-mmkv` (Android), IndexedDB (web) | Query cache and preferences. |
| Maps *(v1.1)* | Android: `react-native-maps` (Google Maps SDK, no per-use cost). Web: a JS map library behind the same `MapProvider` interface | Chosen when the map feature starts. See API_INTEGRATIONS.md. |
| Notifications | Android: `expo-notifications` + Expo Push Service. Web: service-worker Web Push (VAPID) | Both sent only from Edge Functions. |
| Web app shell | Expo web export (`web.output: "single"`), manifest, small hand-written service worker | Installable PWA for iPhone; caches static files only. |
| Web hosting | Cloudflare Pages (free tier) | Static hosting with custom security headers; deployed from GitHub Actions. |
| Backend | Supabase | Postgres 17, Auth, Storage, Realtime, Edge Functions (Deno), `pg_cron`, `pg_net`. |
| DB tests | pgTAP via `supabase test db` | RLS and cross-user access tests. |
| App tests | Jest (`jest-expo`) + React Native Testing Library | Unit and component tests. |
| E2E | Maestro | Runs on real devices and emulators. |
| Build / release | Android: EAS Build (APK), EAS Update. Web: `expo export -p web` → Cloudflare Pages | Credentials are stored in EAS / GitHub Actions secrets, never in the repo. |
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
├── public/                         # web only: index.html, manifest, icons, service worker
├── supabase/
│   ├── config.jsonc                # local stack config (auth rules, email templates, hooks)
│   ├── templates/                  # auth emails (6-digit codes)
│   ├── migrations/                 # ordered SQL migrations (the only way schema changes)
│   ├── functions/                  # Edge Functions (Deno)
│   │   ├── _shared/                # auth helpers, zod schemas, rate limiter
│   │   ├── link-preview/
│   │   ├── send-notifications/
│   │   ├── delete-account/
│   │   └── export-data/
│   ├── tests/                      # pgTAP RLS / security tests
│   └── seed.sql                    # local-only seed (question bank, themes, test users)
├── scripts/                        # integration checks, web build helpers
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
| local | `supabase start` (Docker) | Android dev client; `expo start --web` | Day-to-day development, pgTAP tests |
| staging | Supabase project #1 | EAS `preview` APK; Cloudflare Pages preview URL | Testing on real devices with test accounts |
| production | Supabase project #2 | EAS `production` APK; Cloudflare Pages production URL | The two real users |

Each environment has its own keys, configured in local `.env` files (git-ignored), EAS environment variables and GitHub Actions secrets. Migrations are applied via `supabase db push`, never by hand in the dashboard.

## 8. iPhone: installable web app (PWA)

The iPhone experience is the web build of the same app, installed to the Home Screen. It isn't a separate project: all business logic is in `features/` hooks, all security is in the database, and only `services/*` have web-specific implementations.

**How it installs:** open the app's URL in Safari → Share → *Add to Home Screen*. From then on it opens from its own icon, full-screen with no browser bar, like a native app. Updates arrive automatically when a new version is deployed.

**How it's built:**
- `npx expo export -p web` produces a static single-page app.
- `public/index.html` (viewport, Apple Home Screen tags, light/dark background), `public/manifest.webmanifest` (name, icons, `display: "standalone"`, theme colours) and the icons in `public/icons/`.
- `public/sw.js`, a small hand-written service worker, caches the **app shell and content-hashed static files only**. It ignores every request to another origin, so API responses and signed media URLs are never cached by it. Pages are network-first (updates arrive on the next open) with the cached shell as the offline fallback. It's registered only in production builds (`src/lib/web-app.web.ts`). Web Push handling is added to it in M5. We chose a hand-written worker over Workbox: it's about 70 lines, easy to audit, and needs no build plugin.
- `npm run build:web` exports the app and writes `dist/_headers` with the security headers (SECURITY.md §8a).
- Deployed to Cloudflare Pages. There is no top-level `404.html`, so Pages serves `index.html` for unknown paths and deep links work without a rewrite rule.

**Platform differences (feature parity table):**

| Capability | Android app | iPhone web app |
| --- | --- | --- |
| Install | APK link (sideload) | Safari → Add to Home Screen |
| Push notifications | Expo push | Web Push. Needs iOS 16.4+, only works once added to the Home Screen, and permission must be granted from a tap (an "Enable notifications" button in onboarding). Removing the icon unsubscribes. |
| Photos | Gallery + camera | File picker + camera via the system picker |
| Image compression / EXIF stripping | `expo-image-manipulator` | Canvas re-encode (also drops EXIF) |
| Voice recording *(v1.1)* | `expo-audio` | Browser `MediaRecorder`; format to verify on iPhone before building |
| Map *(v1.1)* | Google Maps SDK | JS map library |
| Share a link *into* the app from Instagram etc. *(v1.4)* | Android share intent | **Not supported** by iPhone web apps. Paste the link instead (a "paste from clipboard" button makes this quick). |
| Haptics | Yes | No (degrades silently) |
| Offline reading | MMKV cache | IndexedDB cache + service worker app shell |
| Local data lifetime | Until uninstall | Kept while the app is used. Safari's 7-day storage cap doesn't apply to Home Screen apps; we also request persistent storage on launch. Worst case is a re-login, never data loss: all data lives in Supabase. |
| Updates | EAS Update / new APK | Automatic on next launch |

**The URL is permanent.** The installed icon, its storage and its push subscription are tied to the site's origin. Changing the URL later means reinstalling the icon and signing in again, so the hosting URL is chosen before first install (see IMPLEMENTATION_PLAN.md decision D8).

A native iOS build stays possible later (same codebase) if an Apple Developer account is ever wanted.
