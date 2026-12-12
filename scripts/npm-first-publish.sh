#!/bin/sh
# First release of @nosebridge/* packages that aren't on npm yet. npm only accepts a trusted
# publisher for a package that exists, so a new package is published once by hand, then made to
# trust the Release workflow; every later version is published by CI with no tokens.
#
# For each package under packages/ that is versioned (not 0.0.0) and missing from npm: builds,
# packs it with pnpm (which turns `workspace:^` into real versions), publishes the tarball, then
# runs `npm trust github` for it. Run it from a terminal as an @nosebridge org owner logged in with
# `npm login`: npm asks for a 2FA check in the browser. Extra arguments go to every npm call, for
# example `--otp 123456`, or `--dry-run` to see what would happen.
# Versions published this way have no provenance (that needs CI); later versions do.
set -eu

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO="Docutiv-Inc/nosebridge"
WORKFLOW="release.yml"
cd "$ROOT"

npm whoami >/dev/null 2>&1 || {
  echo "Not logged in to npm: run \`npm login\` first." >&2
  exit 1
}

pnpm turbo run build --filter='./packages/*'

OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

for dir in packages/*/; do
  name="$(node -p "require('./${dir}package.json').name")"
  version="$(node -p "require('./${dir}package.json').version")"
  private="$(node -p "require('./${dir}package.json').private === true")"

  if [ "$private" = "true" ]; then
    continue
  fi
  if [ "$version" = "0.0.0" ]; then
    echo "skip $name: not versioned yet (0.0.0)"
    continue
  fi
  if npm view "$name" version >/dev/null 2>&1; then
    echo "skip $name: already on npm (CI publishes its new versions)"
    continue
  fi

  echo "publish $name@$version"
  (cd "$dir" && pnpm pack --pack-destination "$OUT" >/dev/null)
  tarball="$OUT/$(echo "$name" | sed 's|^@||; s|/|-|')-$version.tgz"
  npm publish "$tarball" --access public --provenance=false "$@"
  npm trust github "$name" --repo "$REPO" --file "$WORKFLOW" --allow-publish --yes "$@"
done
