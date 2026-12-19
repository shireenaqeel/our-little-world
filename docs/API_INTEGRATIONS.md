# External Services and API Integrations

Status: **Proposed (Phase 0)**. Every integration sits behind an interface in `src/services/` (client) or `supabase/functions/_shared/` (server), so a provider can be replaced without touching features. There's no scraping and no bypassing of provider auth. Mock adapters, when used in development, are named `Mock*` and never shown as real data.

## Summary

| Service | Used for | Credentials needed | Where they live | Cost for 2 users | Approval needed |
| --- | --- | --- | --- | --- | --- |
| Supabase | Auth, DB, storage, realtime, functions, cron | Project URL, publishable key (client); secret key (server) | `.env` / GitHub Actions (client-safe only); Edge Function secrets | Free tier to start; Pro $25/mo when storage grows | No |
| Cloudflare Pages | Hosting the iPhone web app | Cloudflare account; scoped deploy token | GitHub Actions secret | Free | No |
| Web Push (VAPID) | iPhone web app push notifications | VAPID key pair (we generate it) | Public key: `.env`; private key: Edge Function secret | Free (delivered by Apple's push service) | No |
| Maps *(v1.1)* | Map display | Depends on the JS library chosen | Edge Function secret if a secret key is needed; public keys restricted to our domain | Free tiers available | No |
| Geocoding *(v1.1)* | Place search | The map provider's geocoding API | Edge Function secret if needed | Free tier | No |
| YouTube oEmbed | Video link previews | None | n/a | Free | No |
| Spotify oEmbed | Song/playlist previews | None | n/a | Free | No |
| Instagram (Meta oEmbed) | Reel/post previews | None for public content (tokenless since June 2026) | n/a | Free | No (App Review only for higher limits) |
| Pinterest | Pin previews | None (public metadata) | n/a | Free | No |
| Custom SMTP (e.g. Resend, Postmark) | Auth emails: confirm, reset | SMTP credentials | Supabase Auth settings | Free tier is enough | Domain verification (needs a domain) |
| Google Calendar API *(later)* | Optional sync | OAuth client | Edge Function secrets + per-user tokens in Vault | Free | OAuth consent screen verification |
| Apple / Android calendars *(later)* | Add events to the phone's calendar | None: a private ICS subscription feed | n/a | Free | No |

## A. Supabase

- Client: `@supabase/supabase-js` with the **publishable key** and the encrypted session storage adapter (SECURITY.md §5).
- Server: Edge Functions get the **secret key** from platform-injected env vars. It's used only where RLS must be bypassed deliberately (notifications, account deletion, export). Invitation acceptance doesn't need it: it's a security-definer database function.
- Realtime: `postgres_changes` subscriptions per couple. RLS is applied to change events, so a user only receives rows they could select.
- Scheduling: `pg_cron` runs `send-notifications` every minute via `pg_net`. The job is idempotent (unique key on `notification_logs`), so a missed or double run is harmless. **Content unlocking doesn't depend on the job** (see ARCHITECTURE.md §1).
- Limits to watch on Free: 500 MB database, 1 GB storage, 5 GB egress, 50 MB max upload, project pauses after 7 days of inactivity, max 2 projects. Pro ($25/mo) removes the pause and raises storage/egress. Photos are compressed (~300–600 KB each), so 1 GB holds roughly 2 000 photos. Video fills it much faster.
- Email: Supabase's built-in email sender is meant for testing and is heavily rate-limited, so production needs custom SMTP for sign-up confirmations and password resets.

## B. Push notifications

One `send-notifications` Edge Function decides *what* to send (preferences, quiet hours, idempotency) and sends it to each of the person's devices: Web Push for the installed web app, Expo's push service for the Android and iPhone apps. It's called every minute by `pg_cron` with a shared secret (`x-cron-secret`), not by the app, so JWT verification is off for it in `config.jsonc`.

Secrets (Edge Function): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a `mailto:` contact for the push services), `NOTIFY_CRON_SECRET`. Vault (database): `notifications_function_url`, `notifications_cron_secret` (the same value as `NOTIFY_CRON_SECRET`). Until the Vault entries exist the cron job does nothing.

### B1. Web Push (both phones)

- Works in Chrome on Android, and on iPhone (iOS 16.4+) **only once the web app has been added to the Home Screen**. A Safari tab can't subscribe.
- Permission must be requested from a direct tap (required on iPhone, good manners on Android), so onboarding has an "Enable notifications" step with a button. It's never requested automatically.
- The page subscribes with our VAPID public key; the subscription (endpoint + keys) is saved to `push_subscriptions` (`platform = 'web'`).
- The Edge Function signs with the VAPID private key and encrypts the payload (RFC 8291) using `npm:web-push`. Verified locally against FCM (a made-up token got 404 and the device was removed); delivery to real phones still has to be checked.
- The service worker shows the notification and, on tap, focuses the app and navigates to the payload's route.
- Endpoints that return 404/410 (e.g. the icon was removed) are disabled.
- App icon badges (Badging API) are available once notifications are allowed and can show unopened letters.

