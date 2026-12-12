# Contributing to Nosebridge

Thanks for helping. Nosebridge bridges Meta's Wearables Device Access Toolkit (DAT) to Expo and
React Native. Bug reports, fixes, docs and examples are all welcome.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Found a security problem?
Don't open an issue: follow [SECURITY.md](SECURITY.md).

## Before you start

- **Bugs and features**: open an [issue](https://github.com/Docutiv-Inc/nosebridge/issues/new/choose)
  first for anything bigger than a small fix, so we can agree on the approach before you write it.
- **Questions**: use [Discussions](https://github.com/Docutiv-Inc/nosebridge/discussions).
- **Problems in Meta's toolkit itself** (not in the bridge) belong in Meta's repos:
  [meta-wearables-dat-ios](https://github.com/meta/meta-wearables-dat-ios) and
  [meta-wearables-dat-android](https://github.com/meta/meta-wearables-dat-android).

## Set up

You need:

- Node 22.23 or newer (CI uses 24, pinned in `.node-version`) and pnpm (`corepack enable` picks
  the version pinned in `package.json`)
- For iOS: macOS with Xcode 26.4+
- For Android: Android Studio with JDK 17
- No glasses needed: the example app runs against simulated glasses (`@nosebridge/mock-device`)

```sh
git clone https://github.com/Docutiv-Inc/nosebridge.git
cd nosebridge
pnpm install
pnpm build
```

Run the example app, which uses every package:

```sh
cd apps/example
npx expo run:ios   # or: npx expo run:android
```

On a simulator or emulator it starts with simulated Meta Ray-Ban Display glasses. See
[apps/example/README.md](apps/example/README.md) for real glasses and the end-to-end tests.

## Repository layout

| Path                      | What's there                                                  |
| ------------------------- | ------------------------------------------------------------- |
| `packages/<name>/src`     | TypeScript API, one package per DAT module                    |
| `packages/<name>/ios`     | Swift (Expo Modules API) and podspec                          |
| `packages/<name>/android` | Kotlin (Expo Modules API) and `build.gradle`                  |
| `packages/core/plugin`    | Expo config plugin (Info.plist, entitlements, manifest)       |
| `apps/example`            | Example app; part of the documentation, so keep it readable   |
| `apps/web`                | Docs site, [docs.nosebridge.dev](https://docs.nosebridge.dev) |
| `apps/landing`            | Landing page, [nosebridge.dev](https://nosebridge.dev)        |
| `infra`                   | Azure hosting for both sites                                  |
| `docs/PLAN.md`            | Status, decisions and native build pitfalls already solved    |

[AGENTS.md](AGENTS.md) has the detailed conventions (it doubles as the guide for coding agents).
Read [docs/PLAN.md](docs/PLAN.md) before changing podspecs, `packages/core/ios/nosebridge_dat.rb`
or the config plugin: the native linking there is subtle.

## Making a change

1. Branch from `main`.
2. Make the change, with tests where it makes sense (`packages/*/src/__tests__`, Jest).
3. Check it:

   ```sh
   pnpm lint        # Biome; `pnpm format` fixes most of it
   pnpm typecheck
   pnpm test
   pnpm build
   ```

4. If it changes a published package, add a changeset (below).
5. If it changes a public API, update the docs pages in `apps/web/src/content/docs` and, where it
   shows, the example app, the README and the landing page snippets (`apps/landing/src/lib/snippets.ts`).
6. Open a pull request. CI runs lint, typecheck and tests, and the iOS end-to-end flows on a
   simulator. Pull requests that touch a site also get a preview link.

### Native code

- Match Meta's exact signatures: `pnpm sdk-reference` downloads the DAT Swift interfaces and
  Android reference into `.sdk-reference/` (ignored by git). Never commit Meta's binaries or docs.
- Behaviour must match on iOS and Android. Error codes are shared `SCREAMING_SNAKE` strings
  (`packages/core/src/errors.ts`), mapped in `NBException.swift` and `NBException.kt`.
- Keep frames out of JS: render natively or use a frame processor.
- Say in the pull request what you tested on: simulator, emulator, which phone, which glasses.
  Maintainers test on hardware before a release, but it helps to know.

### Changesets

Releases are driven by [Changesets](https://github.com/changesets/changesets). For any change a
package user would notice, run:

```sh
pnpm changeset
```

Pick the packages, the bump (`patch` for fixes, `minor` for features while we're at 0.x) and write
one or two sentences for the changelog, from the user's point of view. Commit the generated file
with your change. Docs, example app, CI and site changes don't need one.

`core`, `camera`, `display` and `mock-device` share one version. The experimental packages
(`inputs`, `motion`, `speech`) are versioned on their own and stay 0.x while Meta keeps those
features in beta.

### Commit messages and pull requests

Use [Conventional Commits](https://www.conventionalcommits.org) for pull request titles, such as
`fix(camera): stop the stream when the session ends`. Pull requests are squash-merged, so the
title becomes the commit on `main`.

## Releases (maintainers)

Merging to `main` with pending changesets makes the Release workflow
(`.github/workflows/release.yml`) open a "Version packages" pull request. Merging that pull request
publishes the new versions to npm with provenance and creates the GitHub releases.

npm authentication is [trusted publishing](https://docs.npmjs.com/trusted-publishers) only, with
no tokens: each `@nosebridge/*` package on npmjs.com trusts `release.yml` in this repository. A
trusted publisher can only be added to a package that already exists, so a new package's first
version is published by hand. Once it has a changeset and its version pull request is merged, an
`@nosebridge` org owner runs this from a terminal (npm asks for a 2FA check):

```sh
sh scripts/npm-first-publish.sh
```

It publishes every versioned package that isn't on npm yet and makes it trust `release.yml`. Add
the package to `scripts/npm-trust.sh` too, which sets the trust again for all packages.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
