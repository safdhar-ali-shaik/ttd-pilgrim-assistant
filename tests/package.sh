#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

./tests/validate-extension.sh

VERSION="$(python3 -c 'import json; print(json.load(open("manifest.json"))["version"])')"
OUT_ZIP="ttd-pilgrim-assistant-v${VERSION}.zip"
rm -f "$OUT_ZIP"

zip -r "$OUT_ZIP" \
  manifest.json \
  background.js \
  content.js \
  popup.html \
  popup.js \
  help.html \
  privacy.html \
  assets \
  icons \
  LICENSE \
  README.md \
  HELP.md \
  PRIVACY.md \
  CHANGELOG.md

echo ""
echo "Packaged $OUT_ZIP"
