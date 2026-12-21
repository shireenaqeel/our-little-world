#!/usr/bin/env bash
# Renders the room furniture with Blender and writes the images to
# assets/room plus the index in src/features/world/room-art.ts.
#
#   tools/room-art/render.sh              every theme
#   tools/room-art/render.sh --theme loft one theme
#   tools/room-art/render.sh --draft      quick, noisy preview
#
# Needs Blender 4.2 or newer (set BLENDER if it isn't in the usual place)
# and cwebp (brew install webp).
set -euo pipefail
cd "$(dirname "$0")/../.."

BLENDER="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
command -v cwebp >/dev/null || { echo "cwebp is missing: brew install webp" >&2; exit 1; }
[ -x "$BLENDER" ] || { echo "Blender not found at $BLENDER (set BLENDER)" >&2; exit 1; }

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
node --no-warnings -e "
  import('./src/features/world/room-themes.ts').then((m) =>
    process.stdout.write(JSON.stringify(m.ROOM_THEMES)));
" > "$tmp/themes.json"

render() {
  "$BLENDER" --background --factory-startup --python-exit-code 1 \
    --python tools/room-art/build_room.py -- \
    --themes "$tmp/themes.json" \
    --out assets/room \
    --ts src/features/world/room-art.ts \
    "$@"
}

# One Blender run per theme: reloading the scene inside one run can crash
# Cycles on Metal while it prepares the GPU.
if [[ " $* " == *" --theme "* ]]; then
  render "$@"
else
  for id in $(node -e "for (const t of require('$tmp/themes.json')) console.log(t.id)"); do
    render --theme "$id" "$@"
  done
fi

npx prettier --write src/features/world/room-art.ts >/dev/null
