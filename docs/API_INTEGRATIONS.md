# External Services and API Integrations

Status: **Proposed (Phase 0)**. Every integration sits behind an interface in `src/services/` (client) or `supabase/functions/_shared/` (server), so a provider can be replaced without touching features. There's no scraping and no bypassing of provider auth. Mock adapters, when used in development, are named `Mock*` and never shown as real data.

## Summary

| Service | Used for | Credentials needed | Where they live | Cost for 2 users | Approval needed |
| --- | --- | --- | --- | --- | --- |
| Supabase | Auth, DB, storage, realtime, functions, cron | Project URL, publishable key (client); secret key (server) | `.env` / EAS env (client-safe only); Edge Function secrets | Free tier to start; Pro $25/mo when storage grows | No |
| Expo / EAS | Android builds, OTA updates, Android push relay | Expo account; push access token | EAS; Edge Function secret | Free tier (limited low-priority builds/month) | No |
| Cloudflare Pages | Hosting the iPhone web app | Cloudflare account; scoped deploy token | GitHub Actions secret | Free | No |
| Web Push (VAPID) | iPhone web app push notifications | VAPID key pair (we generate it) | Public key: `.env`; private key: Edge Function secret | Free (delivered by Apple's push service) | No |
| Google Play Console | Play internal testing (optional) | Developer account | EAS credentials | **$25 one-time** (optional: APK sideload is free) | Identity verification |
| Firebase Cloud Messaging | Android push delivery (via Expo) | FCM V1 service-account JSON | Uploaded to EAS credentials, never in repo | Free | No |
| Maps *(v1.1)* | Map display | Android: Google Maps SDK key. Web: depends on library chosen | EAS env var, key restricted to app package + SHA-1 | Free on Android (Maps SDK for mobile is a no-cost SKU) | No |
| Geocoding | Place search | None (device geocoder via `expo-location`) | n/a | Free | No |
| YouTube oEmbed | Video link previews | None | n/a | Free | No |
| Spotify oEmbed | Song/playlist previews | None | n/a | Free | No |
| Instagram (Meta oEmbed) | Reel/post previews | None for public content (tokenless since June 2026) | n/a | Free | No (App Review only for higher limits) |
| Pinterest | Pin previews | None (public metadata) | n/a | Free | No |
| Custom SMTP (e.g. Resend, Postmark) | Auth emails: confirm, reset | SMTP credentials | Supabase Auth settings | Free tier is enough | Domain verification (needs a domain) |
| Google Calendar API *(later)* | Optional sync | OAuth client | Edge Function secrets + per-user tokens in Vault | Free | OAuth consent screen verification |
| Apple Calendar *(later)* | Optional on-device sync | None (`expo-calendar`, user permission) | n/a | Free | No |

## A. Supabase

- Client: `@supabase/supabase-js` with the **publishable key** and the encrypted session storage adapter (SECURITY.md §5).
- Server: Edge Functions get the **secret key** from platform-injected env vars. It's used only where RLS must be bypassed deliberately (notifications, account deletion, export). Invitation acceptance doesn't need it: it's a security-definer database function.
- Realtime: `postgres_changes` subscriptions per couple. RLS is applied to change events, so a user only receives rows they could select.
- Scheduling: `pg_cron` runs `send-notifications` every minute via `pg_net`. The job is idempotent (unique key on `notification_logs`), so a missed or double run is harmless. **Content unlocking doesn't depend on the job** (see ARCHITECTURE.md §1).
- Limits to watch on Free: 500 MB database, 1 GB storage, 5 GB egress, 50 MB max upload, project pauses after 7 days of inactivity, max 2 projects. Pro ($25/mo) removes the pause and raises storage/egress. Photos are compressed (~300–600 KB each), so 1 GB holds roughly 2 000 photos. Video fills it much faster.
- Email: Supabase's built-in email sender is meant for testing and is heavily rate-limited, so production needs custom SMTP for sign-up confirmations and password resets.

## B. Push notifications

One `send-notifications` Edge Function decides *what* to send (preferences, quiet hours, idempotency) and then hands each message to a channel adapter based on `user_devices.channel`.

### B1. Android: Expo push

- The app registers with `expo-notifications` → Expo push token → `user_devices` (`channel = 'expo'`).
- Only the `send-notifications` Edge Function sends pushes, through the Expo Push API with an **access token** ("enhanced push security" on), so a leaked device token can't be used by anyone else to send pushes.
- Receipts are checked; `DeviceNotRegistered` disables the device row.
- Android needs FCM V1 credentials uploaded to EAS.
- Remote push doesn't work in Expo Go on Android, so we use development builds.

### B2. iPhone web app: Web Push

- Works on iOS 16.4+ **only when the web app has been added to the Home Screen**. A Safari tab can't subscribe.
- Permission must be requested from a direct tap, so onboarding has an "Enable notifications" step with a button. It's never requested automatically.
- The service worker subscribes with our VAPID public key; the subscription (endpoint + keys) is saved to `user_devices` (`channel = 'webpush'`).
- The Edge Function signs with the VAPID private key and encrypts the payload (RFC 8291). We'll pick a Deno-compatible Web Push library in M5 and verify it on a real iPhone before relying on it.
- The service worker shows the notification and, on tap, focuses the app and navigates to the payload's route.
- Endpoints that return 404/410 (e.g. the icon was removed) are disabled.
- App icon badges (Badging API) are available once notifications are allowed and can show unopened letters.

### Both channels
- Quiet hours and per-module toggles are applied server-side before sending. Notification bodies never include private content.

## C. Maps *(v1.1)*

- **Android:** `react-native-maps` (Google Maps SDK: free on mobile, key restricted to the app).
- **iPhone web app:** a JS map library behind the same `MapProvider` interface. Options to evaluate when the feature starts: MapLibre GL JS with a free-tier tile provider, or Mapbox GL JS (free tier, card on file). Google Maps JavaScript API is billed per map load beyond its free usage, so it's the last choice.
- Place search: device geocoding on Android (`expo-location`); on web, the chosen map provider's geocoding API, proxied through an Edge Function if it needs a secret key.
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
- **Share-to-app:** on Android, receiving shared URLs from Instagram/Pinterest/YouTube via the share sheet needs an intent filter (v1.4, via an Expo config plugin such as `expo-share-intent` once checked against our SDK). iPhone web apps can't be share-sheet targets, so on iPhone the flow is "copy link" → tap **Paste link** in the app, which reads the clipboard after a tap.

## H–J. Later integrations

- **Google Calendar:** OAuth 2.0 with PKCE. Refresh tokens stored server-side in Supabase Vault, never on the device. Sync runs in an Edge Function. Needs Google OAuth consent screen setup; with only two test users, "testing" mode is enough.
- **Apple Calendar:** a web app can't access the device calendar. Instead, offer a private, tokenised **ICS subscription feed** (served by an Edge Function, revocable) that the iPhone Calendar app subscribes to. On Android, `expo-calendar` can also write events directly with permission.
- **Transactional email** beyond auth (e.g. "letter unlocked" emails) is optional and uses the same SMTP provider.

## Accounts the owner needs to create

Credentials are entered directly into the relevant dashboard / `.env` / EAS by the owner and are never pasted into chats, issues or commits.

1. Supabase account → **staging** and **production** projects.
2. Expo account (free) → EAS project (Android builds).
3. Cloudflare account (free) → one Pages project for the web app.
4. Firebase project (free) → FCM V1 service account, uploaded to EAS (Android push, M5).
5. SMTP provider + a domain for sending auth emails (M7).
6. *(v1.1)* Google Cloud project → Maps SDK for Android key, restricted to the app.
7. *(Optional)* Google Play Console ($25 one-time). Otherwise Android installs via an APK link from EAS.

**No Apple Developer account is needed.** The iPhone gets the web app.
