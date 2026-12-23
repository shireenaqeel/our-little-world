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
| Someone reading the web app's JavaScript | Gets the Supabase URL, publishable key and VAPID public key. That must be harmless. |
| Someone with a stolen, unlocked phone | Partially mitigated (§5). |
| Supabase / Expo / Apple / Google (processors) | Trusted infrastructure. Content isn't end-to-end encrypted (see §8). |

## 3. Threat model

| # | Threat | Mitigation |
| --- | --- | --- |
| T1 | Another account reads a couple's data by changing an ID in a request | RLS on every table keyed on `private.is_member(couple_id)`. IDs are random UUIDs, but security doesn't depend on that. |
| T2 | Partner reads the other's private entry | RLS `visibility = 'shared' or created_by = auth.uid()`. Only the author can change visibility (trigger). |
| T3 | Recipient opens a locked letter early via the API | Content in a separate table with an RLS policy on `unlock_at <= now()`, evaluated by the DB clock, not the device clock. Same for gifts, boxes, capsules and gratitude rounds. A little note sent as a surprise for later is hidden from the recipient by RLS on `deliver_at <= now()`, and so is its notification (`scheduled_for <= now()`). |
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
| T14 | Abuse of Edge Functions (spam invites, preview flooding, export spam) | Per-user sliding-window rate limits in `private.rate_limit_events`, plus JWT verification on every function. Little notes are capped at 100 per person a day by an insert trigger, so a runaway client can't flood the partner with pushes. |
| T15 | Malicious deep link triggers an action | Deep links only navigate; they never perform a mutation without a user tap. Routes are resolved after the auth gate. |
| T16 | Location leaks through photo EXIF | Photos are re-encoded client-side before upload, which drops the original metadata. Verified for avatars on the web build: a photo tagged with GPS coordinates and camera make/model came out with only size and colour-space tags. Location is attached only when the user explicitly adds it. |
| T17 | Session theft from device storage | Session encrypted at rest (§5). Supabase Auth refresh-token rotation and reuse detection are on. |
| T18 | Weak passwords / credential stuffing | Supabase Auth minimum length 10 with letters and digits, leaked-password protection when available on the plan, Auth's built-in rate limits, email confirmation required, password changes need a recent sign-in. Confirmation and reset emails carry a 6-digit code rather than a link: a Home Screen web app on iPhone can't receive links from Mail, and a code can't be opened by an email scanner. Codes expire and resends are limited to one a minute. |
| T19 | Account deletion destroys the partner's shared memories | Explicit retention model (§7), confirmed in the UI before deletion. |
| T20 | Notification content visible on the lock screen | Notification bodies stay generic for sensitive kinds ("A letter is waiting for you 💌") and never include letter text or private content. |
| T21 | Vulnerable dependencies | Expo SDK kept current, `npm audit` each phase (CI fails on high), Dependabot alerts on the repo. Where a fix exists only in a newer major of a package we don't depend on directly, `overrides` in `package.json` pins it; see the DEVLOG for each one. |
| T22 | **Public web URL**: strangers find the sign-up page and create accounts | Sign-up is open to any email address (decided 2026-12-12). A new account can't sign in until its email is confirmed with a code (temporarily off on the live project since 2026-12-17 while the Gmail login is fixed, so for now someone could register an address that isn't theirs), and it can only start its own space or join one with an invite code: RLS gives it nothing of any other couple's. Sign-up and email sending are rate-limited by Supabase Auth (30 emails an hour project-wide, one code per address a minute). The "before user created" hook backed by `private.allowed_signup_emails` is kept but switched off; turning it back on in `supabase/config.jsonc` restores invite-only sign-up. Auth CAPTCHA (Turnstile) is the next step if sign-ups are abused. |
| T23 | **XSS in the web app steals the session** (web sessions live in browser storage) | Strict Content-Security-Policy: `script-src 'self'` with no inline scripts or `eval`, `connect-src` limited to the Supabase project and push endpoints, `img-src` limited to self, Supabase storage and known thumbnail CDNs. No `dangerouslySetInnerHTML` (lint rule). All user text rendered as text. |
| T24 | Clickjacking / framing of the web app | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |
| T25 | Service worker caches private data that outlives sign-out | The service worker caches only the static app shell and bundled theme assets. API responses and signed media URLs are never cached by it. The IndexedDB query cache is wiped on sign-out. |
| T26 | Malicious or stale service worker | Served from our origin only, `no-cache`, versioned caches cleared on activate, network-first for pages so a new deploy is picked up on the next open, and a kill-switch: deploying a no-op worker replaces a broken one. |
| T27 | Web Push subscription hijack or spoofed pushes | VAPID private key exists only in Edge Function secrets. Subscriptions are stored per user under RLS. Payloads are generic (T20) and carry only a route. |
| T29 | Locked out with no access to email, or someone abusing the backup way in | **Recovery codes** instead of security questions: in a couples app the partner usually knows the answers to "first pet" questions, so those would let one partner take over the other's account. A recovery code is 12 random characters (60 bits), shown once, stored only as a bcrypt hash, and works once. Making one needs the current password, so a borrowed unlocked phone isn't enough. Using one sets a new password (same rules as Auth), signs out every device and issues a new code. Unknown emails, unconfirmed accounts and wrong codes get the same answer. Five wrong tries lock code use and the password check for an hour. Known gap: no email is sent when a code is used yet. |
| T28 | Hosting account or deploy token compromise | Deploy token is scoped to the one Pages project, stored only in GitHub Actions secrets, and 2FA is on for the hosting, GitHub and Supabase accounts. |

