#!/bin/sh
# Rebuilds src/assets/fonts/dino-emoji.woff2: the emoji older computers lack (Emoji 13 and
# newer, e.g. Windows 10) and the flags, cut out of Noto Color Emoji (SIL OFL). Runs on the
# host through docker. The letters must match the unicode-range in src/styles/global.css
# (tests/emojiFont.test.ts checks that every new emoji in src/ is there).
#
#   sh scripts/emoji-font.sh
set -eu
cd "$(dirname "$0")/.."
UNICODES="U+1FA99,U+1FAA4,U+1FAB5,U+1FABA,U+1FA96,U+1F9A4,U+1FA8F,U+1FAA8,U+1FAB6,U+1FAB0,U+1F9AB,U+1F1E7,U+1F1EC,U+1F1F7,U+1F1F8,U+1F1FA"
URL="https://github.com/google/fonts/raw/main/ofl/notocoloremoji/NotoColorEmoji-Regular.ttf"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
curl -sSL -o "$TMP/noto.ttf" "$URL"
docker run --rm -v "$TMP:/f" -v "$PWD/src/assets/fonts:/out" python:3-slim sh -c "
  set -e; pip -q install fonttools brotli lxml >/dev/null 2>&1
  pyftsubset /f/noto.ttf --unicodes='$UNICODES' --layout-features='*' --flavor=woff2 \
    --output-file=/out/dino-emoji.woff2
  python -c \"
from fontTools.ttLib import TTFont
f = TTFont('/out/dino-emoji.woff2')
print('letters:', ' '.join(chr(c) for c in sorted(f.getBestCmap())))
\"
"
ls -la src/assets/fonts/dino-emoji.woff2
