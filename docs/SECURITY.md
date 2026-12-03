# Security and Privacy

Status: **Proposed (Phase 0)**. Each control here gets a test (§9) before the feature using it is called done.

## 1. What we're protecting

| Asset | Sensitivity |
| --- | --- |
| Photos, videos, voice recordings | High: intimate, personal |
| Letters, journal-style daily updates, question answers | High |
| Time-locked content (scheduled letters, capsules, surprises) | High: must stay locked until the date |
| Locations (saved places, photo GPS) | High |
| Account credentials and sessions | High |
| Calendar, lists, inspiration | Medium |
| Theme preferences | Low |

## 2. Actors

| Actor | Trust |
| --- | --- |
| Partner A / Partner B | Trusted with *shared* content only. Each must not see the other's *private* content or content that is still *locked*. |
| Any other signed-up account | Untrusted. Must see nothing. |
| Anonymous internet user | Untrusted. Must see nothing. |
| Someone holding a decompiled app binary | Gets the Supabase URL and publishable key. That must be harmless. |
| Someone with a stolen, unlocked phone | Partially mitigated (§5). |
| Supabase / Expo / Apple / Google (processors) | Trusted infrastructure. Content isn't end-to-end encrypted (see §8). |

## 3. Threat model

| # | Threat | Mitigation |
| --- | --- | --- |
| T1 | Another account reads a couple's data by changing an ID in a request | RLS on every table keyed on `private.is_member(couple_id)`. IDs are random UUIDs, but security doesn't depend on that. |
| T2 | Partner reads the other's private entry | RLS `visibility = 'shared' or created_by = auth.uid()`. Only the author can change visibility (trigger). |
| T3 | Recipient opens a locked letter early via the API | Content in a separate table with an RLS policy on `unlock_at <= now()`, evaluated by the DB clock, not the device clock. Same for gifts, boxes, capsules and gratitude rounds. |
| T4 | Partner reads the other's daily-question answer without answering | RLS requires the caller's own response on the same assignment. |
| T5 | A third person joins a full workspace | Membership changes only via `accept_invitation` in one transaction with a row lock, a constraint trigger capping active members at 2, and a partial unique index (one active workspace per user). |
| T6 | Invitation code brute-forced or reused | 128-bit random tokens, only the SHA-256 hash stored, 72 h expiry, single use, one live invite per couple, attempts rate-limited per user. |
| T7 | Direct download of a private photo | Private buckets only. Reads go through `can_read_object`, which inherits the owning row's RLS. Signed URLs expire in 1 h. Storage listing reveals only what the caller can already read. |
| T8 | Upload into another couple's folder, or overwrite a file | Insert policy checks membership and row ownership of the path. No update policy, so files are immutable. |
| T9 | Theme assets used to reach other storage | User theme uploads live in the couple's folder under the same policies. `theme_assets` checks prevent cross-couple references. Bundled assets ship inside the app binary. |
| T10 | A leaked key gives database access | Only the publishable key is in the app (RLS applies). The secret key exists only in Edge Function secrets. Keys are rotated via the Supabase dashboard if exposure is suspected. |
| T11 | Secrets committed to git | `.gitignore`, `.env.example` placeholders, a local pre-commit scan, and a CI secret scan (gitleaks) on every push. |
| T12 | SSRF through the link-preview fetcher | Edge Function allows only `https`, resolves DNS and rejects private/loopback/link-local ranges, follows at most 3 redirects (re-checked each hop), 5 s timeout, 1 MB body cap, uses provider oEmbed endpoints when one matches. |
| T13 | XSS / script injection via link previews or user text | Embed HTML is never stored or rendered. Only title/author/thumbnail text is saved. All user text renders as plain text (no HTML/Markdown injection). No WebView renders untrusted HTML. |
| T14 | Abuse of Edge Functions (spam invites, preview flooding, export spam) | Per-user sliding-window rate limits in `private.rate_limit_events`, plus JWT verification on every function. |
| T15 | Malicious deep link triggers an action | Deep links only navigate; they never perform a mutation without a user tap. Routes are resolved after the auth gate. |
| T16 | Location leaks through photo EXIF | EXIF (including GPS) is stripped client-side before upload. Location is attached only when the user explicitly adds it. |
| T17 | Session theft from device storage | Session encrypted at rest (§5). Supabase Auth refresh-token rotation and reuse detection are on. |
| T18 | Weak passwords / credential stuffing | Supabase Auth minimum length 10, leaked-password protection when available on the plan, Auth's built-in rate limits, email confirmation required. |
| T19 | Account deletion destroys the partner's shared memories | Explicit retention model (§7), confirmed in the UI before deletion. |
| T20 | Notification content visible on the lock screen | Notification bodies stay generic for sensitive kinds ("A letter is waiting for you 💌") and never include letter text or private content. |
| T21 | Vulnerable dependencies | Expo SDK kept current, `npm audit` each phase, Dependabot alerts on the repo. |

