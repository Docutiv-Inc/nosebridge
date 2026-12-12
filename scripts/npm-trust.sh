#!/bin/sh
# Makes every @nosebridge/* package on npm trust the Release workflow
# (.github/workflows/release.yml in Docutiv-Inc/nosebridge), so it can publish with npm trusted
# publishing and no tokens. npm accepts this before a package's first publish, so a new package
# gets its line here and the script is run before its first release. Packages that already have a
# trusted publisher are skipped (npm refuses a second one that would match the same workflow).
# Run it as an @nosebridge org owner logged in with `npm login`, from a terminal (npm asks for a
# 2FA check in the browser), or pass a one-time code: `sh scripts/npm-trust.sh --otp 123456`.
set -eu

npm whoami >/dev/null 2>&1 || {
  echo "Not logged in to npm: run \`npm login\` first." >&2
  exit 1
}

trust() {
  package="$1"
  shift
  if npm trust list "$package" 2>/dev/null | grep -q "repository: Docutiv-Inc/nosebridge"; then
    echo "skip $package: already trusts Docutiv-Inc/nosebridge"
    return
  fi
  npm trust github "$package" --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
}

trust @nosebridge/core "$@"
trust @nosebridge/camera "$@"
trust @nosebridge/display "$@"
trust @nosebridge/mock-device "$@"
trust @nosebridge/inputs "$@"
trust @nosebridge/motion "$@"
trust @nosebridge/speech "$@"
