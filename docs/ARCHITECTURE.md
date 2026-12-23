# Architecture

Status: **Proposed (Phase 0)**. Awaiting approval before implementation.

## 1. Overview

Our Little World is a private, two-person app shipped as **one installable web app (PWA)** for both phones. It's built from a React Native (Expo) codebase with Expo's web output and hosted as a static site.

- **Android:** open the URL in Chrome → menu → *Install app*.
- **iPhone:** open the URL in Safari → Share → *Add to Home Screen*.

Either way the app gets its own Home Screen icon and opens full-screen at its web address, with no browser bar. There's no app store, APK, Apple Developer account or Play Console. Because the code is Expo/React Native, a native app stays possible later without a rewrite (the native session storage adapter is kept for that).

All data lives in a Supabase project (Postgres, Auth, Storage, Realtime, Edge Functions). The database is the security boundary: every table and storage bucket is protected by Row Level Security (RLS). The app UI is never trusted to enforce access.

```mermaid
flowchart LR
  subgraph Devices
    A[Android<br/>installed web app]
    B[iPhone<br/>installed web app]
  end

  HOST[Static hosting<br/>web app + service worker]
  A & B -->|loads app shell| HOST

  subgraph Supabase
    AUTH[Auth<br/>email + password]
    PG[(Postgres<br/>RLS on every table)]
    ST[Storage<br/>private buckets]
    RT[Realtime<br/>RLS-filtered changes]
    EF[Edge Functions<br/>server-only logic]
    CRON[pg_cron<br/>scheduled jobs]
  end

  WP[Web Push<br/>browser push services]
  EXT[oEmbed providers<br/>YouTube, Spotify,<br/>Instagram, Pinterest]

  A & B -->|publishable key + user JWT| AUTH
  A & B -->|PostgREST / RPC| PG
  A & B -->|signed URLs| ST
  A & B <-->|subscriptions| RT
  A & B -->|invoke| EF
  CRON -->|every minute| EF
  EF -->|secret key| PG
  EF -->|VAPID-signed| WP --> A & B
  EF -->|server-side fetch| EXT
```

### Key principles

1. **The backend enforces access.** RLS policies, constraints, triggers and `SECURITY DEFINER` RPCs decide who can see or change what. The client only renders.
2. **Secrets never ship in the app.** The app holds only the Supabase URL and *publishable* key. The Supabase *secret* key, the Web Push (VAPID) private key and any third-party secrets exist only as Edge Function secrets.
3. **Time-locks are evaluated by the database.** A locked letter or capsule is not a hidden UI element. Its content lives in a separate table whose RLS policy compares `unlock_at` with `now()`. No cron job is needed to "unlock" anything, so a delayed job can never leak or withhold content. Cron is used only to *notify*.
4. **Themes are data.** All colours, typography, spacing and decorative assets come from theme token objects consumed through a single `ThemeProvider`. Feature components never contain hardcoded colours.
5. **Integrations sit behind interfaces.** Link previews, maps and push go through service modules (`services/*`) with a provider adapter, so a provider can be swapped without touching features.
6. **Platform differences live in platform files, never in features.** Where web and a possible future native build differ (session storage, haptics), the service has `*.native.ts` and `*.web.ts` files behind one interface. Metro picks the right file per platform, so feature code is identical.
7. **Not a messenger.** No chat, DMs, inboxes, typing indicators or conversation threads. Interactions are structured (reactions, letters, answers, notes attached to items).

## 2. Technology choices

Versions are pinned to the latest mutually compatible stable releases. M1 started on **Expo SDK 58** (React Native 0.88, React 19.3, TypeScript 6.0), the current stable SDK at the time; SDK 57 docs no longer apply.