## 4. Keys and secrets

| Value | Where it lives | Ships in app? |
| --- | --- | --- |
| Supabase URL | `.env` → `EXPO_PUBLIC_SUPABASE_URL`; EAS env vars | Yes (harmless) |
| Supabase publishable key (`sb_publishable_…`) | `.env` → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; EAS env vars | Yes (RLS-limited, same as the legacy anon key) |
| Supabase secret key (`sb_secret_…`) | Supabase Edge Function secrets only (`SUPABASE_SECRET_KEY`, injected by the platform) | **Never** |
| Expo push access token | Edge Function secret | **Never** |
| Google Maps Android key | EAS env var, injected into `app.config.ts` at build time; restricted in Google Cloud to the app's package name + signing SHA-1, and to the Maps SDK for Android only | Yes (restricted) |
| SMTP credentials (custom email) | Supabase Auth settings (dashboard) | **Never** |
| Apple / Google signing credentials, FCM service account | EAS credentials service | **Never** |

Rules:
- `.env*` files are git-ignored (except `.env.example`, which holds placeholders only).
- `app.config.ts` reads `process.env` and never inlines values.
- CI uses only a local Supabase (`supabase start`) and needs no production secrets.
- If any secret is ever committed: rotate it first, then purge it from history.
- We use Supabase's new publishable/secret keys from the start. The legacy `anon` / `service_role` JWT keys are being deprecated by end of 2026 and will be disabled on our projects.

## 5. Sessions on device

- Supabase JS session persistence uses a custom storage adapter. The session JSON is AES-encrypted with a random key kept in `expo-secure-store` (Keychain / Keystore), and the ciphertext is stored in MMKV. SecureStore alone has a ~2 KB value limit, which a session can exceed.
- `autoRefreshToken` is on while the app is in the foreground and paused in the background.
- Optional (later): app-lock with biometrics via `expo-local-authentication`.
- Sign-out clears the session, the query cache, signed-URL cache and push token registration.

## 6. Privacy model

| Data | Who can see it |
| --- | --- |
| `visibility = 'private'` content | Author only |
| `visibility = 'shared'` content | Both members |
| Letter/gift/box/capsule **metadata** | Sender + recipient (so "something is waiting" can be shown) |
| Letter/gift/box/capsule **content** | Sender always; recipient only after unlock |
| Daily question answers | Own always; partner's after answering |
| Gratitude entries | Own always; partner's per round reveal rule |
| Profile | Self + current partner |
| Device tokens, notification logs, personal theme prefs | Self only |

Other commitments:
- **No tracking or analytics SDKs** in the initial release. Crash reporting, if added, will scrub user content.
- **Location is opt-in.** Permission is requested only when the user taps "use my location". There's no background or continuous location.
- **Data export:** the `export-data` Edge Function builds a ZIP (JSON per table + media) of everything the user can see, available via a short-lived signed URL.
- Lock-screen notifications don't reveal content (T20).

## 7. Account deletion and leaving

Proposed default (needs confirmation, see IMPLEMENTATION_PLAN.md "Decisions needed"):

1. **Private content** authored by the deleting user is deleted (rows + media).
2. **Shared content** they created stays in the workspace for the partner, with `created_by` set to null (shown as "former member"). Before confirming, the UI offers "also delete everything I shared".
3. **Letters/gifts they sent** stay with the recipient. Unopened scheduled items they sent are deleted.
4. Their membership row is removed, so the partner can invite someone again only by creating a new workspace (the old one becomes single-member, read/write for the remaining partner).
5. Auth user, profile, devices and notification logs are deleted.

Deletion runs in the `delete-account` Edge Function (needs the secret key), after re-authentication, inside a transaction for DB rows, followed by storage cleanup with retry.

## 8. Honest limitations

- Content is **not end-to-end encrypted**. It's encrypted in transit (TLS) and at rest by Supabase, and the project owner can technically read the database. Time-locks are an *access restriction enforced by the backend*, not cryptographic secrecy, and the app will never describe them otherwise.
- Link thumbnails load directly from the provider's CDN, which exposes the viewer's IP to that provider.
- A stolen, unlocked phone with the app signed in exposes what that user can see. Biometric app-lock is planned as a later option.

## 9. Security tests (required)

pgTAP suites in `supabase/tests/` run locally and in CI with three users (A, B in one couple; C unrelated):

1. A cannot read B's private daily update / memory / journal entry.
2. C cannot read anything in A & B's workspace (every table).
3. C cannot join A & B's full workspace, even with a valid token.
4. A cannot open a letter from B before `unlock_at` through a direct query or RPC.
5. Private storage objects are inaccessible without auth, to C, and (for private/locked items) to the partner.
6. Deleting A keeps B's shared content and A's shared content per §7.
7. C cannot change A & B's workspace theme. B can.
8. A theme asset row can't reference another couple's storage path.
9. A cannot read B's answer before answering.
10. Every `public` table has RLS enabled (catalogue query).
