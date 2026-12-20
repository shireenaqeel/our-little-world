# Implementation Plan

Status (2026-12-20): **M1 to M6 are live, apart from the unticked items under each. M7 (hardening and release) hasn't started. Of the extra features asked for on 2026-12-18 and 19 ("Next" below), everything is live except the avatar expansion and the unticked items.** The visual direction changed on 2026-12-07; see decision D9.

Related: [ARCHITECTURE](ARCHITECTURE.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) · [SECURITY](SECURITY.md) · [API_INTEGRATIONS](API_INTEGRATIONS.md) · [DEVLOG](DEVLOG.md)

## 1. Initial release scope (v1.0)

**Platforms:** one **installable web app** for both phones: added to the Home Screen from Chrome on Android and from Safari on iPhone. Opening the icon opens the app full-screen at its web address. There's no app store, APK, TestFlight, Apple Developer account or Play Console. The code is Expo/React Native, so a native app remains possible later without a rewrite. See ARCHITECTURE.md §8.

v1.0 is the smallest release that meets the definition of done: two people can, each with the web app installed on their own phone (one Android, one iPhone):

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
| M1.5 | Our world: avatars and the room | Design direction (D9) | M |
| M2 | Core shared features | Phase 2 | XL |
| M3 | Letters, bouquets, questions | Phase 3 (part) | L |
| M4 | Inspiration board | Phase 4 (part) | M |
| M5 | Notifications | Phase 7 (part, pulled forward) | M |
| M6 | Theme Store v1 | Phase 6 (part, pulled forward) | L |
| M7 | Hardening and release | Phase 8 | L |

Sizes are relative effort (S < M < L < XL), not calendar promises.

### M1: Foundation
- [x] Expo app (SDK 58), TypeScript strict, Expo Router with `src/app`, ESLint + Prettier
- [x] ~~`eas.json` and Android dev client build~~: dropped, the app ships only as a web app (D4)
- [x] Web target: `expo export -p web` (single-page output), manifest, app icons + Apple touch icon, service worker (app shell only)
- [x] Cloudflare Pages project (`our-little-world-em1.pages.dev`), `_headers` with CSP and security headers verified on the live site, deploy with `npm run deploy:web` (deploying from GitHub Actions comes later)
- [x] Platform service split (`*.native.ts` / `*.web.ts`) for session storage, kept so a native app stays possible
- [x] GitHub Actions: typecheck, lint, unit tests, gitleaks, `supabase db lint`, pgTAP, integration check, web build, header check on the build output (check against the deployed preview comes with hosting)
- [x] Supabase local setup, migrations 0001–0004, generated types
- [x] Session storage: browser storage on web (SECURITY.md §5); the encrypted native adapter is kept for a possible native app
- [x] Design system: tokens, typography, spacing, Button, Card, Input, EmptyState, ErrorState, Skeleton, Toast, Screen, Avatar, ListRow, themed TabBar (Modal/Sheet moves to M2, where the first one is needed)
- [x] ThemeProvider + Classic Scrapbook theme (light + dark), theme registry
- [x] Sign up / sign in / confirm email / reset password (6-digit email codes), with the sign-up email allowlist hook (switched off on 2026-12-12: sign-up is now open to any email)
- [x] Show/hide password button; recovery codes for getting back in without email (offered during onboarding, managed in Settings)
- [x] Profile setup (name, photo, timezone auto-detected and editable)
- [x] Create workspace / invite (code, shared through the system share sheet) / join / leave
- [x] Tab navigation shell with empty states
- [x] pgTAP: membership cap, invite expiry/reuse, cross-couple isolation (35 tests); recovery codes (22 tests)
- **Exit:** two test accounts, one in the web app installed on an Android phone and one installed on an iPhone, pair with each other; a third account can't join; a non-allowlisted email can't sign up; security headers verified on the deployed site.

### M1.5: Our world (avatars and the room)
- [x] Avatar look stored on the profile (validated server-side), pronouns (optional), daily mood as weather (20 pgTAP tests)
- [x] Avatar drawing: layered vector parts (skin tones, face shapes, hair styles and colours, eyes, brows, mouths, facial hair, glasses, tops, accessories)
- [x] Avatar studio: edit your own look, random look, pronouns (Us → Your avatar, Settings → Your avatar)
- [x] Home becomes the room: isometric illustration, both avatars, tap the floor to walk, objects open their features (or say which milestone brings them), day and night versions
- [x] Mood weather: set yours, see your partner's on their avatar
- [x] Objects take priority over avatars when tapped, so an avatar never blocks one
- [x] Accessible fallback: every object is also a plain button; reduced motion respected
- **Exit:** both avatars show in the room on both phones; a look or mood set on one phone shows on the other after refresh; a malformed look is rejected by the database.

