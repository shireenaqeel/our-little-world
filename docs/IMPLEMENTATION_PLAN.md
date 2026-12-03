# Implementation Plan

Status: **Phase 0 complete, awaiting approval.** Nothing in Phase 1+ starts until the open decisions below are answered.

Related: [ARCHITECTURE](ARCHITECTURE.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) · [SECURITY](SECURITY.md) · [API_INTEGRATIONS](API_INTEGRATIONS.md) · [DEVLOG](DEVLOG.md)

## 1. Initial release scope (v1.0)

**Platforms:** a native **Android app** (APK) and an **installable web app for iPhone** (added to the Home Screen from Safari), both from the same codebase. There's no App Store, TestFlight or Apple Developer account. See ARCHITECTURE.md §8 for what differs on iPhone.

v1.0 is the smallest release that meets the definition of done: two people can, on a real Android phone and a real iPhone:

1. Create individual accounts (email + password, confirmed).
2. Create / join one private workspace via a one-time invite.
3. Upload and view shared photos (albums, captions, dates, tags, favourites, search, timeline, Memory of the Day, On This Day).
4. Publish daily updates (mood, highlight, photo; private or shared) and react to the partner's.
5. Create collaborative lists (default categories + custom), assign, prioritise, complete, archive.
6. Schedule shared calendar events (month/week/agenda, invite + RSVP, reminders, timezone display).
7. Create countdowns (pinned on Home).
8. Write digital letters: standard, Open When, scheduled unlock, appreciation notes.
9. Save inspiration URLs with previews and fallbacks; convert to an event or list item.
10. Send and receive digital bouquets.
11. Answer the daily question, with reveal-after-both-answer and history.
12. Receive push notifications (with preferences and quiet hours) that deep-link into the app.
13. Browse, preview, apply and favourite the initial themes in the Theme Store.
14. See the workspace theme change on both phones.

Also in v1.0: gratitude exchange, Jar of Little Things, the Home dashboard, light/dark mode, data export, account deletion.

**Not in v1.0** (planned for later, §4): map, video and voice memories, audio letters, surprise boxes, scratch cards, postcards, gift boxes, time capsules, predictions, garden, museum, scrapbook pages, yearbook / annual recap, rituals, challenges, reading and fandom corners, soundtrack, decision wheel, date generators, custom theme builder, remaining themes, calendar sync, share-sheet extension, biometric lock, web companion.

The tables for later features are designed now (DATABASE_SCHEMA.md) so they slot in without reworking v1.0.

## 2. Feature dependency map

```mermaid
flowchart TD
  F[Foundation<br/>Expo, TS, CI, Supabase client] --> DS[Design system + ThemeProvider + default theme]
  F --> AUTH[Auth + profiles]
  AUTH --> WS[Workspace + invitations]
  WS --> RLS[RLS helpers + storage policies]
  RLS --> UP[Upload pipeline<br/>compress, strip EXIF, signed URLs]

  UP --> MEM[Memories]
  RLS --> UPD[Daily updates]
  UP --> UPD
  RLS --> LIST[Lists]
  RLS --> CAL[Calendar]
  CAL --> CD[Countdowns]
  RLS --> LET[Letters + time-lock pattern]
  LET --> BOU[Bouquets]
  LET --> GRAT[Gratitude exchange]
  RLS --> Q[Daily questions]
  RLS --> JAR[Jar of Little Things]
  RLS --> INS[Inspiration board]
  INS --> LP[link-preview function]
  INS -.convert.-> CAL
  INS -.convert.-> LIST

  MEM & UPD & LIST & CAL & CD & LET & Q --> HOME[Home dashboard]
  F --> PWA[Web build + PWA shell + hosting]
  PWA --> NOTIF
  WS --> NOTIF[Push notifications + cron<br/>Expo + Web Push]
  NOTIF --> LET & CAL & Q & UPD
  DS --> TS[Theme Store v1]
  WS --> TS

  LET --> CAP[Time capsules / predictions / surprise boxes]
  UP --> AUD[Voice memories, audio letters]
  MEM --> SCR[Scrapbook, museum, yearbook, recap]
  RLS --> MAP[Shared map]
  LIST & MEM & CAP --> GARDEN[Growing garden]
  TS --> THEMED[Themed date generator, custom theme]
```