| Concern | Choice | Notes |
| --- | --- | --- |
| Framework | Expo (React Native + React Native Web) | Shipped as a web app; the same code can produce a native build later. |
| Language | TypeScript (strict) | `noUncheckedIndexedAccess` on. |
| Routing | Expo Router | File-based routes, typed routes, deep links via the app scheme. |
| Server state | TanStack Query | Query persistence to IndexedDB for offline read access. |
| Client state | Zustand | UI-only state (theme preview, drafts, filters). |
| Forms / validation | react-hook-form + zod | The same zod schemas are reused by Edge Functions. |
| Dates / timezones | date-fns + `@date-fns/tz` | All timestamps are stored as `timestamptz` (UTC); events also store an IANA timezone. |
| Images | `expo-image`, `expo-image-picker`, `expo-image-manipulator` | Resize/compress and strip EXIF before upload. |
| Illustration | `react-native-svg` | The room and avatars are drawn as vector shapes (§9). No image files to host, sharp at any size. |
| Video / audio | `expo-video`, `expo-audio` | `expo-av` is deprecated and not used. |
| Session storage | Browser storage (web); `expo-secure-store` adapter kept for native | See SECURITY.md §5. |
| Local cache | IndexedDB | Query cache and preferences. |
| Maps *(v1.1)* | A JS map library behind a `MapProvider` interface | Chosen when the map feature starts. See API_INTEGRATIONS.md. |
| Notifications | Service-worker Web Push (VAPID), one channel for both phones | Sent only from Edge Functions. |
| Web app shell | Expo web export (`web.output: "single"`), manifest, small hand-written service worker | Installable on Android (Chrome) and iPhone (Safari); caches static files only. |
| Web hosting | Cloudflare Pages (free tier) | Static hosting with custom security headers; deployed from GitHub Actions. |
| Backend | Supabase | Postgres 17, Auth, Storage, Realtime, Edge Functions (Deno), `pg_cron`, `pg_net`. |
| DB tests | pgTAP via `supabase test db` | RLS and cross-user access tests. |
| App tests | Jest (`jest-expo`) + React Native Testing Library | Unit and component tests. |
| E2E | Maestro | Runs on real devices and emulators. |
| Build / release | `npm run build:web` → Cloudflare Pages | Deploy credentials live in GitHub Actions secrets, never in the repo. |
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
├── e2e/                            # Playwright flows (web build, Chromium + WebKit)
├── docs/
├── .github/workflows/
├── app.config.ts                   # reads env vars; no secrets inlined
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
    HOME[Home<br/>room, check-in, question,<br/>notes, places, coming up]
    MEM[Memories<br/>library, albums, timeline, museum]
    PLANS[Plans<br/>calendar, countdowns, lists, map]
    DISC[Discover<br/>inspiration, date ideas, wheel, jar, corners]
    US[Us<br/>letters, gifts, updates, questions,<br/>milestones, garden, settings, Theme Store]
  end

  US --> TS[Theme Store]
```

Deep links use the scheme `ourlittleworld://` (e.g. `ourlittleworld://letters/<id>`). Notifications carry a route path, and the router resolves it only after the auth gate passes. Universal/App Links on a domain can be added later.

## 6. Data flow examples

**Upload a memory photo**
1. User picks photos or videos (`MediaPicker`). Photos are resized to at most 2048px plus a 480px thumbnail and re-encoded as JPEG, which drops EXIF (including GPS); HEIC becomes JPEG. Videos are checked (MP4/MOV, up to a minute and 50 MB) and uploaded as they are.
2. The app inserts a `memories` row (RLS checks couple membership) and receives the `id`.
3. The app uploads to the private `media` bucket at `<couple_id>/memories/<memory_id>/<uuid>.jpg`. The storage policy (`private.can_write_object`) only allows it if the caller wrote that memory.
4. The app inserts `memory_media` rows with both paths. If anything fails, the uploaded files and the memory are removed again.
5. Lists sign every thumbnail on a page in one `createSignedUrls` request (1-hour URLs). The partner sees the memory on their next refresh; live updates come with realtime sync.

