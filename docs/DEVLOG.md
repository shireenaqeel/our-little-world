# Dev Log

Running log of work on Our Little World. Newest entries at the bottom.

---

## 2026-12-03: Repository setup

**Done**
- Created the repository (private) with `main` as the default branch.
- Added `.gitignore` covering env files, signing keys/keystores, Firebase/Google config files, build outputs and Expo/native folders.
- Added `.env.example` with placeholder values only. Client-bundled vars use the `EXPO_PUBLIC_` prefix and are limited to values that are safe to ship (Supabase URL + anon key). Real secrets go in Supabase Edge Function secrets / EAS secrets.
- Added a local pre-commit hook that blocks commits containing likely secrets (API keys, private keys, JWT-shaped tokens, `.env` files).
- Added README and this log.

**Decisions**
- Docs live in `docs/`, are updated alongside the code they describe, and go in the same commit.

**Next**
- Phase 0 planning: architecture, repo structure, database schema + ERD, API integration plan, security/privacy model, feature dependency map, milestones, cost estimate, initial release scope.

---

## 2026-12-03: Phase 0 planning

**Done**
- `docs/ARCHITECTURE.md`: system diagram, stack choices, layering rules, repo structure (`src/` + `supabase/`), navigation map, data-flow examples, environments.
- `docs/DATABASE_SCHEMA.md`: conventions, RLS helper functions and policy templates, enums, every table by domain with ERDs, storage buckets/policies, RPCs, migration order.
- `docs/SECURITY.md`: asset/actor list, 21-item threat model with mitigations, key handling, session storage, privacy model, deletion/retention proposal, known limitations, required security tests.
- `docs/API_INTEGRATIONS.md`: every external service with credentials, where they live, cost and approvals; link-preview adapter design; owner account checklist.
- `docs/IMPLEMENTATION_PLAN.md`: v1.0 scope, dependency map, milestones M1–M7 with checklists and exit criteria, post-1.0 roadmap, costs, assumptions, blockers, open decisions.
- `.env.example` now uses `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

**Decisions**
- **Time-locked content is enforced by RLS, not by a job.** Locked content (letter bodies, gift payloads, capsule items) lives in separate tables whose policies compare `unlock_at` with `now()`. Cron only sends notifications, so a late job can't leak or withhold anything.
- **Storage access inherits table RLS.** `can_read_object()` checks whether the caller can select the row that owns a file, so private and locked media follow the same rules as their rows.
- **Supabase publishable/secret keys from day one.** Legacy anon/service_role keys are being deprecated by end of 2026.
- **react-native-maps over Mapbox** for cost (no per-user billing, no key on iOS). It sits behind a `MapProvider` interface.
- **Notifications and Theme Store pulled before the other experience features**, because both are part of the v1.0 definition of done.
- **Fan-inspired themes get original, trademark-free names** in the app.
- Checked current versions before planning: Expo SDK 57 stable (RN 0.86), SDK 58 in beta. Meta oEmbed became tokenless for public content in June 2026.

**Next**
- Review and sign-off on the plan and decisions D1–D7 (IMPLEMENTATION_PLAN.md §8).
- Then M1: Foundation.

---

## 2026-12-03: Platform change: Android app + iPhone web app

**Decision**
- Ship a **native Android app** (APK) and, for iPhone, an **installable web app (PWA)** built from the same Expo codebase and added to the Home Screen from Safari. This removes the App Store, TestFlight and the $99/yr Apple Developer fee.

**What changed in the plan**
- ARCHITECTURE: platform overview, web build/hosting (Cloudflare Pages), `*.native.ts` / `*.web.ts` service split, a new §8 with the Android vs iPhone feature table, environments.
- SECURITY: new threats T22–T28 (public sign-up page → email allowlist, XSS/CSP, framing, service-worker caching, Web Push keys, deploy token), per-platform session model, hosting security headers (§8a).
- DATABASE_SCHEMA: `user_devices` supports both Expo and Web Push channels; `private.allowed_signup_emails`.
- API_INTEGRATIONS: Web Push (VAPID) channel, Cloudflare Pages, maps on web deferred to v1.1 with options, ICS feed instead of Apple Calendar access, no Apple account needed.
- IMPLEMENTATION_PLAN: M1 now includes the web/PWA target and hosting; M5 adds Web Push; M7 ships APK + production web deploy; costs drop to ~$10–15/yr to start; new decision D8 (permanent web URL).
- `.env.example`: added `EXPO_PUBLIC_VAPID_PUBLIC_KEY`.

**Constraints checked (iPhone web apps, late 2026)**
- Web Push works on iOS 16.4+ only after the app is added to the Home Screen, and permission must come from a tap.
- Safari's 7-day storage cap doesn't apply to Home Screen web apps; we also request persistent storage. Worst case is a re-login, not data loss.
- iPhone web apps can't receive shares from other apps, so links are pasted (with a one-tap "Paste link" button).
- Changing the web app's URL later forces a reinstall, so the URL is decided before first install.

**Next**
- Answers to D1–D3 and D5–D8, then M1.

---

## 2026-12-03: M1 Foundation: database, auth, pairing, themes, web app

**Done**
- Expo app on **SDK 58** (RN 0.88, React 19.3, TypeScript 6) with Expo Router (`src/app`), typed routes, strict TypeScript, ESLint (no `dangerouslySetInnerHTML`), Prettier and Jest.
- Database (4 migrations): profiles, couples, members, invitations, theme catalogue and preferences, private avatars bucket. RLS on every table, default grants revoked, explicit column-level grants, `private` schema for helpers.
- 35 pgTAP security tests (`npm run test:db`), all passing: outsiders see nothing, tokens are single-use, expire and can be revoked, a third member is blocked by the database itself, join attempts are rate-limited, avatars are only visible to the couple, the sign-up allowlist works.
- Auth: sign-up restricted to an email allowlist (Auth hook), email confirmation and password reset with 6-digit codes. Session in browser storage on web; an encrypted native adapter (AES-256-GCM key in SecureStore, ciphertext in MMKV) is also written for a possible native build.
- App flow: sign in / sign up / verify / reset → profile setup → create a space or join with a code → tabs (Home, Memories, Plans, Discover, Us) → profile, appearance and settings screens. Invite screen creates, copies, shares and revokes codes.
- Theme engine with tokens, Classic Scrapbook light/dark, shared appearance synced between partners, WCAG contrast test (19 checks).
- Installable web app: `public/index.html` with Home Screen tags, manifest, original icon (polaroid with tape; SVG sources in `assets/brand/`), app-shell service worker, and a build step that writes the hosting security headers.
- Integration check (`npm run test:integration`, 25 steps) runs against the local stack: allowlist, sign-up with emailed code, pairing, shared theme, avatar storage rules, password reset.

**Decisions**
- **Invitation acceptance is a database function, not an Edge Function.** Everything it needs (hash check, lock, member limit, rate limit) is in Postgres, so the Edge Function would only have added a secret key and a network hop.
- **Email codes instead of links** for confirmation and reset: the iPhone Home Screen app can't receive links from Mail.
- **Joining is code-first**: the inviter shares a code; there's no join link route to protect.
- **Hand-written service worker instead of Workbox**: ~70 lines, caches only same-origin static files, easy to audit.
- **CSP generated per environment** from the Supabase URL at build time, so staging and production each allow only their own project.
- Supabase CLI v3 uses `supabase/config.jsonc`. Removed the Studio AI settings from it since we don't use them.

**Verified in a browser**
- Production web build served with the real headers and driven in WebKit with iPhone emulation: sign-in, wrong-password message, profile setup, home, appearance (light/dark switch), settings, avatar upload and replace. No CSP violations; the only hosts contacted were the app and Supabase.
- Fixed along the way: tab labels clipped at the bottom edge; autocorrect on password fields; `connect-src` missing `blob:` (photo uploads would have failed on the web); Home not refreshing after a photo or name change.
- Uploaded a photo tagged with GPS and camera make/model: the stored avatar is 512×512 with only size and colour-space tags left.

**CI** (`.github/workflows/ci.yml`, actions pinned to commit SHAs, read-only token)
- App: typecheck, lint, format check, unit tests, web build, check that security headers were generated and `index.html` has no inline scripts, `npm audit` (fails on high/critical).
- Database: starts the local Supabase stack, `db lint`, the pgTAP suite and the integration check.
- Secret scan: gitleaks over the full history (no leaks in the 15 commits so far).
- Dependabot: weekly npm and Actions updates; Expo/React Native majors are excluded because SDK upgrades are done with `expo install --fix`.
- `npm audit` today: 0 high/critical, 20 moderate in `glob`/`minimatch` reached only through Jest and Expo's build-time fingerprinting, not shipped in the app. The suggested fix would downgrade Expo to SDK 52, so we wait for upstream releases.

**Not done yet / blockers**
- npm now blocks package install scripts by default. The two it skipped (`fsevents`, `@parcel/watcher`) are optional file watchers, so they stay blocked.
- Hosting: needs a Cloudflare account and a staging Supabase project. Nothing is deployed yet; everything above ran locally.

---

## 2026-12-03: Platform change: one web app for both phones

**Decision**
- Both of us will use the **installable web app**: Chrome → *Install app* on Android, Safari → *Add to Home Screen* on iPhone. The Home Screen icon opens the app full-screen at its web address. No native Android app for now.
- Why: one thing to build, test and deploy; no Expo account, build service, APK sideloading or Play Console; updates reach both phones on the next open. The cost is a less hardened session on Android (browser storage instead of a hardware-backed keystore), the same trade-off already accepted for iPhone.
- The code stays Expo/React Native, and the native session adapter is kept, so a native build is still possible later without a rewrite. The unpushed `eas.json` / `expo-dev-client` work was dropped.

**What changed**
- Docs: IMPLEMENTATION_PLAN (platforms, M1 checklist, M5 notifications become Web Push only, M7 release, costs, blockers, D4 revised, D6), ARCHITECTURE (overview, diagram, tech choices, environments, §8 now compares Android Chrome with iPhone Safari), API_INTEGRATIONS (Expo push, FCM, EAS, Play Console and Android Maps removed), SECURITY (session model, key inventory), DATABASE_SCHEMA (`user_devices` is Web Push only), README (install steps), `.env.example`.
- App: an install card on the sign-in and Home screens. On Android it opens Chrome's install prompt; on iPhone it explains Share → Add to Home Screen; it hides once installed or after "Not now".
- Verified with Chrome's own installability check (Pixel 7 profile): no installability or manifest errors, service worker registered. In WebKit (iPhone 15 profile) the Safari hint appears, "Not now" persists across reloads, and the card is hidden when running as an installed app.
- Fixed during testing: the install hook first read a module-level variable, which the React Compiler memoised, so the button never appeared. It now uses `useSyncExternalStore`.
- CI: the gitleaks action needs `pull-requests: read` to list a pull request's commits; added for that job only, with PR comments off.

**Next / needs the owner**
- Deploying is the only thing between this and installing it on our phones. It needs a Supabase project (free) and a Cloudflare account (free). Easiest: run `npx supabase login` and `npx wrangler login` once, and I can create and deploy the rest.
- Pick the address (D8) before installing: a free `*.pages.dev` address is fine to start, but changing it later means reinstalling the icon.

---

## 2026-12-03: Sign-up page, saved passwords, staying signed in

**Reported:** the page wasn't working and the sign-up page showed nothing.
- Couldn't reproduce in the build: sign-up renders and works on both phone profiles. Likely causes: the throwaway test server I used earlier returned a 404 for `/sign-up` on reload, and was later stopped; and a phone opening the Mac's dev server can't reach the database at `127.0.0.1`. Phones need the deployed site.
- Added `npm run preview`, which serves the production build like the hosting will (headers + any path opens the app).

**Saved passwords and staying signed in**
- New `Form` component: a real `<form>` on web (nothing on native). The submit button and the Enter key go through `requestSubmit()`, which is what Chrome and Safari watch for to offer "Save password". The submit is cancelled, so nothing is posted.
- Email fields are marked `username`; the reset screen includes a hidden username so a new password is saved against the right account.
- Staying signed in already worked: no session time limit, quiet token renewal. Now covered by a test.

**Tested** (production build, Playwright): on iPhone/WebKit, a brand-new sign-up through the screens → emailed code → profile setup. On Android/Chromium: fields marked for the password manager, real form submit, sign-in with Enter, reopening goes straight to Home, an expired access token is renewed without signing out. No page errors or CSP violations. 12/12 passed. Saving to a real password manager can't be automated; to confirm on the phones once deployed.

**Google sign-in:** possible (Supabase supports it with a Google OAuth client), but set aside for now at the owner's request. Email + password with saved passwords covers the same need.

---

## 2026-12-03: Live: database and web app deployed

**Done**
- Supabase: new organisation "Our Little World" (separate from the owner's other projects) and project `our-little-world` in Mumbai. The DB password is random and kept only in the macOS Keychain.
- Migrations pushed; the 35 pgTAP security tests pass against the hosted database (run in a rolled-back transaction; nothing left behind).
- The two owners' emails were added to the hosted sign-up allowlist (not in the repo). Verified: other addresses get "Sign-ups are invite-only".
- Auth settings pushed from `config.jsonc` via a new `remotes.production` override: site address, 6-digit codes (the hosted default was 8), 10-character passwords with letters and digits, the allowlist hook, secure password change. Turned off unused extras (authenticator-app 2FA, vector storage).
- Cloudflare: Pages is now part of Workers, and wrangler's automatic setup rewrote `package.json` (including a `deploy` script that would have built against the local database) and wanted a `workers.dev` address. Reverted all of it and created a classic Pages project with `--force`, as wrangler documents. `our-little-world.pages.dev` was taken, so the address is **https://our-little-world-em1.pages.dev**.
- `npm run deploy:web` builds against the hosted project (values from the git-ignored `.env.deploy`) and refuses to deploy a build that doesn't point at it.

**Bug found on the live site:** fonts and icons were missing. Expo puts package assets under `dist/assets/node_modules/`, Pages skips `node_modules` folders on upload, and the app-page fallback hid the 404s (they came back as HTML with status 200). Fixed with a build step that moves them to `assets/vendor/`; CI and the deploy script now fail if anything is left under `node_modules`.

**Verified live** (Playwright, Pixel 7 + iPhone 15): installable in Chrome, all fonts load, security headers present, wrong password and stranger sign-up show the right messages, only the site and the Supabase project are contacted, no errors or CSP violations.

**Blocked: sign-up emails.** On the free plan, custom email templates (the ones with the 6-digit code) are only allowed with a custom SMTP sender, and Supabase's own sender only delivers to members of the organisation, with a low hourly limit. Plan: send through Gmail SMTP with an app password that the owner enters in the Supabase dashboard; then push the templates. Until then, codes won't arrive as designed.
- Prepared the fix: a `remotes.production` SMTP block (Gmail, credentials from environment variables only) and `scripts/setup-email.sh`, which asks for the address and app password with hidden input and runs the config push. Also raised the hosted email limit from 2 to 30 per hour (2 would block a second sign-up within the hour). Waiting on the owner to create the Gmail app password and run the script.


- Sign-up: the "not on the invite list" message now shows the address that was refused, so a typo is easy to spot (the first real sign-up attempt was refused and the allowlist itself was correct).
- Gmail refused the first app password (535, bad credentials), so sign-ups were created but no code email went out and the app showed its generic error. The setup script now tests the Gmail login before saving anything, and the app says when an email couldn't be sent.
- Password fields have a show/hide button (eye icon, labelled for screen readers). Verified on Pixel 7 and iPhone 15 emulation: toggles the field type, keeps the value and the autocomplete hints, so saving passwords still works.

---

## 2026-12-04: Show password, recovery codes

**Done**
- Show/hide button on every password field (see the entry above).
- The "Forgot password?" flow already existed (6-digit code by email). Added a way in for when the email itself is out of reach.
- **Decision: recovery codes, not security questions.** Asked the owner; the reasoning: in a couples app the partner usually knows the answers ("first pet", "where we met"), so security questions would let one partner reset the other's password. A random 12-character code (60 bits, no look-alike characters) can't be guessed even by someone close.
- Migration `20261204000001_recovery_codes.sql`: `private.recovery_codes` (bcrypt hash only), `create_recovery_code(current_password)`, `recovery_code_created_at()`, `reset_password_with_recovery_code(email, code, new_password)`. Errors are returned as data rather than raised so the failed-attempt counter isn't rolled back. Five wrong tries lock for an hour. A successful reset signs out every device and issues a new code.
- App: an optional onboarding step after the profile ("A backup way in"), Settings → Recovery code, a reminder on Home until one exists, and "Use your recovery code" links from the forgot/reset screens.
- Caught by the UI test: refreshing the "has a code" status as soon as the code was created made the onboarding step move on before showing the code. The status now refreshes when the user taps "I've saved it".

**Tested**
- pgTAP: 22 new tests (57 total). Integration: 7 new steps (32 total), including that Supabase Auth accepts a password set by the database function and that old sessions are revoked.
- Playwright, Pixel 7 + iPhone 15 against a local build: onboarding step, wrong password, code shown, continue to pairing, signed-out recovery with a wrong then a right code (lower case, spaces), new code shown, signed in with the new password. No errors.

**Next:** an email notice when a recovery code is used (needs the transactional email work).

---

## 2026-12-07: Demo recording, new visual direction, our world

**Done**
- Recorded a two-phone walkthrough of M1 (iPhone and Android emulation side by side) against the local stack, for sharing what's built so far. Not stored in the repo.
- Built a clickable prototype of a game-like Home: an isometric room where objects open features, two custom avatars that walk and show their mood as weather, and an avatar studio. Used it to agree the direction before building it into the app.

**Decisions**
- **D9: the app becomes a small game for two.** Home is the room, each of us has a custom 2D avatar. 2D vector art rather than 3D: it loads fast, runs on older Android phones, and adding outfits is cheap. The earlier "avoid decorative animation" guidance no longer applies; reduced motion is still respected.
- **New milestone M1.5 (Our world)** before M2, so the M2 screens are built in the new style from the start rather than restyled later.
- **Objects beat avatars on tap.** In the prototype an avatar standing in front of the date deck swallowed the tap. In the app, hit-testing checks objects first and avatars never take taps.

**Database (M1.5)**
- Migration `20261207000001_avatars_and_mood.sql`: `avatar_look`, `pronouns`, `mood`, `mood_set_at` on `profiles`.
- **Decision: the avatar is data, checked by the database.** It's a 12-key JSON object, and a check constraint compares every key and value with the allowed options. Nothing a client sends can end up as markup or arbitrary data, and the app can draw any stored look. Adding a new hairstyle means a small migration, which is an acceptable price.
- **Decision: mood lives on the profile, not in its own table.** Only today's mood matters for now, and profile RLS (self + partner) already fits. A trigger stamps `mood_set_at`, and clients can't write it. A mood history can come later with daily updates.
- 20 new pgTAP tests (77 total), all passing; `db lint` clean.

**Avatar drawing (M1.5)**
- Added `react-native-svg` (15.16, the version Expo pins for SDK 58). `npm audit`: still 0 high/critical; the same 20 moderate build-time findings as before.
- `src/features/avatar/look.ts` holds the allowed parts, a zod schema, a seeded default look per person and a random look. `src/components/avatar/AvatarFigure.tsx` draws a look as layered shapes on a 120 × 170 canvas, full body or head only.
- A unit test reads the migration and checks that the app's option lists match the database's exactly, so the two can't drift apart.

**Avatar studio (M1.5)**
- `settings/avatar`: a large preview, a row of part tabs, and option tiles that show your own avatar with that option applied (head close-ups; full figure for tops). Colour parts are swatches. "Surprise me" rolls a random look. Pronouns are optional. Reached from Us and Settings.
- You can only edit your own avatar. RLS already limits updates to your own row, and the partner sees it read-only.
- Bug found in the browser check: the round backdrop painted over the avatar on the web (a positioned element paints above an unpositioned one). The avatar now sits in its own layer.
- Checked in a phone-sized browser against the local stack: change hair, colour and extras, add pronouns, save, reload. The saved look and pronouns come back.

**The room on Home (M1.5)**
- `features/world/geometry.ts` holds the room's coordinates: the floor-to-screen mapping and its inverse, furniture boxes, wall placement, object tap areas and where your avatar stands for each one. The drawing and the hit-testing read the same numbers. `hitTest` checks objects (and their label tags) before the floor, and the jar wins over the fridge it sits on. Unit-tested, including round trips at different screen sizes.
- `components/world/RoomDrawing.tsx` draws the room as one static SVG (walls, window, photo wall, calendar showing today's date, chore board, door, doormat letters, rug, plant, sofa, lamp, fridge, jar, coffee table with the date deck, label tags). It is memoised and ignores touches.
- `components/world/WorldStage.tsx` puts both avatars on top and takes every tap on the room in one place: tap the floor and your avatar walks there; tap an object and your avatar walks over, then its card opens. Avatars never receive touches. Nearer avatars are drawn in front. Under reduced motion the avatar moves straight to the spot.
- A row of place buttons under the room opens the same cards for screen readers and keyboards.
- Day and night palettes follow the app's light/dark mode (moon and stars in the window, lamp glow at night).
- Home shows the room above the couple card, plus a "Make your avatar" card until you've saved one. People who haven't designed an avatar get a stable default look based on their id.
- Decision: walking uses React Native's own `Animated` rather than adding Reanimated. It's two values per avatar, and the native driver handles it on phones.
- Checked in a phone-sized browser, light and dark, against the local stack with a seeded couple: tapping the floor walks, tapping the date deck while an avatar stands in front of it opens the deck, the place buttons open cards, no console errors.

**Mood weather (M1.5)**
- Six moods drawn as small weather icons (`components/world/WeatherIcon.tsx`): sunny, a bit cloudy, rainy, stormy, rainbow, sleepy. A test checks the list matches the database enum.
- Each avatar wears its mood in a bubble above its head. Under the room, a chip shows yours (tap to pick or clear) and one shows your partner's, with spoken labels for screen readers.
- `currentMood()` drops a mood set on an earlier day, so last night's storm doesn't hang around.
- The room's cards now open straight away when there's no walk to wait for (reduced motion), which also keeps the component tests free of timers.
- Checked in the browser with both partners signed in: Sam sets Rainy, Alex sees "Sam: Rainy" and the cloud over Sam's head.

**Checks (M1.5)**
- Type check, lint, format, 66 unit and component tests, 77 database tests, the 32-step integration flow and the web build all pass.
- `npm audit`: 22 moderate, 0 high or critical. The two new ones since M1 are fresh advisories in `glob` and `minimatch`, which arrive through jest and the Expo CLI. They're build and test tooling, not part of the app, and the only offered fix is a breaking downgrade, so they stay until upstream updates.

**Next**
- M2: the Plans tab (lists, calendar, chores), which the fridge, calendar and chore board in the room will open directly.
- Realtime for the room so a partner's walk and mood show up without a reload.


## 2026-12-07: Native Android and iOS apps

**Done**
- The app now also builds as native Android and iOS apps from the same code (decision D10). There's no second project: the few platform differences were already split into `.native.ts` / `.web.ts` files.
- `app.config.ts`: iOS bundle id (`com.shireenaqeel.ourlittleworld`, with a suffix for non-production builds), iPhone permission texts for photos and camera, the encryption export flag, and the Expo owner and project id (identifiers, not secrets). `expo-secure-store` and `expo-image-picker` are registered as config plugins.
- `eas.json` profiles: `personal` (installable Android `.apk`, live backend), `preview` (iOS simulator, live backend), `simulator-local` (iOS simulator against the local Supabase stack, for testing with seeded accounts) and `production` (store builds, later). The build number lives on Expo and goes up with each `personal`/`production` build.
- The public Supabase URL and publishable key for native builds are Expo environment variables, read straight from the git-ignored `.env.deploy`, never committed. The `development` environment holds the local stack's standard development values.
- Expo generated the Android signing key and keeps it for the project. It must never be deleted: every update has to be signed with it.
- `expo-doctor`: 20/20 checks pass.

**Checked**
- iOS (simulator build against the local stack, iPhone 18 Pro, iOS 27), driven with Maestro: sign in (iOS offers to save the password), the room renders, tapping the floor walks, tapping the date deck with an avatar in front of it opens the deck card, and the mood picker sets "Rainy" while the partner's "Rainbow" shows. A second simulator build against the live backend opens to the sign-in screen. I didn't sign in there, to keep test accounts off the live project.
- Android: the `.apk` built and downloads (112 MB). Its bundle points at the hosted project, not the local one, and holds no secret key (the only `sb_secret` match is the prefix a Supabase library checks for). **Not yet run on an Android phone or emulator.**

**Decisions**
- Builds run on Expo's build service rather than this machine. The repo sits in a folder synced by iCloud Drive, which tags new files with attributes Apple's code signing rejects, so the local iOS build failed at signing. Cloud builds avoid that and need no local Android SDK.
- iPhone stays on the web app (or the simulator) until there's an Apple Developer account for TestFlight.

**Next**
- Install the `.apk` on both Android phones and sign in. Check photo picking, staying signed in after a restart, and the room.
- When ready: an Apple Developer account, then a `production` iOS build through TestFlight.

## 2026-12-08: More hair colours

**Done**
- Bright green (`#2fbf4a`) and bright red (`#e0262f`) added to the hair colours in the avatar studio, for everyone. Hair, like every other avatar option, isn't tied to gender.
- New migration `20261208000001_bright_hair_colours.sql` replaces the look check with the longer list. It only adds values, so every saved look stays valid. The 20261207 migration was left untouched because it had already been pushed.
- The look test now reads the option lists from the newest migration that defines the check, so app and database can't drift apart.
- Two pgTAP cases: green and red hair save. 79 database tests pass, the linter is clean, and the avatar tests pass.
- Checked in the browser: one avatar with green hair, one with red, both saved and drawn in the room.