## 3. Milestones to v1.0

Each milestone ends with: app runs on a real device, tests pass, RLS tests pass, docs + DEVLOG updated, and a summary of done/remaining. A feature counts as done only when its backend, frontend, permissions and tests all work.

| # | Milestone | Covers (requirement phase) | Size |
| --- | --- | --- | --- |
| M1 | Foundation | Phase 1 | L |
| M2 | Core shared features | Phase 2 | XL |
| M3 | Letters, bouquets, questions | Phase 3 (part) | L |
| M4 | Inspiration board | Phase 4 (part) | M |
| M5 | Notifications | Phase 7 (part, pulled forward) | M |
| M6 | Theme Store v1 | Phase 6 (part, pulled forward) | L |
| M7 | Hardening and release | Phase 8 | L |

Sizes are relative effort (S < M < L < XL), not calendar promises.

### M1: Foundation
- [x] Expo app (SDK 58), TypeScript strict, Expo Router with `src/app`, ESLint + Prettier
- [ ] `app.config.ts` ✅ + `eas.json` (development / preview / production profiles), Android dev client build: *needs an Expo account*
- [x] Web target: `expo export -p web` (single-page output), manifest, app icons + Apple touch icon, service worker (app shell only)
- [ ] Cloudflare Pages project, `_headers` with CSP and security headers (SECURITY.md §8a) ✅ generated at build, deploy from GitHub Actions (staging preview URL): *needs a Cloudflare account and a staging Supabase project*
- [x] Platform service split (`*.native.ts` / `*.web.ts`) for session storage (image processing uses `expo-image-manipulator`, which has its own web implementation)
- [x] GitHub Actions: typecheck, lint, unit tests, gitleaks, `supabase db lint`, pgTAP, integration check, web build, header check on the build output (check against the deployed preview comes with hosting)
- [x] Supabase local setup, migrations 0001–0004, generated types
- [x] Encrypted session storage adapter (Android); browser storage on web (SECURITY.md §5)
- [x] Design system: tokens, typography, spacing, Button, Card, Input, EmptyState, ErrorState, Skeleton, Toast, Screen, Avatar, ListRow, themed TabBar (Modal/Sheet moves to M2, where the first one is needed)
- [x] ThemeProvider + Classic Scrapbook theme (light + dark), theme registry
- [x] Sign up / sign in / confirm email / reset password (6-digit email codes), with the sign-up email allowlist hook
- [x] Profile setup (name, photo, timezone auto-detected and editable)
- [x] Create workspace / invite (code, shared through the system share sheet) / join / leave
- [x] Tab navigation shell with empty states
- [x] pgTAP: membership cap, invite expiry/reuse, cross-couple isolation (35 tests)
- **Exit:** a test account on the Android dev build and a test account in the iPhone Home Screen web app pair with each other; a third account can't join; a non-allowlisted email can't sign up; security headers verified on the deployed site.

### M2: Core shared features
- [ ] Upload pipeline (picker/camera → resize → strip EXIF → upload → signed URL cache), native and web variants, tested with iPhone photos (HEIC → JPEG)
- [ ] Memories: library grid, detail, albums, captions, dates, tags, favourites, search, filters, timeline, pagination
- [ ] Memory of the Day, On This Day, Random Memory
- [ ] Milestones + Relationship Timeline
- [ ] Daily updates: compose, private/shared, reactions, history
- [ ] Lists: default lists on workspace creation, custom lists, items (owner, due date, priority, notes, photo), complete, archive, random pick
- [ ] Calendar: month / week / agenda views, create/edit/delete, partner invite + RSVP, reminders, event kinds, timezone labels, post-event reflections
- [ ] Countdowns + Home pinning
- [ ] Home dashboard v1 (all of the above + quick actions)
- [ ] Realtime sync → query invalidation
- [ ] Offline read cache
- **Exit:** every item above syncs between the Android app and the iPhone web app; private items verified invisible to the partner.