### M2: Core shared features
- [x] Upload pipeline (picker/camera → resize to 2048px + 480px thumbnail → re-encode as JPEG, which drops EXIF → upload → signed URLs, signed in batches). Videos: MP4/MOV, up to a minute and 50 MB. Still to check with real photos from both phones (iPhone HEIC → JPEG)
- [x] Memories: library grid, detail, albums, captions, dates, tags, favourites, search, filters (favourites, keepsakes, year, tag), by-month view, pagination, private memories
- [x] Memory of the Day, On This Day, Random Memory
- [x] Milestones + Relationship Timeline
- [ ] Daily updates: compose, private/shared, reactions, history
- [x] Lists: default lists on workspace creation (and added to existing workspaces), custom lists, items (owner, due date, priority, notes, photo), complete, archive, random pick
- [x] Calendar: month / week / agenda views, create/edit/delete, partner invite + RSVP, reminders (saved now, delivered with notifications), event kinds, repeats, timezone labels, post-event reflections
- [x] Countdowns + Home pinning (Home shows a "Coming up" summary)
- [ ] Home dashboard v1 (all of the above + quick actions)
- [ ] Realtime sync → query invalidation
- [ ] Offline read cache
- **Exit:** every item above syncs between the two installed web apps; private items verified invisible to the partner.

### M3: Letters, bouquets, questions
- [x] Letters: compose, Open When categories, scheduled unlock, appreciation notes, envelope styles, open screen, mark opened
- [ ] Bouquets: original flower set, arrange, send, optional reveal time
- [ ] Daily questions: seeded bank (all categories), today's question, answer, reveal-after-both, history, favourites, random question, add own questions
- [x] Gratitude exchange (reveal on both submitted / on date)
- [x] Jar of Little Things
- [x] pgTAP: locked content inaccessible early via API (letters, gratitude, jar); answer reveal rule comes with daily questions
- **Exit:** a scheduled letter is unreadable by direct API call until its time, then readable.

### M4: Inspiration board
- [x] Collections, save URL, title/description/notes/category/tags/status, reference photo
- [x] `link-preview` Edge Function with YouTube, Spotify, Meta oEmbed (only when a token is configured) and SSRF-guarded Open Graph adapters + fallback card
- [x] "Paste link" button (clipboard read on tap), the main way to save links on iPhone
- [x] Convert to calendar event / list item
- **Exit:** previews work for each provider; private/broken links show the fallback.

### M5: Notifications
- [x] "Turn on notifications" button (tap-initiated, required on iPhone), Web Push subscription, VAPID keys, notification tap → route. Expo push for the Android and iPhone apps.
- [x] Device list with remove; dead subscriptions are deleted by the sender
- [x] `send-notifications` Edge Function (Web Push + Expo push) + `pg_cron` every minute; idempotent queue; retries up to 5 times
- [x] Triggers for: new letter, letter unlocked, event invite, event reminder, countdown day, list item given to you, new shared memory, gratitude turn/open (daily question and shared updates come with those features)
- [x] Preferences per area, quiet hours in your own time zone, notification history screen with an unread bell on Home
- [x] Deep links from notifications
- [ ] Delivery checked on both real phones (needs the hosted deploy; Expo push also needs FCM and APNs credentials)
- **Exit:** each notification type delivered to both installed web apps (Android Chrome and iPhone Home Screen), respects quiet hours, opens the right screen.

### M6: Theme Store v1
- [x] Theme Store catalogue + full-screen preview (sample dashboard rendered in the theme)
- [x] Apply to workspace (reaches the partner within ~15 s by polling), personal override, restore shared, favourites
- [x] Initial theme set: Classic Scrapbook, Sunny Picnic, Midnight Letters, Seaside Postcard, Lavender Fields, Greenhouse; light + dark, WCAG AA contrast checked by a unit test
- [x] Themes work offline (bundled)
- [x] Theme persistence tests (pgTAP); rendering checked in the browser
- **Exit:** applying a theme on one phone changes the other within seconds; every theme passes contrast tests.

### M7: Hardening and release
- [ ] Security review against SECURITY.md (every threat → test or documented acceptance)
- [ ] Data export + account deletion flows
- [ ] Accessibility pass (labels, dynamic type, contrast, touch targets)
- [ ] Performance pass (image sizes, list virtualisation, startup)
- [ ] E2E: Playwright flows against the web build in Chromium (Android) and WebKit (iPhone)
- [ ] Production Supabase project, migrations pushed, cron enabled, SMTP configured, public sign-up switched off after both accounts exist
- [ ] Production web deploy on the final URL
- [ ] `docs/RELEASE.md`: deployment + rollback, plus install guides ("Install on Android" from Chrome / "Add to iPhone Home Screen" from Safari)
- **Exit:** v1.0 installed from the production URL on both real phones.