## 4. Keys and secrets

| Value | Where it lives | Ships in app? |
| --- | --- | --- |
| Supabase URL | `.env` → `EXPO_PUBLIC_SUPABASE_URL`; GitHub Actions for deploys | Yes (harmless) |
| Supabase publishable key (`sb_publishable_…`) | `.env` → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; GitHub Actions for deploys | Yes (RLS-limited, same as the legacy anon key) |
| Supabase secret key (`sb_secret_…`) | Supabase Edge Function secrets only (`SUPABASE_SECRET_KEY`, injected by the platform) | **Never** |
| Web Push VAPID **public** key | `.env` → `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | Yes (public by design) |
| Web Push VAPID **private** key | Edge Function secret only (`VAPID_PRIVATE_KEY`); locally in `supabase/functions/.env` (git-ignored) | **Never** |
| Notification cron secret | Edge Function secret `NOTIFY_CRON_SECRET` and Vault `notifications_cron_secret`; locally in `supabase/functions/.env` | **Never** |
| Cloudflare Pages deploy token | GitHub Actions secret only | **Never** |
| SMTP credentials (custom email) | Supabase Auth settings (dashboard) | **Never** |
| Native build config (Supabase URL + publishable key) | Expo project environment variables (`production`, `preview`); the key is marked sensitive so build logs hide it | Yes (same public values as the web app) |
| Android signing key (upload keystore) | Generated and held by Expo's credential store for the project. Every update must be signed with it, so it is never deleted; `eas credentials` can download a backup. | **Never** |

Rules:
- `.env*` files are git-ignored (except `.env.example`, which holds placeholders only).
- `app.config.ts` reads `process.env` and never inlines values.
- CI uses only a local Supabase (`supabase start`) and needs no production secrets.
- If any secret is ever committed: rotate it first, then purge it from history.
- We use Supabase's new publishable/secret keys from the start. The legacy `anon` / `service_role` JWT keys are being deprecated by end of 2026 and will be disabled on our projects.

## 4a. Hosted project setup

- The production project lives in its own Supabase organisation, so access to other projects never implies access to this one.
- The database password was generated randomly and is kept only in the owner's macOS Keychain; it isn't in any file or chat.
- Auth settings are applied from `supabase/config.jsonc` (`remotes.production`) with `supabase config push`, so the hosted settings are reviewable in git. The SMTP user and password come from the environment, so run a full push only through `scripts/setup-email.sh` (or with both set), otherwise it would overwrite them; check `supabase config diff --remote` first.
- The sign-up allowlist hook was switched off on the live project on 2026-12-15 (in the dashboard, under Authentication → Hooks), so any address can sign up. Turning a hook off in the dashboard resets the function's grants to execute-for-everyone; migration `20261218000003` restores them (Auth only). After changing hooks in the dashboard, run `npm run test:db:hosted`: the "users cannot call the sign-up hook" test catches this. The owners' addresses stay in the hosted `private.allowed_signup_emails` table only, never in the repo, in case invite-only sign-up is turned back on.
- The pgTAP security tests run against the hosted database with `npm run test:db:hosted`, each file inside a transaction that is rolled back. 240 pass as of 2026-12-09; afterwards no test users or pgTAP remain on the project.
- Production push keys (VAPID) and the notification cron secret were generated for the hosted project alone, sent straight to `supabase secrets set` and Vault from a throwaway file, and not kept anywhere else. The public VAPID key is in `.env.deploy` for the web build. Rotating means generating a new pair; existing browser subscriptions then have to be turned on again.
- Supabase's free plan won't apply custom email templates while using its built-in sender, and that sender only delivers to members of the organisation. Custom SMTP fixes both: `scripts/setup-email.sh` asks for the Gmail address and app password with hidden input and pushes them straight to Supabase, so they're never written to disk, committed or pasted anywhere.

## 4b. Notifications

- The sender has no user-facing entry point: it accepts only POSTs carrying the cron secret (compared in constant time) and uses the service role only after that check.
- Notification rows are created by database triggers, never by the app, so a member can't send their partner arbitrary text. People can only read their own rows (and only once due) and can only change `read_at`.
- Text names who did something, never what they wrote: letter bodies, gratitude entries, private memories and locked content never appear in a push payload, which passes through Google's, Apple's or Mozilla's servers.
- Push endpoints are restricted to known push services by a database check and re-checked by the sender before any request, so a stored subscription can't make the server call an internal address.
- The service worker and the app open only same-site paths from a tapped notification.

## 5. Sessions on device

- **Both phones (web app):** the session is kept in origin-scoped browser storage. Browsers have no equivalent of a hardware keystore, and encrypting the session with a key that sits in the same browser would add no real protection, so we don't pretend it does. Its protection is the same-origin policy plus the strict CSP (T23), short-lived access tokens, and refresh-token rotation. This is the main trade-off of shipping a web app instead of native apps, and it's acceptable for two users on their own phones.
- **Native apps (Android `.apk`, iOS simulator builds):** a custom storage adapter is used. The session JSON is AES-encrypted with a random key kept in `expo-secure-store` (Android Keystore / iOS Keychain), and the ciphertext is stored in MMKV. SecureStore alone has a ~2 KB value limit, which a session can exceed.
- `autoRefreshToken` is on while the app is in the foreground and paused in the background.
- **Staying signed in:** sessions have no time limit or inactivity timeout, so you stay signed in until you sign out. Access tokens last an hour and are renewed quietly from the rotating refresh token, including when the app is reopened after a long gap (tested by expiring the token and reopening).
- **Saved passwords:** the sign-in, sign-up and reset forms are real `<form>` elements with `username` / `current-password` / `new-password` autocomplete, so Chrome and Safari offer to save and fill the password. The form's submit event is always cancelled, so nothing is posted (and `form-action 'none'` stays in the CSP).
- On iPhone, Safari and the Home Screen app keep separate storage: sign in once inside the installed app.
- Optional (later): app-lock with a passkey.
- Sign-out clears the session, the query cache, signed-URL cache and the push subscription.

## 6. Privacy model

| Data | Who can see it |
| --- | --- |
| `visibility = 'private'` content | Author only |
| `visibility = 'shared'` content | Both members |
| Letter/gift/box/capsule **metadata** | Sender + recipient (so "something is waiting" can be shown) |
| Letter/gift/box/capsule **content** | Sender always; recipient only after unlock |
| Daily question answers | Own always; partner's after answering |
| Gratitude entries | Own always; partner's per round reveal rule |
| Profile (name, photo, avatar look, pronouns, today's mood) | Self + current partner |
| Device tokens, notification logs, personal theme prefs | Self only |

Other commitments:
- **No tracking or analytics SDKs** in the initial release. Crash reporting, if added, will scrub user content.
- **Location is opt-in.** Permission is requested only when the user taps "use my location". There's no background or continuous location.
- **Long-distance mode never reads location.** You pick a city from a built-in list of about 110; only its name and a point rounded to 0.1° (about 10 km) are saved, and only your partner can see them (profiles RLS).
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
- A stolen, unlocked phone with the app signed in exposes what that user can see. A passkey-based re-lock is possible later.
- The web app's session is less hardened than a native app's would be (§5).

## 8a. Web hosting headers

`npm run build:web` writes `dist/_headers` (Cloudflare Pages) with `scripts/web/write-headers.cjs`, using the environment's Supabase URL so each environment only allows its own project:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https://<project>.supabase.co;
  media-src 'self' blob: https://<project>.supabase.co;
  font-src 'self' data:;
  connect-src 'self' blob: https://<project>.supabase.co wss://<project>.supabase.co;
  worker-src 'self'; manifest-src 'self'; object-src 'none';
  base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: no-referrer
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-origin
X-Robots-Tag: noindex, nofollow
```

