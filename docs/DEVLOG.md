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
