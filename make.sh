#!/usr/bin/env bash
# One command, topic -> ready-to-post reel. Everything free (Gemini free tier + local render).
#   ./make.sh new "topic in plain words" KEYWORD   -> writes reel/reels/<id>.json (check its facts), then builds it
#   ./make.sh build reel/reels/<id>.json           -> voice + video + post folder (out/<id>/post/)
#   ./make.sh revoice reel/reels/<id>.json         -> throw away the old voice, make a new take, rebuild
set -euo pipefail
cd "$(dirname "$0")"
export NVM_DIR="$HOME/.var/app/com.visualstudio.code/config/nvm"; . "$NVM_DIR/nvm.sh"; nvm use 22 >/dev/null
PY=.venv/bin/python
build() {
  local spec="$1"; local id; id=$($PY -c "import json,sys;print(json.load(open(sys.argv[1]))['id'])" "$spec")
  $PY reel/voice_g.py "$spec"
  node reel/render.mjs "$spec"
  $PY reel/package.py "$spec"
}
case "${1:-}" in
  new)     out=$($PY reel/write_spec.py "$2" "${3:-GUIDE}" | tee /dev/stderr | sed -n 's/^wrote \([^ ]*\).*/\1/p'); build "$out" ;;
  build)   build "$2" ;;
  revoice) id=$($PY -c "import json,sys;print(json.load(open(sys.argv[1]))['id'])" "$2"); rm -f "out/$id/gfull.wav"; build "$2" ;;
  *) sed -n '2,6p' "$0"; exit 1 ;;
esac
