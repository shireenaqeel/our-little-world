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
