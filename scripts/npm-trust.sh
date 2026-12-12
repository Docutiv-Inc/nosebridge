#!/bin/sh
# Makes every @nosebridge/* package on npm trust the Release workflow
# (.github/workflows/release.yml in Docutiv-Inc/nosebridge), so it can publish with npm trusted
# publishing and no tokens. The packages must already exist on npm (a new package goes through
# scripts/npm-first-publish.sh, which also trusts it); use this to set the trust again.
# Run it once as an @nosebridge org owner logged in with `npm login`, from a terminal (npm asks
# for a 2FA check in the browser), or pass a one-time code: `sh scripts/npm-trust.sh --otp 123456`.
# Add a line when a package is added under packages/.
set -eu

npm whoami >/dev/null 2>&1 || {
  echo "Not logged in to npm: run \`npm login\` first." >&2
  exit 1
}

npm trust github @nosebridge/core --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
npm trust github @nosebridge/camera --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
npm trust github @nosebridge/display --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
npm trust github @nosebridge/mock-device --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
npm trust github @nosebridge/inputs --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
npm trust github @nosebridge/motion --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
npm trust github @nosebridge/speech --repo Docutiv-Inc/nosebridge --file release.yml --allow-publish --yes "$@"
