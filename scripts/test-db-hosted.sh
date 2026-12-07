#!/usr/bin/env bash
# Runs the pgTAP security tests against the hosted (linked) project.
#
# Every test file runs inside its own transaction that ends in ROLLBACK, so
# nothing is left behind. The CLI connects to the hosted database through a
# temporary login role that can't see the `extensions` schema (where pgTAP
# lives) and that `reset role` would fall back to, so the tests run from
# temporary copies that switch to `postgres` instead. The files in the repo
# are not changed.
#
# The CLI asks before touching the hosted project; pass --yes to confirm
# without a prompt.
set -euo pipefail

cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

for f in supabase/tests/database/*.test.sql; do
  out="$tmp/$(basename "$f")"
  # After the first BEGIN, act as postgres with pgTAP on the search path.
  awk 'BEGIN { done = 0 }
       !done && /^begin;$/ { print; print "set local role postgres;"; print "set local search_path = public, extensions;"; done = 1; next }
       { print }' "$f" |
    sed 's/^\([[:space:]]*\)reset role;/\1set local role postgres;/' >"$out"
  grep -q '^set local role postgres;$' "$out" || {
    echo "No top-level BEGIN in $f; refusing to run it against the hosted project." >&2
    exit 1
  }
  grep -q '^rollback;' "$out" || {
    echo "No ROLLBACK in $f; refusing to run it against the hosted project." >&2
    exit 1
  }
done

npx supabase test db --remote "$@" "$tmp"