### B2. Expo push (Android and iPhone apps)

- `expo-notifications` asks for permission from a tap, gets an Expo push token and saves it to `push_subscriptions`.
- The sender posts to `https://exp.host/--/api/v2/push/send`; Expo forwards to FCM (Android) or APNs (iPhone).
- This needs store credentials on the Expo project: an FCM v1 service account key for Android, and an APNs key (Apple Developer Program) for iPhone. Without them the app says push isn't available yet and everything still appears in the in-app list.
- Tapping a notification opens the `route` from its data.

### Rules
- Quiet hours and per-module toggles are applied server-side before sending. Notification bodies never include private content.

## C. Maps *(v1.1)*

- A JS map library behind a `MapProvider` interface. Options to evaluate when the feature starts: MapLibre GL JS with a free-tier tile provider, or Mapbox GL JS (free tier, card on file). Google Maps JavaScript API is billed per map load beyond its free usage, so it's the last choice.
- Place search: the chosen map provider's geocoding API, proxied through an Edge Function if it needs a secret key.
- Location permission is "when in use" only, requested on first tap of "use my location". No background location.

## D–G. Link previews (Instagram, Pinterest, YouTube, Spotify, general web)

Flow: the app saves the URL immediately (works with no preview) → calls the `link-preview` Edge Function → the function picks an adapter by host:

| Host | Adapter | Endpoint |
| --- | --- | --- |
| youtube.com, youtu.be | `YouTubeOEmbed` | `https://www.youtube.com/oembed?url=…&format=json` |
| open.spotify.com | `SpotifyOEmbed` | `https://open.spotify.com/oembed?url=…` |
| instagram.com | `MetaOEmbed` | Meta `instagram_oembed` endpoint (tokenless for public posts) |
| pinterest.* | `OpenGraph` (via Pinterest's public page metadata) | n/a |
| anything else | `OpenGraph` | Fetch HTML (SSRF-guarded), read `og:*` / `<title>` only |

- Only text fields + thumbnail URL are stored (`link_previews`). Embed HTML is discarded.
- Private, deleted or login-walled posts → `status = 'unavailable'` → the app shows a clean fallback card with the domain, URL and the user's own title/notes.
- Results are cached per couple, and refreshes are rate-limited.
- **Share-to-app:** on Android, the installed web app can appear in the share sheet through the Web Share Target API in the manifest (v1.4). iPhone web apps can't be share-sheet targets, so on iPhone the flow is "copy link" → tap **Paste link** in the app, which reads the clipboard after a tap.

## Our places (call, watch and listen links)

No API: you paste a link once (a Google Meet, Zoom, FaceTime or Teams room; a Teleparty, Discord or Rave watch room; a Spotify Jam or playlist) and the app opens it with the system's link handler, which hands off to the installed app where there is one. Links must be `https://` (checked in the app and by a database constraint), so nothing like `javascript:` can be stored. The service name shown ("Google Meet", "Spotify") is read from the host name.

**Spotify "now playing" (not built):** showing what each of you is listening to needs the Spotify Web API with OAuth (PKCE, so no client secret in the app) and a Spotify developer app registered by the owner. Apps start in development mode, limited to 25 named users; going wider needs Spotify's extended quota approval. Spotify Jam sessions can't be started through the API, so the saved Jam link stays the way to listen together.

## H–J. Later integrations

- **Google Calendar:** OAuth 2.0 with PKCE. Refresh tokens stored server-side in Supabase Vault, never on the device. Sync runs in an Edge Function. Needs Google OAuth consent screen setup; with only two test users, "testing" mode is enough.
- **Apple Calendar:** a web app can't access the device calendar. Instead, offer a private, tokenised **ICS subscription feed** (served by an Edge Function, revocable) that the iPhone Calendar app subscribes to.
- **Transactional email** beyond auth (e.g. "letter unlocked" emails) is optional and uses the same SMTP provider.

## Accounts the owner needs to create

Credentials are entered directly into the relevant dashboard / `.env` / GitHub secrets by the owner and are never pasted into chats, issues or commits.

1. Supabase account → **staging** and **production** projects.
2. Cloudflare account (free) → one Pages project for the web app.
3. SMTP provider + a domain for sending auth emails (M7).
4. *(v1.1)* Map provider account, depending on the library chosen.

**No Apple Developer account is needed.** The iPhone gets the web app.
