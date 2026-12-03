# Our Little World

A private digital world for two: a shared scrapbook, journal, calendar, gifting space, memory archive, bucket list and inspiration board, with a customisable theme store.

It is deliberately **not** a messaging app. It's for shared experiences rather than chat.

## Status

Planning (Phase 0). See [`docs/DEVLOG.md`](docs/DEVLOG.md) for progress.

## Planned stack

- **App:** React Native, Expo, TypeScript, Expo Router, TanStack Query, Zustand
- **Backend:** Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
- **Builds:** EAS Build / Submit for Android and iOS

## Security

- No secrets are committed. Copy `.env.example` to `.env` for local values.
- Server-side secrets live in Supabase Edge Function secrets / EAS secrets only.
- All data access is enforced with Postgres Row Level Security.

## Documentation

| Doc | Purpose |
| --- | --- |
| `docs/DEVLOG.md` | Running log of work, decisions and next steps |
| `docs/ARCHITECTURE.md` | System architecture *(Phase 0)* |
| `docs/DATABASE_SCHEMA.md` | Schema and relationships *(Phase 0)* |
| `docs/API_INTEGRATIONS.md` | External services, keys needed, quotas *(Phase 0)* |
| `docs/SECURITY.md` | Threat model and privacy model *(Phase 0)* |
| `docs/IMPLEMENTATION_PLAN.md` | Phases and milestones *(Phase 0)* |
