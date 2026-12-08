#!/usr/bin/env bash
# Runs integration checks against the local Supabase stack. Resets the local DB first.
set -euo pipefail
npx supabase db reset >/dev/null
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|PUBLISHABLE_KEY|MAILPIT_URL)=')"
curl -s -X DELETE "$MAILPIT_URL/api/v1/messages" >/dev/null
API_URL="$API_URL" PUBLISHABLE_KEY="$PUBLISHABLE_KEY" MAILPIT_URL="$MAILPIT_URL" node scripts/integration/auth-flow.cjs