**Open a scheduled letter**
1. The recipient's app lists `letters` (metadata: title, sender, `unlock_at`).
2. The body is in `letter_contents`. Its RLS policy only returns the row to the recipient when `now() >= unlock_at`. A direct API call before then returns nothing.
3. On open, the app calls `rpc('mark_letter_opened')`, which writes `letter_unlocks`.
4. Separately, writing the letter queued a notification for `unlock_at`. A `pg_cron` job calls `send-notifications` every minute, which sends whatever is due. If the job is late, only the notification is late; access is unaffected.

## 7. Environments

| Environment | Supabase | App build | Purpose |
| --- | --- | --- | --- |
| local | `supabase start` (Docker) | `npm start` → web, or the production build via `npm run build:web` | Day-to-day development, pgTAP and integration tests |
| staging | Not created yet (the free plan allows two active projects) | Local stack + `npm run preview` instead | Testing before deploys |
| production | Supabase `our-little-world` in its own org, Mumbai | `https://our-little-world-em1.pages.dev` | The two real users |

Each environment has its own keys, configured in local `.env` files (git-ignored) and GitHub Actions secrets. Migrations are applied via `supabase db push`, never by hand in the dashboard.

## 8. The installable web app (PWA)

Both phones run the web build of the app, installed to the Home Screen. It isn't a separate project: all business logic is in `features/` hooks, all security is in the database, and only `services/*` have web-specific implementations.

**How it installs:** on Android, open the URL in Chrome → menu → *Install app* (Chrome may also offer it in a banner). On iPhone, open it in Safari → Share → *Add to Home Screen*. From then on it opens from its own icon, full-screen with no browser bar, like a native app. Updates arrive automatically when a new version is deployed.

**How it's built:**
- `npx expo export -p web` produces a static single-page app.
- `public/index.html` (viewport, Apple Home Screen tags, light/dark background), `public/manifest.webmanifest` (name, icons, `display: "standalone"`, theme colours) and the icons in `public/icons/`.
- `public/sw.js`, a small hand-written service worker, caches the **app shell and content-hashed static files only**. It ignores every request to another origin, so API responses and signed media URLs are never cached by it. Pages are network-first (updates arrive on the next open) with the cached shell as the offline fallback. It's registered only in production builds (`src/lib/web-app.web.ts`). Web Push handling is added to it in M5. We chose a hand-written worker over Workbox: it's about 70 lines, easy to audit, and needs no build plugin.
- `npm run build:web` exports the app and writes `dist/_headers` with the security headers (SECURITY.md §8a).
- `npm run build:web` also moves package fonts and images from `dist/assets/node_modules/` to `dist/assets/vendor/`: hosts skip folders named `node_modules` on upload, which left the live site without its fonts and icons the first time.
- Deployed to Cloudflare Pages (`npm run deploy:web`). There is no top-level `404.html`, so Pages serves `index.html` for unknown paths and deep links work without a rewrite rule.

**Android vs iPhone (same web app, different browsers):**

| Capability | Android (Chrome) | iPhone (Safari, Home Screen) |
| --- | --- | --- |
| Install | Menu → Install app | Share → Add to Home Screen |
| Push notifications | Web Push; permission from a tap | Web Push. Needs iOS 16.4+, only works once added to the Home Screen, permission must come from a tap (an "Enable notifications" button). Removing the icon unsubscribes. |
| Photos | File picker / camera via the system picker | Same; HEIC is converted to JPEG on re-encode |
| Image compression / metadata stripping | Canvas re-encode | Canvas re-encode |
| Voice recording *(v1.1)* | `MediaRecorder` | `MediaRecorder`; format to verify on iPhone before building |
| Share a link *into* the app from Instagram etc. *(v1.4)* | Possible with the Web Share Target API | **Not supported** by iPhone web apps. Paste the link instead (a "paste from clipboard" button makes this quick). |
| Haptics | Vibration API (basic) | No (degrades silently) |
| Offline reading | IndexedDB cache + service worker app shell | Same |
| Local data lifetime | Kept while installed | Kept while the app is used. Safari's 7-day storage cap doesn't apply to Home Screen apps; we also request persistent storage on launch. Worst case is a re-login, never data loss: all data lives in Supabase. |
| Updates | Automatic on next open | Automatic on next open |