### M3: Letters, bouquets, questions
- [ ] Letters: compose, Open When categories, scheduled unlock, appreciation notes, envelope styles, open animation, mark opened
- [ ] Bouquets: original flower set, arrange, send, optional reveal time
- [ ] Daily questions: seeded bank (all categories), today's question, answer, reveal-after-both, history, favourites, random question, add own questions
- [ ] Gratitude exchange (reveal on both submitted / on date)
- [ ] Jar of Little Things
- [ ] pgTAP: locked content inaccessible early via API; answer reveal rule
- **Exit:** a scheduled letter is unreadable by direct API call until its time, then readable.

### M4: Inspiration board
- [ ] Collections, save URL, title/description/notes/category/tags/status, reference photo
- [ ] `link-preview` Edge Function with YouTube, Spotify, Meta oEmbed and SSRF-guarded Open Graph adapters + fallback card
- [ ] "Paste link" button (clipboard read on tap), the main way to save links on iPhone
- [ ] Convert to calendar event / list item
- **Exit:** previews work for each provider; private/broken links show the fallback.

### M5: Notifications
- [ ] Android: push permission flow, Expo token registration
- [ ] iPhone web app: "Enable notifications" button (tap-initiated), Web Push subscription via service worker, VAPID keys, notification tap → route
- [ ] Device management (both channels), auto-disable dead tokens/endpoints
- [ ] `send-notifications` Edge Function with Expo and Web Push channel adapters + `pg_cron` schedule; idempotent logs; receipts
- [ ] Triggers for: new shared update, new letter, letter unlocked, event reminder, countdown, daily question, list item assigned/completed, new memory
- [ ] Preferences per module, quiet hours (timezone-aware), notification history screen
- [ ] Deep links from notifications
- **Exit:** each notification type delivered to the Android phone and to the iPhone Home Screen web app, respects quiet hours, opens the right screen.

### M6: Theme Store v1
- [ ] Theme Store catalogue + full-screen preview (sample dashboard rendered in the theme)
- [ ] Apply to workspace (syncs to partner live), personal override, restore default, favourites
- [ ] Initial theme set (see decision D1), each with light + dark, original assets, WCAG AA contrast checked by a unit test
- [ ] Themes work offline (bundled)
- [ ] Theme rendering snapshot tests; theme persistence tests
- **Exit:** applying a theme on one phone changes the other within seconds; every theme passes contrast tests.

### M7: Hardening and release
- [ ] Security review against SECURITY.md (every threat → test or documented acceptance)
- [ ] Data export + account deletion flows
- [ ] Accessibility pass (labels, dynamic type, contrast, touch targets)
- [ ] Performance pass (image sizes, list virtualisation, startup)
- [ ] E2E: Maestro flows on Android; Playwright flows against the web build (WebKit engine) for the iPhone app
- [ ] Production Supabase project, migrations pushed, cron enabled, SMTP configured, public sign-up switched off after both accounts exist
- [ ] EAS production APK (or Play internal testing) + production web deploy on the final URL
- [ ] `docs/RELEASE.md`: deployment + rollback for both targets, plus install guides ("Install on Android" / "Add to iPhone Home Screen")
- **Exit:** v1.0 installed on the real Android phone (APK) and the real iPhone (Home Screen) from production builds.

## 4. After v1.0

| Release | Contents |
| --- | --- |
| v1.1 | Shared map, video memories, voice memories, audio letters, surprise boxes, scratch cards, postcards, gift boxes, decision wheel, date night generator |
| v1.2 | Time capsules, future predictions, Little Museum, growing garden, rituals, shared challenges |
| v1.3 | Reading Corner, Fandom Corner, Our Soundtrack, scrapbook pages, yearbook, annual recap, themed date generator, remaining themes, custom theme builder, user-uploaded theme art |
| v1.4 | Android share-sheet target, Google Calendar sync, ICS feed for iPhone Calendar, app lock (biometric on Android, passkey on web), dashboard widget reordering, desktop-friendly layouts for the web app |

## 5. Costs

