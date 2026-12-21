#!/usr/bin/env bash
# Renders the avatar's body parts with Blender. Each item gets a full-detail
# sheet in public/avatar-packs (downloaded when it's worn) and a half-size
# preview in assets/avatar (shipped in the app), plus the index in
# src/features/avatar/avatar-art.ts.
#
#   tools/avatar-art/render.sh                 every item
#   tools/avatar-art/render.sh --only hair-bob  items whose name starts with this
#   tools/avatar-art/render.sh --draft         quick, noisy preview
#
# Needs Blender 4.2 or newer (set BLENDER if it isn't in the usual place)
# and cwebp (brew install webp).
set -euo pipefail
cd "$(dirname "$0")/../.."

BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
command -v cwebp >/dev/null || { echo "cwebp is missing: brew install webp" >&2; exit 1; }
[ -x "$BLENDER" ] || { echo "Blender not found at $BLENDER (set BLENDER)" >&2; exit 1; }

"$BLENDER" --background --factory-startup --python-exit-code 1 \
  --python tools/avatar-art/build_parts.py -- \
  --out assets/avatar \
  --hosted public/avatar-packs \
  --ts src/features/avatar/avatar-art.ts \
  "$@"

npx prettier --write src/features/avatar/avatar-art.ts >/dev/null