**Found**
- The live database was missing the avatar and mood migration (20261207000001) as well as this one. The native Android build reads those columns, so its Home couldn't load against the live project.

**Live database**
- Pushed 20261207000001 and 20261208000001 to the hosted project with `supabase db push` (a dry run first listed exactly those two). Both only add things.
- Ran the 79 security tests against it: all pass, and afterwards there were no test users and no pgTAP left on the project.
- The CLI now reaches the hosted database through a temporary login role that can't see the `extensions` schema, so pgTAP's functions were "missing" and `reset role` fell back to that login role. `scripts/test-db-hosted.sh` (`npm run test:db:hosted`) runs temporary copies of the test files that switch to `postgres` inside each transaction. It refuses any file without a top-level BEGIN and ROLLBACK. The repo's test files are unchanged.
- Started a new Android build (versionCode 3) with the new hair colours.
- The Android build finished. Checked the APK: the new colours are in it and it points at the hosted project.
- Checked the hosted sign-up allowlist with a read-only, rolled-back query: both owners' addresses are on it, and no accounts exist yet.

**Web**
- Deployed the web app with `npm run deploy:web`. The live site had still been on the M1 build, with no room, avatars or mood. Checked the live bundles: they point at the hosted project and include the room, the mood weather and the new hair colours. The sign-in page loads with no console errors, and the CSP and frame headers are still served.

