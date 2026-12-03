# Our Little World

A private digital world for two: a shared scrapbook, journal, calendar, gifting space, memory archive, bucket list and inspiration board, with a customisable theme store.

It is deliberately **not** a messaging app. It's for shared experiences rather than chat.

**Platforms:** native Android app + installable web app for iPhone (Add to Home Screen), built from one codebase.

## Status

Planning (Phase 0) is done and waiting for sign-off. Start with [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md); progress is tracked in [`docs/DEVLOG.md`](docs/DEVLOG.md).

## Planned stack

- **App:** React Native, Expo, TypeScript, Expo Router, TanStack Query, Zustand
- **Backend:** Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
- **Android:** EAS Build (APK)
- **iPhone:** Expo web export as an installable PWA, hosted on Cloudflare Pages

## Security

- No secrets are committed. Copy `.env.example` to `.env` for local values.
- Server-side secrets live in Supabase Edge Function secrets / EAS secrets only.
- All data access is enforced with Postgres Row Level Security.

## Documentation

| Doc | Purpose |
| --- | --- |
| `docs/DEVLOG.md` | Running log of work, decisions and next steps |
| `docs/ARCHITECTURE.md` | System architecture |
| `docs/DATABASE_SCHEMA.md` | Schema and relationships |
| `docs/API_INTEGRATIONS.md` | External services, keys needed, quotas |
| `docs/SECURITY.md` | Threat model and privacy model |
| `docs/IMPLEMENTATION_PLAN.md` | Phases and milestones |