| Item | Cost | Needed when |
| --- | --- | --- |
| Supabase (Free) | $0 | M1 onwards. Fine while storage < 1 GB and the app is used at least weekly |
| Supabase Pro | $25/month (+ usage beyond quotas) | When photo storage approaches 1 GB, or before relying on daily backups |
| Expo / EAS (Free) | $0 | Android builds only; limited low-priority builds per month is plenty. Starter is $19/mo if faster builds are wanted |
| Cloudflare Pages | $0 | Hosts the iPhone web app |
| Apple Developer Program | **$0, not needed** | The iPhone uses the web app |
| Google Play Console | $25 one-time (optional) | Only if using Play internal testing instead of APK sideloading |
| Domain | ~$10–15/year | Needed for the auth email sender (M7); also gives the web app a permanent, nicer URL (D8) |
| SMTP provider | $0 (free tier) | Before M7 |
| Web Push, oEmbed, Expo push, FCM, GitHub private repo + Actions | $0 at this scale | n/a |

**Realistic total:** ~$10–15/year to start (domain only), rising to ~$310/year once Supabase Pro is needed. **Absolute minimum:** $0 (free hosting subdomain, Supabase Free, and a free email sender address if the SMTP provider allows it).

Quotas worth watching: Supabase storage/egress (media), EAS free build count, GitHub Actions minutes for private repos.

## 6. Assumptions

- Exactly two users, English-only UI at launch, one workspace per user.
- One partner uses a recent Android phone (supported by the chosen Expo SDK); the other uses an iPhone on iOS 16.4 or later (needed for web-app push notifications).
- The iPhone uses Safari to install the web app (Home Screen web apps behave best when added from Safari).
- Android builds happen in EAS cloud, so no local Android Studio is strictly required. Xcode isn't needed at all.
- No payments, subscriptions, ads or analytics in v1.0.
- Supabase region: closest to where the two users live (to confirm).
- Fan-inspired themes use **original** art, palettes and typography and are **named without trademarks** in the app (e.g. "Spellbound Library" rather than the franchise name). The franchise names stay as internal design references only.

## 7. Blockers (need the owner)

| Blocker | Blocks | Action |
| --- | --- | --- |
| Supabase staging project | M1 backend on devices (local dev works without it) | Create project, put URL + publishable key in local `.env` |
| Expo account | First Android dev build | Create account, run `eas login` locally |
| Cloudflare account | Deploying the web app for the iPhone (M1) | Create account; I'll walk through creating a scoped deploy token and adding it as a GitHub Actions secret |
| Firebase project (FCM) | Android push (M5) | Create project, upload service account to EAS |
| Google Maps Android key | Map (v1.1) | Not needed for v1.0 |
| Domain + SMTP | Production auth emails (M7) | Pick a provider and domain |

## 8. Decisions needed before M1

| # | Decision | Proposal |
| --- | --- | --- |
| D1 | Initial theme set for v1.0 | Classic Scrapbook (default), Dreamy Pastel, Minimal Editorial, Bookish, plus **one** fan-inspired theme of your choice (Courtside / Spellbound Library / Constellation Reader / Meadow & Sky). The others come in v1.3. |
| D2 | Shared content when an account is deleted | Keep shared content for the partner, delete private content, with an "also delete what I shared" option (SECURITY.md §7). |
| D3 | Who can delete shared items | Both partners, with confirmation + undo toast. |
| D4 | Platforms | **Decided:** native Android app + installable web app on iPhone. No Apple Developer account. |
| D5 | Video in v1.0 | Photos only in v1.0; short videos (≤ 60 s) in v1.1. |
| D6 | App identity | Display name "Our Little World"; Android package ID such as `com.<yourname>.ourlittleworld` (permanent once installed/published). |
| D7 | Supabase region | Nearest to both of you. (Also tells us whether EU-specific iPhone web-app rules need checking.) |
| D8 | Web app URL | Either a free `*.pages.dev` address now, or a custom domain (~$10–15/yr, also used for auth emails). Must be settled **before** the iPhone installs the app, because changing it later means reinstalling the icon and re-enabling notifications. Recommended: buy the domain up front. |

## 9. Working agreement

- One milestone at a time, on a `phase-N/<topic>` branch, merged into `main` after its exit criteria pass.
- Schema changes only through migrations, with RLS and pgTAP tests in the same PR.
- DEVLOG updated every session; the other docs updated alongside the code they describe.