**The URL is permanent.** The installed icon, its storage and its push subscription are tied to the site's origin. Changing the URL later means reinstalling the icon and signing in again, so the hosting URL is chosen before first install (see IMPLEMENTATION_PLAN.md decision D8).

## 8b. Native apps

The same codebase also ships as native Android and iOS apps (decision D10). There's no separate project: files ending in `.native.ts` / `.web.ts` cover the few platform differences (session storage, the install banner, service worker), and everything else is shared.

- **Builds** run on Expo's build service from `eas.json` profiles: `personal` (installable Android `.apk`), `preview` and `simulator-local` (iOS simulator), `production` (store builds, later). `android/` and `ios/` are generated at build time and git-ignored.
- **Config** comes from Expo environments (`production`, `preview`, `development`) holding only the public Supabase URL and publishable key. `app.config.ts` sets the app ids (`com.shireenaqeel.ourlittleworld`, with a suffix for non-production builds so they install side by side), the iPhone permission texts for photos and camera, and the Expo project id.
- **Versions:** the build number is kept by Expo and goes up on each `personal` or `production` build.
- **Why cloud builds:** this repo sits in a folder synced by iCloud Drive, which tags new files with attributes that Apple's code signing rejects, so local iOS builds fail there. Cloud builds avoid that and need no Android SDK locally.
- **iPhone:** installing on a real iPhone needs an Apple Developer account (TestFlight). Until then the iPhone uses the web app.

### Home-screen widget (Android)

- Built with `react-native-android-widget`, configured in `app.config.ts`. It shows how your partner is doing, their latest note or the state of today's question, and a days-together or days-until-you-meet counter. Tapping a part opens that screen through the `ourlittleworld://` scheme.
- `src/features/widget/snapshot.ts` builds the data (`fetchSnapshot`) and the wording (`widgetLines`). Both are plain TypeScript and unit-tested. `UsWidget.android.tsx` lays it out.
- **Updates:** the app redraws the widget shortly after any workspace, note or question query changes, and when it goes to the background (`useWidgetSync`). Android also wakes the widget's headless handler about every 30 minutes, which draws the cached snapshot (MMKV, `olw-widget`) and then tries a fresh fetch with the stored session.
- `index.js` is the entry point: it loads Expo Router and then registers the widget handler. The library throws on import if its native module is missing (Expo Go), so `native.android.tsx` only requires it after checking that the module exists. Web and iOS get no-op versions (`native.tsx`, `register.ts`).
- Signing out clears the widget, so your partner's details don't stay on the home screen.
- iPhone widgets would need a WidgetKit extension; `expo-widgets` is a candidate once there are iPhone builds.

## 9. Visual direction: our world

Decided 2026-12-07 (IMPLEMENTATION_PLAN.md D9). The app should feel like a small, cosy game for two, not a productivity app.

**The room is Home.** Home shows an illustrated isometric room drawn as vector graphics (`react-native-svg`). Each object is a doorway to a feature:

| Object | Opens |
| --- | --- |
| Fridge door | Lists: groceries, notes (M2) |
| Date deck on the table | Date ideas (M2 lists, later the date generator) |
| Letters on the doormat | Letters (M3) |
| Photo wall | Memories (M2) |
| Calendar | Calendar and countdowns (M2) |
| Chore board | Shared chores (M2 lists) |
| Little jar | Jar of Little Things (M3) |
| Plant | Our growing garden (later); it grows as we do things together |

Until a feature exists, its object says which milestone brings it.

**The interface around the room (2026-12-23).** The rest of the app takes its cues from the room, kept calm so the room stays the one bold thing on screen:

- Type: Baloo 2 for titles and headings, Figtree for text, Caveat only for handwritten things such as notes. All are open-licence fonts bundled with the app (`src/theme/fonts.ts`).
- Buttons are keys. A primary or secondary button sits on a 3 px edge in a deeper shade and sinks onto it when pressed. Text-only buttons stay flat.
- Cards have no outline and a soft shadow. Themes without shadows, and every theme in dark mode, use a hairline instead, because shadows don't show on a dark page.
- The daily cards on Home use soft tints of the theme's accents (`Card tone="pink" | "lavender" | "blue"`).
- List rows put their icon on a small tile washed in the theme's main colour. The interface uses line icons; emoji stay only inside things people write or send.

The key edges and the tints are worked out from each theme's palette (`src/theme/paint.ts`), not listed in every theme. So the six app themes keep their own colours, and a new theme gets them for free. A test checks that text, muted text and links stay readable on every tint, in both modes.

App themes and room themes are separate choices: one colours the interface, the other dresses the room.

**Home holds only daily things:** the room and check-in, today's question, little notes, our places (or the long-distance card), and what's coming up. The couple card, weekly recap, "Make your avatar" card, recovery code, app install and theme settings live in the Us tab.

**Avatars.** Each person designs a 2D avatar in the avatar studio. An avatar is a small JSON description (`profiles.avatar_look`): skin tone, face shape, hair style and colour, eyes, brows, mouth, facial hair, glasses, top and colour, accessory. The app draws it from layered vector parts, so there are no image files to host and it stays sharp at any size. The database checks every key and value against the allowed options (SECURITY.md), so a look can't carry markup or arbitrary data. Options are deliberately broad: a wide range of skin tones, hair textures (curls, coils, braids, buzz, long), facial hair and accessories, with nothing tied to a gender. Pronouns are optional free text.

