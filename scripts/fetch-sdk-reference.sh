#!/bin/sh
# Downloads Meta's DAT API reference (iOS .swiftinterface files + Android reference pages)
# into .sdk-reference/ (gitignored) so contributors and coding agents can read the exact
# native signatures the bridge is written against. Meta's files are not committed.
set -eu

VERSION="${1:-1.1.0}"
DOCS_VERSION="$(echo "$VERSION" | cut -d. -f1-2)"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/.sdk-reference/$VERSION"
BASE="https://wearables.developer.meta.com"

rm -rf "$OUT"
mkdir -p "$OUT/ios" "$OUT/android"

echo "iOS: swiftinterface files from meta-wearables-dat-ios@$VERSION"
TMP="$(mktemp -d)"
git clone -q --depth 1 --branch "$VERSION" --filter=blob:none --no-checkout \
  https://github.com/meta/meta-wearables-dat-ios "$TMP/ios"
git -C "$TMP/ios" sparse-checkout set --no-cone '*/ios-arm64/*/Modules/*/arm64-apple-ios.swiftinterface'
git -C "$TMP/ios" checkout -q "$VERSION"
find "$TMP/ios" -name 'arm64-apple-ios.swiftinterface' | while read -r f; do
  module="$(echo "$f" | sed -E 's#.*/([A-Za-z]+)\.swiftmodule/.*#\1#')"
  cp "$f" "$OUT/ios/$module.swiftinterface"
done
rm -rf "$TMP"

echo "Android: API reference pages (docs v$DOCS_VERSION)"
for module in core camera display inputs mockdevice motion speech; do
  curl -fsSL "$BASE/llms.txt?product=all&version=$DOCS_VERSION&document=products/dat/sections/android-api/modules/com.meta.wearable.dat.$module" \
    | grep -oE '\(/llms[^)]*android-api/com_[^)]*\)' | tr -d '()'
done | sort -u | while read -r link; do
  name="$(echo "$link" | sed -E 's#.*android-api/##')"
  curl -fsSL "$BASE$link" -o "$OUT/android/$name.md" &
  # Keep at most ~10 downloads in flight.
  while [ "$(jobs -p | wc -l)" -ge 10 ]; do sleep 0.2; done
done
wait

echo "Done: $OUT"