### Added: Gym tracker
Requested during M7; not in the original scope.
- [x] Shared exercise list (machines, free weights, cable, bodyweight, cardio) with machine settings
- [x] Workouts for either partner, logged set by set, saved as you type; "last time" numbers with one-tap copy
- [x] Progress per exercise and person: chart of the best weight per session, heaviest, estimated 1-rep max, most reps, personal-best markers
- [x] kg or lb per person
- [x] Built-in list of about 125 exercises, searchable and filtered by muscle and equipment, alongside your own
- [x] Progression coach (double progression on each exercise's rep range), new-best celebration, rest timer
- [x] Routines (start in one tap, or save a workout as one), weekly sets per muscle and volume, a gym corner in the room with a shared streak flame
- **Exit:** both partners can log a workout and see each other's progress on web, Android and iPhone.

### Next (asked for on 2026-12-18), in this order
1. Gym upgrade (above).
2. Little notes through the day: one-tap "thinking of you", short notes, quick statuses and photos on the fridge, with reactions and no chat. Covers the daily updates in M3.
   - [x] Notes with quick picks, "surprise later today" at a random time, push notification, reactions, an envelope over your partner in the room, and a notes card on Home
   - [ ] Photos on notes
3. Long-distance mode: a split room lit for each local time and weather, both clocks, best time to call, "next time we meet" countdown, distance from a city set once (no location tracking), send a hug.
   - [x] A "Miles apart" card on Home: a sky for each of you by local time (sun, moon, stars) with clocks and weather, distance, time difference, the next window you're both awake, a countdown, and "Send a hug"; settings with a city picker that also sets your time zone
   - [ ] The room itself split and lit per time zone
   - [x] Our places: a saved call link, watch-together room and Spotify Jam / playlist; one tap opens it and pings your partner. Home suggests long-distance mode when you're in different time zones
   - [ ] Spotify "now playing" for each of you (needs a Spotify developer app)
4. Avatar expansion: many more hairstyles, separate tops, bottoms, shoes and jackets, outfit sets, headwear, accessories and body shapes; original art, previewed for approval first.
4b. Room themes and a nicer room (asked for on 2026-12-19):
   - [x] Five themes for the shared room (Playful, Cosy cottage, Pastel dream, City loft, Beach house): walls, wallpaper, floor, furniture, window view and decorations; picked from previews in Settings → Room theme or the 🎨 button on the room
   - [x] Lighting from your local time (morning, day, evening, night) with the lamp, fairy lights and neon coming on; furniture shadows, skirting and wall shading
4c. How are you doing? (asked for on 2026-12-19):
   - [x] Check-in with how you feel, your energy, what you're up to and a short line; shown on Home and over your avatar; a rough day nudges your partner, who can send a hug or a cheer from the same screen
4d. Date ideas (asked for on 2026-12-19):
   - [x] 142 built-in date ideas tagged long distance / at home / out, cost, length and vibe; a kaleidoscope to spin for one; private yes/no answers, with matches when you both say yes, and "Plan it" to turn one into an event
4e. Grow together (asked for on 2026-12-19):
   - [x] Question of the day (95 questions): your partner's answer unlocks once you've answered; streaks; past answers
   - [x] Shared goals (daily or a few times a week) with a tick for each of you, streaks and 16 suggestions
   - [x] The room's plant grows leaves, then flowers, from things you do together; the gym stays as "My training"
4f. Home-screen widget (asked for on 2026-12-19):
   - [x] Android widget: partner's check-in, latest note or today's question, days together or until you meet, question streak; refreshes from the app and every 30 minutes; "Add the home-screen widget" in the Us tab
4g. Weekly recap (asked for on 2026-12-19):
   - [x] "Your week together" card: headline, cover photo, week in weather, top stats, date matches; past weeks; share as a picture on phones; a moment from the week (kept off the picture); Sunday 6pm notification; Home card Sunday evening to Tuesday
5. Then: recommendations for each other with a taste match, swipe-to-match on films, wishlists with secret claiming, weekly co-op challenges and "on this day" memories. (Date matching, the growing room, the weekly recap and the widget shipped as 4d to 4g.)

## 4. After v1.0

| Release | Contents |
| --- | --- |
| v1.1 | Shared map, video memories, voice memories, audio letters, surprise boxes, scratch cards, postcards, gift boxes, decision wheel, date night generator |
| v1.2 | Time capsules, future predictions, Little Museum, growing garden, rituals, shared challenges |
| v1.3 | Reading Corner, Fandom Corner, Our Soundtrack, scrapbook pages, yearbook, annual recap, themed date generator, remaining themes, custom theme builder, user-uploaded theme art |
| v1.4 | share target on Android (Web Share Target API), Google Calendar sync, ICS feed for iPhone Calendar, app lock (passkey), dashboard widget reordering, desktop-friendly layouts for the web app |

## 5. Costs

| Item | Cost | Needed when |
| --- | --- | --- |
| Supabase (Free) | $0 | M1 onwards. Fine while storage < 1 GB and the app is used at least weekly |
| Supabase Pro | $25/month (+ usage beyond quotas) | When photo storage approaches 1 GB, or before relying on daily backups |
| Cloudflare Pages | $0 | Hosts the web app for both phones |
| Apple Developer Program / Google Play Console | **$0, not needed** | Both phones use the web app |
| Domain | ~$10–15/year | Needed for the auth email sender (M7); also gives the web app a permanent, nicer URL (D8) |
| SMTP provider | $0 (free tier) | Before M7 |
| Web Push, oEmbed, GitHub private repo + Actions | $0 at this scale | n/a |

**Realistic total:** ~$10–15/year to start (domain only), rising to ~$310/year once Supabase Pro is needed. **Absolute minimum:** $0 (free hosting subdomain, Supabase Free, and a free email sender address if the SMTP provider allows it).

Quotas worth watching: Supabase storage/egress (media), GitHub Actions minutes for private repos.

## 6. Assumptions

- Exactly two users, English-only UI at launch, one workspace per user.
- One partner uses a recent Android phone with Chrome; the other uses an iPhone on iOS 16.4 or later (needed for web-app push notifications).
- Android installs from Chrome (menu → *Install app*); the iPhone installs from Safari (Share → *Add to Home Screen*).
- No Android Studio, Xcode or build service is needed: the web app is built in CI and on this machine.
- No payments, subscriptions, ads or analytics in v1.0.
- Supabase region: closest to where the two users live (to confirm).
- Fan-inspired themes use **original** art, palettes and typography and are **named without trademarks** in the app (e.g. "Spellbound Library" rather than the franchise name). The franchise names stay as internal design references only.

## 7. Blockers (need the owner)

| Blocker | Blocks | Status / action |
| --- | --- | --- |
| Supabase project | Deploying the web app (M1) | **Done** (2026-12-03): project `our-little-world`, Mumbai |
| Cloudflare account | Deploying the web app (M1) | **Done** (2026-12-03): `our-little-world-em1.pages.dev`. A scoped deploy token for GitHub Actions is still to add. |
| Auth emails (SMTP) | Sign-up and reset codes reaching real inboxes | Gmail SMTP via `scripts/setup-email.sh`. The first app password was refused; needs a re-run and a test sign-up to confirm codes arrive. |
| Domain | Nicer address, own email sender (M7, optional) | Not needed while `*.pages.dev` and Gmail work |

## 8. Decisions needed before M1

| # | Decision | Proposal |
| --- | --- | --- |
| D1 | Initial theme set for v1.0 | Classic Scrapbook (default), Dreamy Pastel, Minimal Editorial, Bookish, plus **one** fan-inspired theme of your choice (Courtside / Spellbound Library / Constellation Reader / Meadow & Sky). The others come in v1.3. |
| D2 | Shared content when an account is deleted | Keep shared content for the partner, delete private content, with an "also delete what I shared" option (SECURITY.md §7). |
| D3 | Who can delete shared items | Both partners, with confirmation + undo toast. |
| D4 | Platforms | **Decided (revised 2026-12-03):** one installable web app for both phones (Android via Chrome, iPhone via Safari). No native Android app for now. |
| D5 | Video in v1.0 | Photos only in v1.0; short videos (≤ 60 s) in v1.1. |
| D6 | App identity | Display name "Our Little World", Home Screen name "Our World". (No package ID needed while there's no native app.) |
| D7 | Supabase region | **Decided:** Mumbai (`ap-south-1`), nearest to both of us. |
| D8 | Web app URL | **Decided:** `https://our-little-world-em1.pages.dev` (free; `our-little-world.pages.dev` was taken). Permanent once installed. |
| D9 | Visual direction | **Decided (2026-12-07):** the app should feel like a small game rather than a plain scrapbook. Home is an illustrated isometric room where objects open features, and each of us has a custom 2D avatar. Chosen over 3D for load time, battery and older Android phones. Replaces the earlier "avoid decorative animation" guidance. See ARCHITECTURE.md §9. |
| D10 | Native apps | **Decided (2026-12-07):** ship native Android and iOS builds from the same codebase alongside the web app, built on Expo's build service. Android installs directly from an `.apk`; iPhone waits for an Apple Developer account and uses the web app meanwhile. See ARCHITECTURE.md §8b. |

## 9. Working agreement

- One milestone at a time, on a `phase-N/<topic>` branch, merged into `main` after its exit criteria pass.
- Schema changes only through migrations, with RLS and pgTAP tests in the same PR.
- DEVLOG updated every session; the other docs updated alongside the code they describe.