**Mood weather.** Each person can set today's mood as weather (sunny, a bit cloudy, rainy, stormy, rainbow, sleepy). It's shown above their avatar and to their partner. A mood set on an earlier day is shown as unset (judged on the viewer's own calendar). The server stamps the time a mood was set, so a client can't backdate or extend one. Your partner's mood refreshes when Home reloads its data; live updates come with realtime later.

**Interaction rules.**
- Tapping the floor walks your avatar there. Tapping an object always opens that object, even when an avatar is standing in front of it: hit-testing checks objects first and avatars never capture taps.
- Hit-testing is done in plain functions on room coordinates (`src/features/world/geometry.ts`), not with per-shape touch handlers, so it behaves the same on every browser and is unit-tested.
- Every object is also reachable from a row of ordinary buttons under the room, for screen readers and keyboards.
- Walking and other motion is skipped when the phone asks for reduced motion.
- The room has a day and a night palette that follow the app's light/dark mode.
- Until a feature is built, its object opens a small card that says what will live there and, where one exists, links to the tab that holds it today.

**Rendered furniture (2026-12-21).** The walls, floor, rug and anything that changes during the day (the sky in the window, the evening wash, the lamp's glow, fairy lights and neon) are still drawn as vectors. The furniture and the things on the walls are pictures rendered in Blender and laid into the same SVG with `<Image>`:

- `tools/room-art/build_room.py` builds the furniture in Blender from simple shapes, in a space that matches `geometry.ts`: a floor point (u, v) sits at (u × S, −v × S, 0), heights use the drawing's own units, and the orthographic camera is set so every point lands exactly where `P(u, v)` puts it. The script checks this before rendering and stops if it's off.
- `tools/room-art/render.sh` exports `ROOM_THEMES`, runs Blender in the background (Cycles), and writes WebP images to `assets/room/` plus the index `src/features/world/room-art.ts` (generated; don't edit it).
- Each theme gets one full-frame picture of its furniture, rendered over invisible shadow-catching walls and floor so the shadows fall on the drawn room. Pieces that don't depend on the theme are rendered once: the lit lamp shade, and the plant as one small picture per leaf and per flower, so it can grow and bloom without a picture for every stage. Leaves are drawn back to front; furniture in front of them is cut out at render time.
- Because the art matches the geometry, tap areas, labels, walking and the screen-reader buttons are unchanged. A theme without rendered art falls back to the vector furniture.
- Re-render after changing a theme's colours, a furniture position in `geometry.ts` (and its copy at the top of the script), or a model. It takes a few minutes and needs Blender 4.2+ and `cwebp`.

**Room themes (2026-12-21).** Six themes (`src/features/world/room-themes.ts`): Playful, Cosy cottage, Pastel dream, City loft, Beach house and Monsoon. A theme is more than a palette: it picks the window (`classic`, `cottage`, `steel`, `porthole`, `shutters`), the rug's shape (`rect`, `cloud`, `oval`), the view outside (`sky`, `garden`, `city`, `sea`, `rain`) and its own pieces (`extras`, such as the cottage's beams and reading nook, the loft's record player, the beach house's surfboard, or Monsoon's chai set, marigold garland and lantern). Most pieces exist only in the rendered art; they're placed where nothing can be tapped or walked to (along the right wall under the calendar, high on the walls, on the table). The couple's theme is stored as a name in `couples.room_theme`, so adding a theme needs no migration.

**Small moving things.** Each theme has one: clouds drifting past (day), waves and a bobbing boat, rain on the glass, city windows switching on and off, twinkling fairy lights, a stuttering neon sign, a flickering lantern. Each moving piece runs its own ten-a-second timer (`useTick` in `RoomDrawing.tsx`) and only that piece redraws; the furniture image and the rest of the room don't. Home passes `animate` only when the phone isn't asking for reduced motion; the theme picker never animates.

**Avatars among the furniture (2026-12-21).** Avatars are drawn over the room picture, so anything that should stand in front of them is drawn again on top. Only two pieces can: the coffee table (with the date deck and anything on it) and the gym rack with its kettlebell. The other floor pieces are kept out of the walk area. `render.sh` cuts those two out of each theme's render (`front-table.webp`, `front-gym.webp`, about 8 KB each). They're rendered with the rest of the room still blocking and shadowing them, and with the floor and walls still bouncing light, so they match the room picture to within render noise. `src/features/world/walking.ts` has the rules:

- `walkPath` routes a walk round the blocked floor (via its corners) and steps down from or up onto the sofa. `freeSpot` moves a tap on the furniture to the floor beside it. The blocked floor (`OBSTACLES`) is the table, with extra room in front and to the left because a standing avatar is much taller than the table and would otherwise be drawn across its top; the gym rack; and a strip along the right wall under the calendar, where every theme puts its own floor pieces (plants, a pouf, a beanbag, a record crate, a surfboard, a reading nook). Those pieces exist only in the room picture, so an avatar among them would be drawn over them. One shared strip covers all six themes; a new theme's floor pieces have to stay inside it.
- Room labels are drawn on their own layer (`RoomTags`) above the avatars, so an avatar never hides one. A label an avatar is standing under (`tagsOver`, from a rough box round each avatar's body) fades to a third so the face shows through.
- `isBehind` decides, for an avatar at a floor point, whether a piece hides it: you're in front if you're past the piece's front or left face, otherwise behind it, if you overlap on screen at all. While walking, the avatar checks this as it moves and draws the pieces it's behind over itself, with the same time-of-day wash as the room (a tinted copy of the picture at the wash's strength).
- `restingSpot` says where each of you is when you haven't moved: in the evening you're both on the sofa; your partner waits by the fridge, waving, when they've left you a note you haven't read, and at the front door in long-distance mode. Tap the sofa to sit down; when you're both sitting, a heart floats over you. Your own spot is only on your phone and isn't shared.

A soft two-layer contact shadow sits under a standing avatar.

**Shaded avatars (2026-12-21).** The avatar is made of parts rendered in Blender and moved on a jointed 2D rig, so it looks like the room and can walk, sit and gesture like a person rather than slide about.

- `tools/avatar-art/build_parts.py` builds each part from simple shapes (heads and ears for the three face shapes, nine hairstyles, four tops with their sleeves and forearms, neck, hips, thighs, shins with shoes, knee caps, and the cap, headphones and flower) on the rig's 120 × 200 canvas, lit like the room. Each part is rendered in grey, not in a colour: once lit (`light`), once with no colour of its own so only the gloss shows (`shine`), and once per colour it has (skin, hair, top, bottom, shoe and a few fixed ones) as an anti-aliased mask. Hair in front of the face is rendered once per face shape, with that head hiding what would be behind it. Long hair, the afro, braids and the bob also have a back layer drawn behind the body.
- After rendering, light and shine are folded into one grey overlay per part, and every layer of an item goes into one WebP sheet in `assets/avatar/` (46 sheets, 800 KB, the largest 38 KB). `tools/avatar-art/render.sh` runs it all (Blender 4.2+ and `cwebp`, about seven minutes; `--only hair-bob` re-renders one item). It also writes the index `src/features/avatar/avatar-art.ts`, with each part's place, joint and layers and the light's brightness and colour. That file is generated; don't edit it.
- On the phone each colour layer is tinted with the look's colour (`Image` `tintColor`), and the overlay goes on top. `litColour` in `art.ts` brightens a colour the way the renders were lit, so a tinted part matches the same part rendered in that colour to within a few levels. That's why one grey set covers every skin tone, hair colour and top colour, and adding a colour needs no new art.
- `ShadedAvatar` builds the rig from nested views. Each joint is a zero-size view at the joint, so turning it turns the limb round that point. Joint angles are `Animated` values set every frame from one `requestAnimationFrame` loop (`useAvatarLoop`), so moving doesn't render React again. Only changes to what's drawn do: the far arm going behind the body when turned, knee caps when sitting, the far ear, and the face, which is still vector (`AvatarFace`) so expressions and blinks are cheap. Facing left is the same avatar mirrored.
- `src/features/avatar/rig.ts` holds the movement as plain functions: the pose (turn, lean, arm and leg angles, sitting, expression), `Motion` (moves made of timed keys with easing, a walk cycle blended in and out, breathing, blinking), and `rigFrame`, which turns a pose into joint values. `moments.ts` has the things the two of you do: hugs, nose boops, holding hands, a cheek kiss and a high five when you stand close; head on shoulder, an arm round, swinging feet and a sleepy cuddle on the sofa; a stretch or a little dance on your own. Every 7 to 13 seconds Home picks one if you're both free (`pickMoment`), stretches the steps toward each other to fit the gap, and floats hearts, stars or notes over you (`Sparkles`). Walking off ends it. Your partner waves at you when the room opens.
- The rig stands its feet (or, sitting, its seat) on the ground point. The hop onto the sofa is the sitting-down move, so nobody stands on the cushions.
- With reduced motion turned on there's no loop: avatars take their resting pose, sitting or waving, and nothing plays. The loop also stops while Home isn't the screen on show.
- Outfits are downloaded when they're worn (`src/features/avatar/packs.ts`). The app ships only a half-size preview of each item in `assets/avatar/` (384 KB for all 46 items, against 804 KB at full size), which is enough for the maker's thumbnails and shows an avatar straight away, offline too. When an avatar is shown full size (in the room or the maker's preview), the full sheets for that look are fetched once from the web app (`public/avatar-packs/<item>.<hash>.webp`). The preview is swapped for the full sheet when it arrives. On a phone, sheets are saved in the app's documents folder and sheets from older versions are deleted. On the web they stay in the browser cache, and the service worker keeps them for offline use. The content hash in each name means a re-rendered item is a new file, so a cache can never serve a stale one. Picking a new hairstyle in the maker fetches just that hairstyle. Phone builds learn the site's address from `EXPO_PUBLIC_SITE_URL` (set in `eas.json`); without it they show previews only.


**Performance.** The room is one SVG with a few hundred simple shapes and no filters or blend modes, plus one WebP of the furniture (around 200 KB at twice the room's size) and a handful of small leaf pictures, which keeps it smooth on older Android phones. Avatars animate with transforms only, using React Native's built-in `Animated`, so the room adds no animation library. Each avatar is about 18 parts of two or three layers; the sheets are small and shared by every part of an item.

