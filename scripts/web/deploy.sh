#!/usr/bin/env bash
# Builds the web app against the hosted Supabase project and deploys it to
# Cloudflare Pages. Production values come from .env.deploy (git-ignored):
#   EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, PAGES_PROJECT
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ ! -f .env.deploy ]; then
  echo ".env.deploy is missing (see .env.example)" >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
. ./.env.deploy
set +a

case "${EXPO_PUBLIC_SUPABASE_URL:-}" in
  https://*.supabase.co) ;;
  *) echo "EXPO_PUBLIC_SUPABASE_URL must be the hosted project URL" >&2; exit 1 ;;
esac

rm -rf dist
# Values already in the environment take precedence over the local .env.
npx expo export -p web --clear
node scripts/web/relocate-assets.cjs
node scripts/web/write-headers.cjs

if grep -rq "/assets/node_modules/" dist || [ -d dist/assets/node_modules ]; then
  echo "Package assets are still under a node_modules folder; the host would skip them." >&2
  exit 1
fi

if ! grep -q "$EXPO_PUBLIC_SUPABASE_URL" dist/_expo/static/js/web/*.js; then
  echo "The build doesn't point at $EXPO_PUBLIC_SUPABASE_URL; not deploying." >&2
  exit 1
fi

npx --yes wrangler@4 pages deploy dist \
  --project-name "${PAGES_PROJECT:-our-little-world}" \
  --branch main \
  --commit-dirty=true