`index.html`, `sw.js` and the manifest are served `no-cache`. Content-hashed bundles under `/_expo/static/` and avatar outfit sheets under `/avatar-packs/` are cached for a year.

**Avatar outfit downloads.** Phone builds fetch full-detail outfit sheets from the web app's own address (`EXPO_PUBLIC_SITE_URL`, over HTTPS) and keep them in the app's documents folder. Only names listed in the bundled index are ever requested, so nothing a person types or a server sends can choose the path. A download goes to a `.part` file and is only used once it's complete and non-empty. The sheets are generic art with no personal data. They're public on the site like the rest of the app's images, so the requests carry no session.

Relaxations and why:

- `style-src 'unsafe-inline'`: React Native Web injects its generated styles at runtime. Scripts stay strict: the built `index.html` has no inline scripts.
- `connect-src blob:`: on the web, a picked photo is read from a `blob:` URL before it's re-encoded and uploaded. Without it, uploads fail. `blob:` URLs can only refer to data already in the page.
- Thumbnail CDNs are added to `img-src` when link previews land (M6), each one named explicitly.

Kept tight until a feature needs it:

- `Permissions-Policy` denies camera, microphone and location. Choosing a photo uses the file picker, which needs none of them. Voice notes (M3) and "add my location" (M3) will open `microphone=(self)` / `geolocation=(self)` in the same change.
- HSTS has no `preload` until the production domain is final (D8).

Tested (M1): the production build was served with these headers and driven in WebKit with iPhone emulation through sign-in, home, settings and an avatar upload, with zero CSP violations, and the only hosts contacted were the app's origin and the Supabase project.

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
9. Recovery codes: unreadable by every client role, need the password to create, work once, sign out every device, lock after five wrong tries, and don't reveal which emails have accounts.
9. Avatar looks: only known keys and values are accepted (no markup, extra keys or nested data); pronouns are length-limited; the mood time is set by the server only; the partner can read but not change them; outsiders and anonymous users can't read them.
9. A cannot read B's answer before answering.
10. Every `public` table has RLS enabled (catalogue query).
11. While the allowlist hook is on, sign-up with an email not on the list is rejected (the hook itself is tested; it is currently switched off).

Web checks (M1 and M7): security headers present on the deployed site (automated check in CI), CSP blocks inline script, service worker cache contains no API responses after a session, IndexedDB cleared on sign-out.