**Next**
- Custom SMTP (`scripts/setup-email.sh`). Without it, the sign-up codes probably won't reach the owners, because the built-in sender only delivers to members of the Supabase organisation.
- Install the APK on both phones and test it there.

## 2026-12-09: Memories

**Done**
- Migration `20261209000001_memories.sql`: albums, memories, photos and videos, tags, favourites and milestones, each with RLS. Shared memories belong to both; private ones only to their author. The partner can edit a shared memory, but only the author can delete it or change who sees it.
- The private `media` bucket. A file's path names its workspace, feature and row (`<couple>/memories/<memory>/<file>`), and `private.can_read_object` / `can_write_object` look up that row through its own RLS. So a private memory's photos are as private as the memory, and only the author can add files to it. Later features add their own case to these two functions.
- Composite foreign keys `(id, couple_id)` stop an album, tag or milestone from pointing at another workspace's rows.
- `memory_of_the_day()`, `on_this_day()`, `random_memory()` and `memory_years()` are `security invoker`, so they only ever see what the caller can see. "Today" follows the workspace's home timezone, so both partners get the same memory of the day.
- 36 pgTAP tests for all of this (115 database tests in total).
- Upload pipeline in `src/lib/media.ts`: photos are resized to 2048px with a 480px thumbnail and re-encoded as JPEG (EXIF and GPS dropped, HEIC converted). Videos: MP4 or MOV, up to a minute and 50 MB. A failed upload removes what it already stored.
- Screens: the Memories tab (search, memory of the day, on this day, random memory, filters for favourites, keepsakes, year and tag, grid or by-month view, loads more as you scroll), new and edit memory, memory detail (swipe through photos, play videos, favourite, delete), albums, and the relationship timeline with milestones.
- New shared pieces: `DateField` (the browser's own date input on the web, the system picker on phones), `Chip`, `IconButton`, `SearchField`, `MediaImage`, `MediaPicker`, `VideoClip`, and `src/lib/dates.ts`.
- Packages: `expo-video` and `@react-native-community/datetimepicker`. Both are native modules, so phones need a new build to get them.

**Checked**
- Web build against the local stack, as both partners: a 4000×3000 photo was stored at 2048×1536. Memory of the day and on this day show a memory from a year ago today. Search, the favourites filter, albums and the timeline all work. The partner sees the shared memory, with "Added by Sam", but not the private one, and has their own favourites. No console errors.
- 80 unit tests (dates, resizing, upload limits, tag cleanup), typecheck and lint pass.

**Decisions**
- Thumbnails are made on the device at upload time. Supabase's image transformations would need a paid plan.
- Videos get no poster image: making one on the web needs a canvas trick that isn't reliable on iPhone. The grid shows a play badge instead.
- Voice memories, the scrapbook and the yearly recap are not in this round.

**Local stack**
- A `supabase stop` left the CLI asking for a PostgREST image version (from the linked project) that doesn't exist to download. Pointed its cached version back at the local one (`supabase/.temp`, not in git).

## 2026-12-09: Plans (lists, calendar, countdowns)

**Done**
- Migration `20261209000002_plans.sql`: shared lists and items, calendar events with invitations, personal reminders and after-event reflections, and countdowns. All with RLS. Every workspace gets 14 default lists (bucket list, movies, shows, restaurants, places, food, things to buy, things to do together, travel, goals, ideas, books, games, chores), including workspaces that already existed.
- Rules the database enforces: a list item's owner must be one of you; "completed by" is whoever ticked it; only the partner can be invited, a new invitation is always unanswered and only the invitee can answer it; private events stay private and can't have invitations; reflections open once the event has started; times must use a real time zone.
- The storage helpers now cover list item photos and event covers (either partner can change them, since both edit those rows).
- 31 pgTAP tests (146 database tests in total).
- Time zones: an event stores its instant plus the zone its times were picked in. The form offers your zone and your partner's when they differ, and event pages show both ("7:00 pm in Kolkata", "For Alex: 1:30 pm in London"). `src/lib/zoned.ts` does this with `Intl`, so it behaves the same on phones and the web. Labels compare clock offsets rather than zone names, because a browser may call Asia/Kolkata "Asia/Calcutta".
- Repeats (daily, weekly, monthly, yearly, optionally until a date) are expanded on the device and keep the same local time across daylight-saving changes.
- Screens: the Plans tab with Calendar (month, week and agenda, invitations waiting for an answer), Lists (with "Can't decide?" picking one unfinished thing) and Countdowns; event, list, item and countdown screens. Home now shows "Coming up": pinned countdowns, the next three plans and unanswered invitations. The fridge and chore board open the lists and the calendar opens the calendar.

**Checked**
- Browser test with Sam in India and Alex in London: Sam's 7–9 pm date night showed for Alex as 1:30–3:30 pm with "7:00 pm in Kolkata"; Alex accepted and Sam saw "Alex is going". Lists, ticking items, the random pick, a pinned countdown on Home: all fine, no console errors.
- 94 unit tests, including daylight-saving switches, half-hour zones, monthly repeats on the 31st and 29 February birthdays.
- Found and fixed while testing: a new countdown started with an empty name, so its button was disabled until a kind was tapped.

**Not yet**
- Reminders are saved per person but not delivered until notifications are built.

## 2026-12-09: Letters, gratitude exchange and the jar

**Done**
- Migration `20261209000003_letters.sql`.
  - Letters: plain, open-when (miss me, sad, need a push, celebrating, feeling unappreciated, can't sleep, other), letters for later (sealed until a date and time) and appreciation notes, in four envelope styles.
  - The envelope row is visible to both of you; the words sit in `letter_contents`, which RLS hides from the recipient until the unlock time. The lock uses the database clock, so changing the phone's clock does nothing.
  - Opening goes through `mark_letter_opened`, which checks the lock again. After that the letter is fixed.
  - Gratitude exchange: you each write; neither sees the other's until both have written (or until a chosen day). Entries are fixed once revealed.
  - Jar: notes you write for your partner. They pull one out at random whenever they like, and can't peek at the rest.
- 36 pgTAP tests (182 database tests in total). They cover reading a sealed letter early, opening it early, moving its unlock time as the recipient, writing into someone else's letter, editing after opening, outsiders, gratitude before and after the reveal, and peeking into the jar.
- Screens: Letters & notes (Letters / Gratitude / Jar), writing and editing, the envelope screen with "Open it" or a "Sealed for 2 days more" countdown, the gratitude exchange, and the jar. Home shows "A letter is waiting for you" and the Us tab links to all three. The room's letters mat and jar now open them, and finished room objects no longer say "Coming soon".

**Decisions**
- I dropped the planned `letter_unlocks` table: with one recipient, an `opened_at` column stamped by the RPC does the same job. The trigger allows exactly one change from the recipient (stamping `opened_at` once unlocked) and compares the rest of the row to make sure nothing else moved.
- The jar now holds notes for your partner (the spec's "little things I love about you"), not a shared pool, so drawing a note means something.

**Checked**
- Browser test (Sam in India, Alex in London): Alex saw the waiting / open-when / sealed groups. The sealed letter showed only the countdown and its India-time unlock converted to London time, with no words on the page. Alex opened a letter, and Sam saw "Opened". In gratitude Alex couldn't see Sam's entry until writing their own, then both showed. In the jar Alex saw "2 notes are waiting", pulled one and saw 1 left. No console errors.

## 2026-12-09: Discover (inspiration board)

**Done**
- Migration `20261209000004_inspiration.sql`: collections, ideas (link, title, description, note, category, up to 20 tags, status, reference photo, links to the calendar event or bucket-list item they became) and `link_previews`. The board is shared by both of you. Previews are written only by the Edge Function.
- `supabase/functions/link-preview`, the first Edge Function. YouTube and Spotify use their oEmbed endpoints. Instagram uses Meta's oEmbed only if `META_OEMBED_TOKEN` is set; otherwise it gets a plain card (no scraping). Pinterest and other sites read Open Graph tags through an SSRF guard: http(s) only, ports 80/443, no credentials, every redirect hop's DNS answers must be public addresses, 6 s timeout, size caps. Rate limit: 60 new previews per workspace per hour; results are cached for 7 days.
- Thumbnails are copied into the private `media` bucket (JPEG/PNG/WebP only, never SVG), so the app never loads images from third-party hosts and partners' IP addresses aren't shared with them.
- Screens: the Discover board (Paste link, search, collection and status filters, grid), save/edit idea with live preview, idea page (open link, change status, "Plan it" prefills a new event, "Add to the bucket list"), collections.
- 22 pgTAP tests (204 in total) and 46 unit tests for the guard and the meta parser.

**Found while testing**
- The tag check constraint calls `private.valid_tags`, which signed-in users couldn't execute, so every insert failed. Granted.

**Checked**
- Called the function locally: YouTube, Spotify and GitHub previews with stored thumbnails; the metadata IP, `[::1]`, `localtest.me` (resolves to 127.0.0.1) and port 54321 were refused.
- Browser test as both partners: paste a link, save, plan it, bucket list, collections filter. The partner saw both ideas and the thumbnail. No console errors.

**Known gap**
- DNS is checked before fetching, but `fetch` resolves again, so a fast DNS rebinding could still slip through. Low risk for a two-person app; noted in SECURITY.md work for later.

## 2026-12-10: Theme Store

**Done**
- Five new original themes alongside Classic Scrapbook: Sunny Picnic, Midnight Letters, Seaside Postcard, Lavender Fields and Greenhouse. Each has light and dark palettes, and its own card treatment (tape, shadow, paper grain). All twelve palettes pass the WCAG AA contrast test (text, muted text, buttons and errors on every surface).
- Migration `20261210000001_theme_store.sql` adds them to the catalogue. The tables for shared and personal preferences and favourites were already in place from Phase 1.
- Theme store (Settings → Appearance → Theme store): a catalogue drawn in each theme's own colours, a favourites filter, and a full-screen preview that switches the whole app (header included) while it's open. From the preview: "Use for both of us", "Use just for me", "Go back to the shared theme".
- The shared theme is re-read every 15 seconds and when the app comes back to the foreground, so a change on one phone reaches the other without a realtime connection.
- 10 pgTAP tests (214 in total).

**Checked**
- Browser test with both partners open: Sam applied Midnight Letters and Alex's Home switched 8 seconds later. Sam's own Greenhouse theme didn't affect Alex. Favourites filter and going back to the shared theme both worked. No console errors.

## 2026-12-10: Notifications

**Done**
- Migration `20261210000002_notifications.sql`: `push_subscriptions`, `notification_preferences` and the `notifications` queue/history. Triggers queue rows for new letters (and a sealed letter's unlock time), event invitations, new shared memories, list items given to your partner and gratitude turns. `schedule_notifications()` adds event reminders (repeating events expanded in their own time zone) and countdown days at 9 am in each person's zone. Withdrawing or moving the source removes pending rows.
- `pg_cron` runs every minute and posts to the `send-notifications` Edge Function through `pg_net`, with the function URL and a shared secret read from Vault. The function claims due rows (`for update skip locked`), applies preferences, holds anything that lands in quiet hours until they end (in the person's own time zone), and sends with Web Push (VAPID, `npm:web-push`) and Expo push. Dead subscriptions are deleted; real failures retry up to five times. A second job prunes rows older than 180 days.
- Web: "Turn on notifications" in Settings → Notifications (only from a tap), push and tap handlers in the service worker. Phone apps: `expo-notifications` token registration and tap → screen, including from a cold start.
- Settings → Notifications: this device, a master switch, per-area toggles, quiet hours, your devices. A bell with an unread count on Home and a history screen (tap opens the right screen and marks it read).
- 26 pgTAP tests (240 in total) and 17 unit tests for the endpoint check, quiet hours and the send/skip/defer decision.

**Decisions**
- Notifications are written by the database, not the app, so neither of us can push arbitrary text to the other, and the text names who did something but never what they wrote. Payloads pass through Google/Apple/Mozilla.
- Expo push for the native apps rather than talking to FCM and APNs directly: one HTTP call, and Expo holds the store credentials. It still needs an FCM key and an APNs key added to the Expo project before phones get anything; until then the app says so and the in-app list still works.
- Quiet hours defer rather than drop, so nothing is lost overnight.

**Found while testing**
- Postgres regexes don't allow repetition counts over 255, so the endpoint length is checked separately.
- Headless Chromium never finishes `pushManager.subscribe()` (no push service keys), which showed that a stalled browser would leave the button spinning. Added time limits with a clear message.

**Checked**
- Locally, end to end: Sam wrote Alex a letter and within a minute cron had run, the function had signed a real Web Push request to FCM (a made-up token, so FCM answered 404 and the device was removed) and the row was marked sent. Calling the function without the secret gets 403. With quiet hours covering "now", a new letter was moved to the end of the window; a muted kind was skipped.
- Browser as Alex: bell showed 2 unread, history opened the letter and the count dropped, toggles saved. A push delivered straight to the service worker was shown, and a link to another site in the payload was reduced to `/`.

**Not yet checked**
- A real subscription from a phone (needs the hosted deploy) and Expo push on a real device (needs FCM/APNs credentials).

**Release steps (hosted)**
- `supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:… NOTIFY_CRON_SECRET=…` and deploy the function.
- Add the two Vault entries in the hosted database: `notifications_function_url` (`https://<project>.supabase.co/functions/v1/send-notifications`) and `notifications_cron_secret`.
- `EXPO_PUBLIC_VAPID_PUBLIC_KEY` in the web build environment and in the Expo project environment.

## 2026-12-09: Release of Memories, Plans, Letters, Discover, themes and notifications

**Done**
- Merged PRs #26–#31 into `main` (each green on CI).
- Hosted database: applied the six migrations from `20261209000001_memories` to `20261210000002_notifications`. The 240 pgTAP security tests pass against the hosted project (each file rolled back).
- Deployed the `link-preview` and `send-notifications` Edge Functions. Production VAPID keys and the cron secret were generated for the hosted project only (see SECURITY.md §4a) and the two Vault entries were added. A call made from the hosted database the same way the cron job does it came back `200` with an empty queue; a call without the secret gets `403`.
- Web app deployed to Cloudflare Pages with the production VAPID public key. The new service worker (`v2`, with push handlers) is live and the sign-in page loads with no console errors.
- Android: `personal` build 4 (APK, 115 MB), declares the notification permission.
- iOS: `preview` simulator build, installed in the simulator; it opens to the sign-in screen against the live backend.

**Not yet checked**
- Signing in on the new Android and iOS builds, and a push reaching a real phone. Web push should work once notifications are turned on from the installed web app. The Android and iPhone apps can't receive push until FCM and APNs credentials are added to the Expo project, so they will say push isn't available yet.

## 2026-12-09: Dependency updates

**Done**
- From Dependabot's minor/patch group (#32): `@hookform/resolvers` 7.0.12, `@tanstack/react-query` 5.108.7, `react-hook-form` 7.93.0, `react-native-screens` 4.31.0. Expo packages brought to the patch versions SDK 58 expects with `npx expo install --fix` (`expo` 58.1.2, `expo-router` 58.0.35, `expo-secure-store` 58.0.4, `expo-status-bar` 58.0.6).
- Dependabot now skips the native modules whose versions the Expo SDK pins (gesture handler, reanimated, worklets, svg, safe-area-context, screens, date picker, `@expo/*`, `react-native-web`, `jest-expo`, `eslint-config-expo`). They move with the SDK via `npx expo install --fix`.

**Decisions**
- Not taken from #32: gesture handler 3.5, reanimated 4.8, worklets 0.14, svg 15.16.2 and date picker 9.3. `expo install --check` flags them as outside SDK 58, and web CI wouldn't catch a native crash.
- TypeScript 7 (#24) and ESLint 10 (#25) left open. On current `main`, TypeScript 7 type-checks cleanly but typescript-eslint (supports TypeScript < 6.1) crashes when linting; with ESLint 10, `eslint-plugin-react` (supports ESLint up to 9.7) fails to load. Both wait for those plugins.

**Checked**
- Format, lint, types, 248 unit tests, the web build, and a browser pass over nine screens with no console errors. The phone apps pick these up at the next build.

**Found**
- iCloud Drive had made " 2" conflict copies of files edited on 2026-12-08 (e.g. `EventForm 2.tsx`, a copy of a migration and three test files). They were identical to the originals, but Expo Router picked up `plan/_layout 2`, `plan/countdown 2` and `plan/item 2` as extra routes in the deployed web build. Removed them, and git now ignores " 2" copies locally. The working copy should live outside an iCloud-synced folder.

## 2026-12-10: Gym tracker

**Done**
- Migration `20261211000001_gym.sql`: a shared exercise list, workouts (each records who trained) and sets, plus `profiles.weight_unit`. Two `security_invoker` views, `gym_set_history` and `gym_exercise_bests`, so history and bests are one query each and still go through row level security.
- Gym (Us → Gym): this week's workout count for each of you, "Start a workout", "Log one for <partner>", and recent workouts filtered by person.
- Workout screen: who trained, date, optional name, then one card per exercise. Each set is saved when you leave the box. New sets copy the previous one, the previous session's numbers show as "Last time" with a Copy button, and they appear as placeholders. Cardio uses minutes and km instead of weight and reps; bodyweight uses reps with optional added weight.
- Exercises: grouped by muscle, each with both partners' bests. Exercises can be hidden (history kept) or deleted (history removed, after a warning).
- Progress for an exercise, per person: heaviest, estimated 1-rep max (Epley, only for 1–12 reps), most reps, change since the first session, a chart of the best weight per session with personal bests filled in, and the full history.
- kg / lb switch saved per person; values are stored in kg with two decimals, so 100 lb shows as 100 lb again.
- 20 pgTAP tests (260 in total) and 9 unit tests for the conversions and progress maths.

**Decisions**
- Fully shared, as asked: one log, either of you can edit anything. Progress, "last time" and bests are always per person, so Sam's numbers never show up as Alex's last time.
- Exercises are deleted with their sets rather than blocked, but hiding is offered first, since history is the point.
- The chart is drawn with `react-native-svg`, which is already used for the room, rather than adding a charting library.

**Checked**
- Browser, as both partners: created an exercise from inside a workout, logged two sessions a week apart, used Copy from last time, checked the progress screen in kg and lb, logged cardio with a comma decimal ("3,2" km), and checked that "abc" isn't saved. Alex saw Sam's workouts and bests, in light and dark mode. No console errors.

## 2026-12-12: Running in Expo Go

**Done**
- The app now starts in Expo Go, for quick checks on an Android phone without a new build. Expo Go doesn't include MMKV, so the native session storage checks where it runs: in Expo Go the session is kept in memory only; installed builds load the encrypted MMKV store (`encrypted-session-storage.ts`, unchanged) as before. Push in Expo Go reports that it isn't available.
- README: how to start the dev server on the LAN against the local Supabase stack.

**Decisions**
- In-memory rather than a weaker on-disk fallback: Expo Go is only for development, and signing in again after a restart is a small cost.

## 2026-12-12: Open sign-up

**Done**
- Sign-up is open to any email address. The Auth "before user created" hook is switched off in `supabase/config.jsonc` and on the live project; the function and `private.allowed_signup_emails` stay, so invite-only can be turned back on with one setting.
- The integration check now expects a new address to sign up and get no session until it's confirmed.
- SECURITY.md T22, DATABASE_SCHEMA and the README updated.

**Decisions**
- Asked for directly: anyone should be able to create an account. Data stays safe because every table is scoped to the couple by RLS; a new account sees nothing until it starts its own space or joins one with an invite code. Email confirmation and Supabase's sign-up and email rate limits stay on. If sign-ups are abused, the next step is Turnstile CAPTCHA.
- The live project is not updated with `supabase config push`: a full push would replace the live Gmail SMTP user and password with unset environment placeholders, and also change the pooler sizes. Only the hook setting needs to change there (done on 2026-12-15, see the release entry).

## 2026-12-15: Release of the gym tracker and open sign-up

**Done**
- Merged #36 (gym tracker, and running in Expo Go) and #37 (open sign-up) into `main`, each green on CI.
- Hosted database: applied `20261211000001_gym`. The 260 pgTAP security tests pass against the hosted project, including the 20 gym tests (each file rolled back).
- Web app redeployed to Cloudflare Pages. The " 2" duplicate routes from 2026-12-09 are gone from the bundle, the gym routes are in it, and `/gym` sends a signed-out visitor to sign-in with no console errors.
- Android: `personal` build 5 (APK).
- iOS: `preview` simulator build, installed in the simulator; it opens to the sign-in screen against the live backend.
- Sign-up: the "before user created" hook was switched off in the dashboard (Authentication → Hooks). `supabase config diff --remote` now shows no difference for the hook, so the live setting matches `supabase/config.jsonc`.

**Decisions**
- The hook was changed in the dashboard rather than with `supabase config push`, because a full push would overwrite the live SMTP credentials (see 2026-12-12). The other remaining differences are the SMTP user (supplied from the environment on purpose) and the pooler sizes.
- Hosting stays on Cloudflare Pages. Moving to another host would change the address, so the installed web app would have to be reinstalled and signed in again, and the auth redirect URLs updated.

**Not yet checked**
- Signing in on Android build 5 and the new iOS build, and the gym on a real phone. A sign-up on the live site from a new address (it would send a real email); the open sign-up path is covered by the integration check in CI.

## 2026-12-15: Expo Go on Android

**Fixed**
- Expo Go on Android stopped at "Failed to get NitroModules": it doesn't always report itself as Expo Go, so the app loaded the MMKV session store, whose native module isn't there. The native session storage now also checks that the `NitroModules` native module exists before loading the encrypted store, and keeps the session in memory otherwise. Installed builds are unaffected: they include the module.

**Checked**
- Expo Go 58 on the iOS simulator opens to the sign-in screen with the change. There's no Android emulator on this machine, so Android Expo Go is checked on the phone.

## 2026-12-17: Sign-up emails failing

**Found**
- Sign-ups on the live project failed with "We couldn't send the email just now". The auth logs show Gmail refusing the SMTP login (`535 5.7.8 Username and Password not accepted`): the stored app password no longer works. Google revokes app passwords when the account password changes or 2-Step Verification is turned off. The fix is a new app password saved with `scripts/setup-email.sh`.

**Fixed**
- `remotes.production` now pins the pooler sizes to the hosted values (15 / 200). Before, the full `config push` in `scripts/setup-email.sh` would also have changed them to the local defaults (20 / 100). `supabase config diff --remote` now differs only in the SMTP user, which the script supplies.

## 2026-12-17: Sign-up without a code, for now

**Done**
- Email confirmation is off on the live project (`remotes.production.auth.email.enable_confirmations`), because Gmail still refuses the SMTP login and no sign-up could finish. New accounts are signed in straight away. Sign-ups that failed earlier left no accounts behind: Supabase rolls the user back when the email can't be sent.
- Pushed only that one setting: `config push` ran from a copy of the config without the SMTP block, so the live SMTP user and password stayed as they were. `config diff --remote` against the real config afterwards shows only the SMTP user, as before.
- Sign-up only goes to the code screen when a code was actually sent; otherwise the router moves the new user on to onboarding.

**Decisions**
- Temporary. Without confirmation, someone could register an address they don't own, and password reset still needs working email. Turn confirmation back on once a new Gmail app password is saved.

## 2026-12-18: Gym coach

**Done**
- A built-in list of about 125 exercises (`features/gym/library.ts`) in the picker, with search and muscle and equipment filters. Your own exercises come first. Picking a built-in one adds it to the shared list, or reuses yours with the same name (and unhides it), so history stays in one place. If both of you add it at once, the unique index catches it and the existing one is used.
- Migration `20261218000001_gym_rep_range.sql`: `rep_min` / `rep_max` on exercises, set from the built-in list or in the exercise form.
- Progression coach on each exercise in a workout: double progression on the rep range. Hit the top of the range on every set at the top weight and it suggests the next step up (5 kg / 10 lb on machines and cables, 2.5 kg / 5 lb otherwise) at the bottom of the range; otherwise the same weight with one more rep on the weakest set; below the range, stay and aim for the bottom. Warm-up sets at a lighter weight don't count. "Use" fills the sets.
- A toast when a set beats your best weight on that exercise, and a rest timer (90 s, ±15 s, skip; vibrates on phones) that starts when you fill in a set's reps.
- Sets added in quick succession (Copy, Use) now each get their own position.
- Tests: 13 unit tests for the coach, steps and library; 4 pgTAP tests for the rep range (264 in total).

**Checked**
- Browser against the local stack: filtered the picker to Back + Cable and added Lat pulldown from the built-in list; logged 3 × 50 kg × 12 (the rest timer appeared); a week later the coach said "Go up to 55 kg × 8", Use filled three sets at positions 0–2, and 60 kg on the first set showed "New best on Lat pulldown: 60 kg 🏆". No console errors.

**Decisions**
- The built-in list lives in the app rather than a table: it's fixed reference data, and copying an entry into the couple's own list on first use keeps RLS and history exactly as they were.
- Double progression because it's the simplest rule that works for machines and free weights alike and needs no percentages or 1RM testing.

## 2026-12-18: Gym routines, weekly stats and the gym corner

**Done**
- Migration `20261218000002_gym_routines.sql`: `gym_routines` and `gym_routine_exercises` (set count 1–10, each exercise once per routine), with the same shared RLS as the rest of the gym. 12 pgTAP tests (276 in total).
- Routines: create one ("Push day", "Leg day"… as quick picks), add exercises through the same picker (search, filters, built-in list), set the number of sets, reorder, remove. "Start this routine" (or "Start it for Alex") makes a workout named after it with empty sets ready, so last time's numbers and the coach show straight away. Any workout can be saved as a routine. The gym home lists routines with a Start button.
- Weekly stats: sets this week per muscle and volume (weight × reps) for the last eight weeks, per person, in your unit.
- Streak: weeks in a row you've both trained. This week counts once you both have, and it doesn't break while the week is still going. Shown on the gym home and as a flame with the number on the new dumbbell rack in the room; tapping the rack opens the gym.
- 7 unit tests for the week maths, and a room test that the rack's tap area doesn't overlap anything else.

**Checked**
- Browser against the local stack, as Sam: the rack, kettlebell and a "2" flame in the room; the rack in the object list opens the gym; the streak line read "2 weeks in a row you've both trained"; made "Push day" with Lat pulldown ×4 and Barbell bench press ×3 (found by search), started it and got a "Push day" workout with 7 empty sets and the coach on both exercises; the stats screen drew both charts. No console errors.

**Decisions**
- A started workout doesn't keep a link to its routine. Workouts stay plain records; editing or deleting a routine never changes history.
- Starting a routine leaves the sets empty rather than filling in suggestions, so nothing counts as done until you type it in. The coach's Use button fills them in one tap.
- The streak counts calendar weeks (Monday to Sunday) in each person's own dates, not workouts per day, so rest days don't break it.

## 2026-12-18: Release of the gym upgrade

**Done**
- Merged #43 (sign-up without a code), #44 (gym coach) and #45 (routines, stats, gym corner). Applied `20261218000001` and `20261218000002` to the hosted database.

**Found**
- The hosted pgTAP run failed one test: "users cannot call the sign-up hook". Switching the hook off in the dashboard on 2026-12-15 had reset `private.before_user_created` to execute for PUBLIC, anon and authenticated, and removed `supabase_auth_admin`. The API doesn't expose the `private` schema, so it wasn't reachable from the app, but with direct SQL it would tell whether an address is on the old allowlist. Migration `20261218000003_signup_hook_grants.sql` puts the grants back.

## 2026-12-18: Little notes

**Done**
- Migration `20261218000004_little_notes.sql`: `little_notes` and a new `note` notification kind. 20 pgTAP tests (296 in total).
- A "Little notes" card on Home under the room: the latest note from your partner on coloured paper, quick picks ("Miss you 🥺", "Thinking of you 💭"…), your own words up to 200 characters, and two buttons: **Send now** and **Surprise later**, which picks a random time later today (half an hour from now at the earliest, before 9:30 pm, or within two hours late in the evening).
- The notes screen (`/notes`) lists both sides, marks your partner's notes read when you open it, lets you react with one of five emoji, and lets you take back a note (or cancel a surprise before it arrives). You see "Seen", "Delivered", their reaction, or when a surprise will arrive.
- In the room, an envelope bobs beside your partner while they have a note you haven't read.
- Push notification "Sam left you a little note" with the text, at delivery time.

**Checked**
- Browser against the local stack with two sessions: Sam sent a quick pick and a surprise; Alex saw "1 new", the envelope and only the first note (the surprise and its notification stayed hidden); opening the notes marked it read; Alex reacted 🥹 and Sam saw "Alex reacted 🥹"; Sam cancelled the surprise and its pending notification went with it. No console errors.
- Found and fixed while testing: Home read the unread notes before declaring them, which crashed on load (TypeScript doesn't catch a read inside a callback).

**Decisions**
- No chat. Notes are one-way little drops with a reaction, so the feature stays light and doesn't compete with messaging apps.
- The surprise time is picked on the device; the server only checks it is within the next day. The point is that it's unpredictable for the recipient, and it can't be read early because RLS hides the row.
- Photos on notes are left for later; they need their own storage path rules.

## 2026-12-18: Long-distance mode

**Done**

- Migration `20261218000005_long_distance.sql`: `profiles.city` with a rounded point, and `couples.distance_mode` and `next_meet_on`, all through column grants under the existing RLS. 8 pgTAP tests (304 in total).
- Settings → Long-distance mode: one switch for both of you, a city search over a built-in list of about 110 cities (picking one also sets your time zone, which used to be free text), and the day you next meet.
- When it's on, Home shows a "Miles apart" card under the room: a sky for each of you coloured by your local time, with the sun or moon along its arc and stars at night, your clocks and today's weather; the distance between your cities and how far ahead your partner is; the next stretch when you're both awake (8 am to 11 pm in each zone), or "good time to call now"; a countdown to when you meet; and **Send a hug**, which drops a little note.
- 9 unit tests: the city list (every zone valid, search ignores accents), distance, time difference, sky phase, call windows (including zones 15 h 30 m apart) and the countdown across a date line.

**Checked**

- Browser against the local stack with both accounts: switched it on and picked London as Sam and Delhi as Alex in the UI; the card showed 9:20 and 14:50, "6,710 km apart · Alex is 5 h 30 m ahead", the call line and the countdown; the hug arrived as a note. Moved Alex to Sydney (evening sky, 16,995 km, 11 h ahead, call until 12:00) and Honolulu (night sky with stars). Fixed the moon overlapping the city name in the evening. No console errors.

**Decisions**

- A built-in city list instead of geolocation or a geocoding service: no location permission, nothing sent to a third party, and a city is all the distance needs. If your city isn't listed, the nearest big one gives a close enough distance and the right clock.
- The split room in the drawing itself is left for later; the two skies carry the same idea without redrawing the room for each zone.

## 2026-12-19: Photos uploaded blank from Android

**Found**
- Memory photos added from an Android phone (Expo Go) showed as a grey box. On the hosted project every uploaded file, the photo, its thumbnail and an avatar, was exactly 14 bytes. Uploads read the picked file with `fetch(uri).arrayBuffer()`, which works in browsers and on iOS but on Android returned a 14-byte placeholder instead of the file.

**Done**
- `src/lib/read-file.native.ts` reads local files with `expo-file-system`'s `File.arrayBuffer()` and refuses an empty result; `read-file.ts` keeps `fetch` for the web, where the picker gives a blob URL. Every photo upload goes through it: memories, list items, event covers, inspiration and avatars. `expo-file-system` is now a direct dependency (it was already installed with Expo).
- 2 unit tests for the phone reader.

**Checked**
- On the iPhone simulator in Expo Go, a JPEG written by the image manipulator read back as 3,529 bytes starting `ff d8 ff` (a real JPEG). Not yet checked on an Android device: there's no emulator on this machine.
- Photos already uploaded from Android can't be recovered (the server only has the 14 bytes); they need adding again.

## 2026-12-19: Our places, and finding long-distance mode

**Why**
- Long-distance mode was off by default and only reachable from Settings, so it looked missing. And couples who live apart keep hunting for the same call link, watch-party room and Spotify Jam.

**Done**
- Migration `20261219000001_couple_links.sql`: one saved link each for a call, watching together and listening together, https only. 9 pgTAP tests (313 in total).
- "Our places" on Home: three tiles (📹 Our call, 🍿 Watch together, 🎧 Listen together) showing the service ("Google Meet", "Spotify"…). Tapping one opens the link and drops your partner a little note ("📹 I'm on our call, hop on!"), at most once every ten minutes per place. An empty tile opens the editor; a long press edits.
- `/places`: paste a link for each (https:// is added if you leave it off; anything else is refused with a message), update or remove it. Reachable from the tiles and the Us tab.
- When long-distance mode is off, the Home card says how far ahead your partner is if you're in different time zones and offers **Turn on long-distance mode** in one tap; otherwise it links to the setting. With the mode on, the tiles sit inside the "Miles apart" card. The Us tab lists both.
- 4 unit tests for tidying links and naming the service.

**Checked**
- Browser against the local stack: an `http://` link was refused with the message; `meet.google.com/abc-defg-hij` was saved as `https://…`; the tile opened Google Meet in a new tab and created one ping note, and a second tap within ten minutes didn't send another; with Alex moved to Kolkata, Home offered long-distance mode and one tap turned it on. No console errors.
- Fixed while testing: the Save button greyed out for an invalid link instead of saying what was wrong.

**Decisions**
- Saved links rather than call or watch-party APIs: every service already has a shareable room link, it needs no accounts or keys, and it opens in the app you already use. A Spotify "now playing" view is possible later but needs a Spotify developer app and their approval past 25 users (see API_INTEGRATIONS).

## 2026-12-19: Room themes and a nicer room

**Done**
- Migration `20261219000002_room_theme.sql`: `couples.room_theme`, shared by both of you. The list of themes lives in the app (`src/features/world/room-themes.ts`); the column only checks the name's shape, so adding a theme needs no migration. 2 more pgTAP tests (315 in total).
- Five themes: **Playful** (the original), **Cosy cottage** (floral wallpaper, wood panelling, planks, sage sofa, garden view, fairy lights, a shelf), **Pastel dream** (hearts, bunting, pink checks), **City loft** (brick, dark boards, a skyline that lights up at night, a neon heart) and **Beach house** (waves, sand planks, a sea view with a sailboat). Each sets the stage gradient, walls, wallpaper, lower wall, floor, rug, sofa and pillows, curtains, door, table, lamp shade and pot.
- Lighting follows the time on your device: morning, day, evening and night change the window sky, wash the room in warm or deep blue light, and turn on the lamp glow, fairy lights and neon. Daytime puts a patch of sunlight on the floor.
- For every theme: soft contact shadows under the furniture, skirting boards, wall shading and a shadow where the floor meets the walls.
- Settings → Room theme (also the 🎨 button on the room and the Us tab) shows a live preview of every theme, with Day / Evening / Night to see how each looks at night.

**Checked**
- Browser: all five themes in all three lights in the picker, picking one changes Home. No console errors.
- Found and fixed: the SVG ids (patterns, gradients, the window clip) were fixed strings, so with several rooms on one page every room used the first room's wallpaper. Each drawing now uses its own ids from `useId()`.

**Decisions**
- The theme is shared (it's your room), the lighting is personal (it's your time of day).
- Themes are plain data, which keeps the door open to themes you unlock or buy later without touching the drawing.

## 2026-12-19: "How are you doing?" check-ins

**Done**
- "How's your weather?" became a proper check-in. The six weather icons stay, now named for feelings (Great, Okay, Low, Stressed, Excited, Tired). You can also add your energy (five steps, from "Running on empty" to "Full power"), what you're up to (17 options, like working, at the gym, free to talk, missing you) and a short line.
- Migration `20261219000003_check_in.sql`: new profile columns and `check_in()`. It goes through a function so every part is stamped with the server clock, even when you pick the same mood as this morning, and so the time can't be faked. Feeling low or stressed sends your partner a gentle notification, at most every six hours. 6 more pgTAP tests (326 in total).
- On Home, under the room, there's a row for you ("How are you doing?") and one for your partner showing their feeling, activity, line and energy. What they're up to also floats over their avatar. Tapping either row opens the check-in screen: your partner's card at the top with "Send a hug" (or "Cheer them on" on a good day, or "Ask how they are" if they haven't checked in), then your own check-in.
- New notification group "Check-ins", which can be muted in settings.

**Checked**
- Browser, as both partners: Sam checks in as stressed and working with a line; Alex sees it on Home, over Sam's avatar, on the check-in screen and as a notification. No console errors. 304 app tests.

**Decisions**
- What you're up to wears off after six hours and energy at the end of the day, so old check-ins never look current.
- Only rough days notify. A notification for every check-in would quickly become noise.

## 2026-12-19: Date ideas kaleidoscope and matching

**Done**
- 142 date ideas written for the app (`src/features/dates/ideas.ts`): 50 at home, around 60 out and over 40 that work across a distance (watch parties, cooking the same recipe on a call, breakfast-and-dinner dates across time zones, Spotify Jams, letters). Each is tagged with where, cost, length and vibe.
- `/dates`: filter by long distance / at home / out / free and by vibe, spin a kaleidoscope for a random idea, and say "Yes please" or "Not for us". Each idea draws its own pattern, from a seed of its id. Spinning prefers ideas you haven't answered yet.
- Migration `20261219000004_date_votes.sql`: your answers are private (RLS: own rows only), `date_matches()` shows only the ideas you both said yes to, and a new match notifies you both. 11 pgTAP tests (337 in total).
- Matches show at the bottom with "Plan it", which opens a new event with the idea filled in. The room's date deck, Discover and the Us tab all link to it.
- `useReducedMotion` moved to `src/lib/reduced-motion.ts`, shared by the room and the kaleidoscope. With reduced motion turned on, the kaleidoscope doesn't spin.

**Checked**
- Browser as both partners: Sam says yes to the blanket fort, Alex says yes, and Alex gets "It's a match". The match shows for both and in notifications. No console errors.
- Fixed while testing: answering failed with a 403. An upsert asks to update every column, and only `yes` is updatable, so the app now updates first and inserts if there's nothing to update. The pattern also spilled past the ring, so it's now clipped to the circle.

**Decisions**
- The ideas are written by us rather than collected from other sites, so there are no copyright or scraping problems and every idea fits the app's tone. They ship with the app, so the database only stores ids.
- Notification de-duplication normally keys on the sender. Matches use an id made from the couple and the idea instead, so two matches in the same moment both arrive.

## 2026-12-19: Grow together

**Done**
- A daily ritual, the habit that makes couple apps stick: a **question of the day** (95 of our own, across easy, deeper, memory lane, dreaming ahead and just for fun). You both get the same one, and it goes through all of them before repeating, starting at a different point for each couple. Your partner's answer stays locked until you've answered. Streaks count the days you've both answered. Past answers are kept on the Grow together screen. A small card on Home shows today's question and whether they've answered.
- **Shared goals**: small habits kept side by side ("Read 10 pages" every day, "Work out" 3× a week), with your tick and your partner's, a weekly count and streaks. There are 16 suggestions, or you can write your own. Long-press a goal to stop it.
- **The plant grows**: every day you both answer, and every goal you both keep on a day, counts as growth. The room's plant gets more leaves, then flowers, and is no longer "coming soon". Every object in the room now leads somewhere.
- Gym training stays personal, linked from Grow together as "My training".
- Migration `20261219000005_grow_together.sql`: 3 tables, `partner_answered()`, and a `daily_question` notification. 18 pgTAP tests (355 in total).

**Checked**
- Browser as both partners: Sam answers and adds two goals; Alex sees the question locked, answers, and both answers appear. Ticking the same goal shows "You both did it today" and a streak. Growth goes 0 → 2. No console errors.
- Not yet seen on screen: the flowers, which need 30 growth points to appear. They're drawn by the same code as the leaves and covered by unit tests for the counts.

**Decisions**
- Questions, like date ideas, ship with the app. The database only stores the question id with each answer. When your partner has already answered today, the app shows their question, so you're always answering the same one, even if your app version has a different list.
- "Today" is the couple's home calendar, so you share one question a day even across time zones. The server accepts a day either side.

## 2026-12-19: Release: check-ins, date ideas, grow together

- Merged #53 (check-ins), #54 (date ideas) and #55 (grow together).
- Live database: migrations `20261219000003` to `20261219000005` applied, and all 355 pgTAP tests pass against it.
- Website deployed. `/check-in`, `/dates` and `/grow` respond on the live site.
- Android build 9 started (personal profile).
- Earlier today: #49 to #51 (photo fix, Our places, room themes) released as Android build 8.

## 2026-12-19: Home-screen widget (Android)

**Done**
- An Android home-screen widget (4×2, resizable) showing:
  - your partner's feeling, what they're up to and their line
  - their latest note, or where today's question stands ("Alex answered, answer to see it")
  - days together, or days until you meet in long-distance mode
  - the question streak
- Each part opens the right screen. In the Us tab, "Add the home-screen widget" asks the launcher to place it, with instructions when the launcher can't.
- `react-native-android-widget` 0.26.1, plus a preview image for the launcher's widget picker. One more moderate `npm audit` finding, also in build-time tooling; none high.
- The entry point is now `index.js`, so the widget's background handler is registered at start-up.

**Checked**
- Unit tests for the snapshot and the wording (5).
- `expo prebuild` in a scratch copy produces the receiver, the provider XML and the preview drawable.
- The Android JS bundle builds with the widget code, and the web bundle contains none of it.
- In Expo Go on a real Android phone, the app still starts after the entry point change, with no errors.
- Not checked yet: the widget itself on a phone. It needs a new APK, and there's no Android emulator on this machine.

**Decisions**
- `react-native-android-widget` rather than `expo-widgets`. It's Android-only but mature, and it needs no new UI layer. Our only native users are on Android; `expo-widgets` (which also does iPhone) can come with iPhone builds.
- The widget fetches its own data instead of only showing what the app last pushed, so it stays current between app opens, up to Android's 30-minute limit.
- Note text shows on the home screen. If people ask for privacy, a "hide note text" setting is an easy follow-up.

## 2026-12-19: Weekly recap

**Done**
- `/recap`: "Your week together" as one card you can share.
  - A headline picked from the week ("A week full of memories", "A tough week, and you showed up for each other").
  - The latest photo, if there is one.
  - Your week in weather, one emoji a day for each of you, plus what you each did most.
  - The six biggest stats (zeros are left out).
  - New date matches.
- Arrows go back through past weeks. "Share as a picture" (phones only) captures the card with `react-native-view-shot` and opens the share sheet (`expo-sharing`). Below the card, "a moment from this week" shows a question you both answered; it's deliberately kept out of the shared picture.
- Migration `20261219000006_weekly_recap.sql`:
  - `check_in_log`, so check-ins have a history.
  - `weekly_recap()`, one call returning counts only.
  - An hourly cron that sends "Your week together 💌" at 6pm on Sunday, in each couple's home time zone.
  - 13 pgTAP tests (368 in total).
- Home shows a recap card from Sunday 6pm to Tuesday. There's also a "Weekly recap" row in the Us tab and a notification setting.

**Checked**
- Browser as both partners with a week of test activity: the counts match what was added, an empty week reads kindly, and the week arrows work. No console errors. 327 app tests.
- Not checked: "Share as a picture" (phones only; it needs a new APK) and the Sunday notification firing on the live database. Its timing logic is covered by a pgTAP test with a fixed clock.

**Decisions**
- The recap is computed in the database in one call, rather than from a dozen client queries. Private items are filtered there by the same rules the tables use.
- Weeks run Monday to Sunday on the couple's home calendar. Before Sunday the default is last week, so you open a finished week rather than half of one.
- The shared picture uses fixed colours rather than the app theme, so it looks the same whoever shares it, and it carries a small "Our Little World" mark.


## 2026-12-20: Release: home-screen widget and weekly recap

**Done**
- Merged #57 (home-screen widget) and #58 (weekly recap), each green on CI.
- Live database: applied `20261219000006_weekly_recap`, which also schedules the hourly `weekly-recaps` and nightly `prune-check-in-log` cron jobs. All 368 pgTAP tests pass against it.
- Website deployed. `/recap` responds on the live site, and the recap bundle it serves matches the build.
- Android build 10 (personal profile, APK), the first build with the widget. Built on EAS without errors.
- Implementation plan: the status line was still at M1.5; it now reflects what's live.

**Found**
- #58 had been opened against `feat/home-widget` rather than `main`. Merging #57 with branch deletion removed its base, and GitHub closed #58. The branch was restored, #58 reopened and pointed at `main`, CI ran again (green) and it was merged.

**Decisions**
- Stacked PRs get retargeted to `main` before the one below them is merged, and branches are deleted only once the whole stack is in.

**Not yet checked**
- The widget on a phone and "Share as a picture", which both need build 10 installed.
- The first Sunday 6pm recap notification on the live database (next due 2026-12-20, 6pm in each couple's home time zone).

## 2026-12-20: Dependency updates

**Done**
- Minor and patch updates from Dependabot's group (#60): Fraunces font, `@hookform/resolvers`, `supabase-js`, `expo` 58.1.4, `expo-notifications`, `expo-router` 58.1, `@types/node`, Prettier and the Supabase CLI.
- `npx expo install --fix` then moved the packages the Expo SDK pins to the versions it expects: `react-native` 0.88.2, `react-native-worklets` 0.13.3 and `jest-expo` 58.0.17.
- `react-native-view-shot` stays on 6.1.1. #60 wanted 6.4.1, which Expo SDK 58 hasn't been tested with. It's now on the Dependabot ignore list with the other native modules Expo pins.

**Checked**
- `expo install --check` is clean. Lint, types, formatting and the 327 app tests pass. The web and Android bundles build. `npm audit`: 26 moderate findings, the same as before, none high.
- Not checked on a phone yet: these versions are newer than Android build 10.

## 2026-12-21: Rendered room furniture

**Done**
- The room's furniture and wall pieces are now rendered in Blender instead of drawn as flat shapes: sofa, lamp, fridge with notes and the jar on top, coffee table with the date deck, gym rack and kettlebell, window and curtains, photo wall, calendar, chore board, door, doormat with letters, and each theme's extras (fairy lights, bunting, shelf). All five room themes have their own render.
- The walls, floor, rug, window sky, calendar date, evening and night wash, lamp glow, fairy-light and neon glow, streak flame and labels stay as vectors, so they still change with the time of day and the data.
- The plant is one small picture per leaf and per flower, so it still grows a leaf at a time and blooms (13 leaves, a flower on any of them).
- `tools/room-art/render.sh` rebuilds everything from `tools/room-art/build_room.py` and writes `assets/room/*` and the generated index `src/features/world/room-art.ts`. A full render of all themes takes about four minutes.
- Flower placement moved to `src/features/world/plant.ts` so the vector plant (Grow screen) and the rendered plant share it.

**Decisions**
- The Blender scene uses the room's own coordinates and an orthographic camera matched to `P(u, v)`. The script checks every corner of the room against the drawing before rendering (off by less than 0.001 units), so tap areas, labels, walking and the accessible button list didn't need to change.
- Shadows are caught on invisible walls and floor, so the rendered furniture casts soft shadows onto the vector room underneath.
- Each theme renders in its own Blender run. Reloading the scene within one run crashed Cycles on Metal while it prepared the GPU.
- The `.blend` file isn't committed: the script rebuilds the scene from scratch, so it's the single source.
- Size: about 220 KB of WebP per theme at twice the room's size, 1.2 MB for all of `assets/room`.

**Checked**
- In the browser at phone and desktop widths: every theme by day and night, the fully grown plant with flowers, labels and avatars lining up with the furniture, and the date on the calendar. Lint, types and all 331 app tests pass, including new tests for the art index and flower placement.
- Not checked on an Android phone yet.

**Next**
- Room themes with their own shapes and signature pieces (plan step 2), then avatars standing among the furniture instead of always in front of it.

## 2026-12-21: Room themes as places

**Done**
- Each room theme is now its own place, not just a palette. Themes choose a window style, a rug shape, the view outside and their own pieces, all rendered in Blender:
  - Playful: a beanbag and a paper-star garland over the window.
  - Cosy cottage: oak beams and posts, a wooden window with a flower box, a reading nook (knitted pouf, books, a mug), a wreath on the door. Stage colour moved from brown to forest green.
  - Pastel dream: a cloud-shaped rug, a gold heart mirror, a fluffy pouf with cloud cushions.
  - City loft: a black steel window, copper pipes, a record player on a crate. Teal sofa with mustard and brick-red cushions.
  - Beach house: a brass porthole (the view is clipped round to match), a surfboard, a life ring, an oval jute rug.
  - Monsoon (new): jade jaali walls, terracotta and cream tiles, a marigold sofa with rani pink and indigo cushions, painted shutters, rain outside, potted plants, chai for two on the table, a marigold garland over the door, a brass lantern that glows at night.
- One small moving thing per theme (clouds, waves, rain, city lights, fairy lights, neon, lantern), off for reduced motion and in the theme picker.

**Decisions**
- Signature pieces only go where nothing is tapped or walked to, so tap areas and the walk area didn't change.
- Each moving piece owns a small timer and redraws on its own; the furniture image never redraws for it.
- A wall cloud and rainbow for Pastel was tried and dropped: the gap between the window and the photos was too narrow for it to read.
- Door trim pieces no longer overlap (overlapping faces rendered as a dark notch at the corner).
- No migration: `couples.room_theme` only checks the name's shape.

**Checked**
- In the browser: every theme by day and at night (lamp, fairy lights, neon and lantern glow), the rain moving on Home with Monsoon chosen, and that the timers stop when the room goes away. 341 app tests pass, including new ones that draw every theme at every time of day and check the theme data.
- Not checked on an Android phone yet, including how the moving pieces feel on an older phone.

**Next**
- Avatars among the furniture (plan step 3).

## 2026-12-21: Avatars among the furniture

**Done**
- Avatars can now stand behind the coffee table and the gym rack, which are drawn back over them. Both pieces are cut out of each theme's render.
- Walks go round the table and the rack instead of through them. A tap on the furniture walks you to the floor beside it.
- Poses: sitting (feet dangling from the seat) and waving. Tap the sofa to sit.
- Where you rest without being moved: both on the sofa in the evening (with a heart over you when you're both sitting), your partner by the fridge when they've left you an unread note, and at the door in long-distance mode.
- Softer, two-layer contact shadows.

**Decisions**
- Only the table and the gym rack are cut out. Everything else is outside the walk area, so an avatar can never be behind it, and the room stays one picture.
- The first "who's in front" check treated an avatar as a flat card at its own depth. That put avatars behind the table while they were walking along its front edge. The rule now is simpler: you're in front of a piece if you're past its front or left face.
- The cut-outs are rendered with the floor and walls still bouncing light but hidden from the camera. Without that they came out about 8 levels darker than the room picture.
- Spots stay on each phone; sitting down doesn't move your partner's avatar on their phone. Sharing positions would need realtime presence, which isn't worth it for this.

**Checked**
- In the browser: sitting together in the evening with the heart, the partner waving by the fridge with an unread note and at the door in long-distance mode (switched back off after), walking round and behind the table, the gym rack covering your legs at the plant, sitting down by day. 354 app tests pass, including new ones for routes, hiding behind furniture, resting spots and poses.
- Not checked on an Android phone yet, including the tinted cut-outs (React Native's `tintColor`) at night.

**Next**
- Avatar system v2 (plan step 4): the new art gets approved before anything is built.

## 2026-12-21: Avatars, furniture and labels

**Done**
- Avatars no longer walk among each theme's floor pieces along the right wall (Monsoon's plants, Pastel's pouf, Playful's beanbag, the loft's record crate, the beach surfboard, the cottage nook). These are part of the room picture, so an avatar standing there was drawn over them.
- More room in front of and to the left of the coffee table. An avatar is much taller than the table, so standing close to its front edge put the body across the table top and looked like walking over it.
- Room labels are drawn above the avatars and fade while someone stands under one, so "Date deck" and the others are never hidden.

**Decisions**
- One blocked strip along the right wall covers every theme, rather than a footprint per theme from the render script. All six themes already put their floor pieces in that strip (the render script keeps them there on purpose), and one rule is easier to test. A future theme's floor pieces must stay inside it; the comment in `walking.ts` says so.
- Labels fade rather than move. Moving them would change where they can be tapped.
- No re-render was needed: only walking and drawing order changed.

**Checked**
- In the browser with Monsoon: walking from the front-left of the table to beside the partner goes round it with space, a tap among the plants stops in front of them, and the date deck label fades while you stand at the table. 359 app tests pass, including new ones for the right-wall strip, the table clearance, every object still being reachable and the label overlap.
- Not checked on an Android phone yet.

**Next**
- Avatar system v2 (plan step 4) in the chosen style: parts modelled and lit in Blender, moved by a jointed 2D rig, with outfit packs downloaded only when worn.

## 2026-12-21: Shaded avatars on a rig

**Done**
- Replaced the flat vector avatar with Blender-shaded parts on a jointed rig (`ShadedAvatar`), in the room and in the avatar maker. Same looks and options, so no database change.
- `tools/avatar-art/` renders every part in grey with colour masks and a combined shading overlay, and packs one WebP sheet per item (46 sheets, 800 KB in total).
- Colours are applied on the device by tinting the masks, so one set of art covers every colour.
- Movement lives in `features/avatar/rig.ts`: walk cycle, sitting and standing up, breathing, blinking, and timed moves with easing.
- Couple moments in `moments.ts` play while the room is idle, with floating hearts, stars and notes. Your partner waves when Home opens.
- The maker's preview breathes, waves hello and bounces when you change something.
- Removed `AvatarFigure`.

**Decisions**
- *Tint grey art instead of rendering every colour.* Eight skin tones, eleven hair colours and eight top colours would multiply the art many times over. The tinted result was checked against renders in the real colour and differs by a few levels at most.
- *React Native's own `Animated` with one frame loop, not Reanimated.* The pose maths is plain TypeScript we can test, the rig only needs transforms, and setting values directly skips React rendering. Reanimated is installed but nothing uses it yet.
- *The face stays vector.* Expressions, blinks and talking change often, and redrawing a small SVG is cheaper than more sheets.
- *Moments only when you're both free and close enough.* Tapping to walk ends any moment, so the room never fights you.

**Checked**
- Typecheck, lint and format are clean, and all 380 tests pass. New tests cover the rig maths, moves, walking, blinking, moment picking, art coverage for every combination of options, and colour lighting.
- In the web app: the maker preview and every hairstyle thumbnail render. In the room, an avatar walks to the sofa and sits and faces the other person. Solo moments play (a dance with notes, a stretch), and so do moments together: standing next to each other, one leans in and a star floats up.

**Not yet checked**
- Android and iOS, where `tintColor` and zero-size joint views should behave the same but haven't been tried.
- Each moment frame by frame. The sofa moments were picked by the tests but not watched in the browser.

**Next**
- Download outfit packs on demand.
- More outfits and a bigger maker (build, height, separate tops and bottoms, shoes, headwear).

## 2026-12-21: Avatar outfits downloaded when worn

**Done**
- The app now ships only a half-size preview of each avatar item (384 KB for all 46, down from 804 KB). Full-detail sheets live on the web app under `/avatar-packs/` and are fetched when an avatar is shown full size: in the room, or in the maker's big preview.
- Picking something in the maker fetches just that item. Thumbnails never download; they use the previews.
- `packs.ts` keeps one download per item: on a phone in the app's documents folder (sheets from older art are deleted), on the web in the browser cache, which the service worker now keeps for offline use. `/avatar-packs/*` is served with a one-year immutable cache header.
- Sheet names include a content hash, written by `tools/avatar-art/render.sh`, so a re-rendered item is a new file and nothing goes stale.
- Phone builds get the site's address from `EXPO_PUBLIC_SITE_URL` (added to `eas.json` and `.env.example`). Without it they show previews only.
- Loosened the head close-up so the afro fits its thumbnail.

**Decisions**
- *Ship previews of everything rather than nothing.* An avatar always appears straight away, offline too, and the maker's thumbnails need every option anyway. The full sheets are where the size goes, and those are only fetched for what's worn.
- *Host the sheets on our own site.* They're generic art with no personal data, so they don't belong in a private storage bucket. Serving them from the web app keeps one origin and one deploy.

**Checked**
- Typecheck, lint, format and all tests pass, including new tests for downloading once, reusing a saved sheet, clearing old versions, retrying after a failure, refusing an empty download, and builds without the site address.
- iPhone simulator (Expo Go, on a temporary test screen): the shaded avatars render with the right colours, the joints bend, and the hug, high five, arm round and stretch play. Full sheets downloaded and were saved with no partial files left over.
- Web: Home fetched only the 7 sheets the two of you wear; the maker's thumbnails fetched nothing; picking long hair fetched just that hairstyle.

**Not yet checked**
- Android (there's no Android SDK on this machine). It needs build 11 on a phone.

## 2026-12-23: A calmer, game-like look; Home is just for today

**Done**
- New type: Baloo 2 for titles and headings, Figtree for text. Caveat stays for handwritten notes. Fraunces and Nunito are gone.
- Buttons are now keys with a solid edge they sink onto when pressed. Cards lost their outline for a soft shadow, or a hairline in dark mode and in themes without shadows. Corners are rounder.
- The daily cards on Home get soft tints of the theme's own accent colours: the question is pink, notes blue, places lavender.
- List rows show their icon on a small tinted tile. The tab bar marks the current tab with a filled pill.
- Our places uses line icons instead of emoji. The question card dropped its emoji too; the streak now reads "4 days in a row".
- Home now keeps only daily things: the room, the question, notes, our places (or the long-distance card) and what's coming up. The couple card, recap, "Make your avatar" card, recovery code, install card and theme row moved to the Us tab. Appearance in Us now shows the current theme.
- Rewrote the design direction in the product requirements to match (see ARCHITECTURE §9).
- Android build 11 (internal APK) started from main for testing on a phone.

**Decisions**
- *Calmer than the first mock-up.* The preview used loud sunflower, coral and mint blocks. We kept its structure and its key buttons, but the colours are low-saturation tints, so the room stays the boldest thing on screen.
- *App themes and room themes stay separate,* and all six app themes are kept. Rather than hand-picking new colours for each, the key edges and the tints come from each theme's palette (`theme/paint.ts`). That means no database change, and nobody's chosen theme changes.
- *Tints are checked, not eyeballed.* A test runs every theme, light and dark, and requires text, muted text and links to stay at 4.5:1 or better on each tint. Midnight Letters' navy is already very dark, so its key edge is subtle; the edge is only a depth cue, so its check is 1.4:1 against the key.

**Checked**
- Typecheck, lint, format and all tests pass, including the new colour tests.
- In the browser at phone size: Home, the Us tab, and Appearance in dark mode.

**Dependency fixes**
- New advisories published overnight in `plist` (reached through Expo's build-config tools), and in `domutils` and `css-what` (reached through `react-native-svg`'s optional CSS support). That made CI's production audit fail on every branch.
- The fixes exist only in new majors, so `package.json` now has `overrides` for `plist` ^5.0.1, `css-select` ^7, `css-what` ^8.1 and `domutils` ^4.1.2. They're ES modules, which the packages using them load with `require`; current Node handles that.
- Checked that generating the iOS project still writes a valid Info.plist, the web build exports, and every test passes. css-select 7 still exports the same default function `react-native-svg` calls, and we don't use that CSS path anyway (`react-native-svg/css` isn't imported).
- Remove these overrides once Expo and react-native-svg depend on the fixed versions themselves.

**Next**
- Carry the new look through the other screens: Memories, Plans, Discover, letters and settings. Replace the remaining emoji in the interface with line icons.

