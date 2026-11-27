# Nosebridge: notes for contributors and coding agents

Expo modules bridging the Meta Wearables Device Access Toolkit (DAT). Plan and status:
[docs/PLAN.md](docs/PLAN.md), including the native build pitfalls already solved. Read them before
changing podspecs, `packages/core/ios/nosebridge_dat.rb` or the config plugin.

## Layout

- `packages/<name>/src`: TypeScript API (one package per DAT module)
- `packages/<name>/ios`: Swift (Expo Modules API) + podspec
- `packages/<name>/android`: Kotlin (Expo Modules API) + `build.gradle`
- `packages/core/plugin`: Expo config plugin (Info.plist, entitlements, manifest, Xcode project)
- `apps/example`: example app using every package; part of the documentation, so keep its code
  commented and readable (`src/ui` is app-only design code)
- `apps/web`: docs site (Nimbus, Astro). Its own `AGENT.md` covers editing it. Keep pages in step
  with the package APIs when they change

## Conventions

- Match the exact native signatures: run `pnpm sdk-reference` and read
  `.sdk-reference/<version>/ios/*.swiftinterface` and `.sdk-reference/<version>/android/*.md`.
- JS enums are camelCase string unions; error codes are `SCREAMING_SNAKE` shared by both platforms
  (`packages/core/src/errors.ts`). iOS maps them in `NBException.swift`, Android in `NBException.kt`.
- Native handles are Expo `SharedObject`s. Capability modules take core's session object
  (`NBDeviceSession`) as an argument.
- Never register a DAT listener while holding a lock its callback takes: the SDK calls listeners
  synchronously with the current value.
- Keep frames out of JS: render natively, use the `NBFrameConsumer` hook, or a frame processor
  (a worklet that gets a small scaled copy of the pixels).
- Never commit Meta's binaries or reference docs.

## Commands

`pnpm build`, `pnpm typecheck`, `pnpm test`, `pnpm lint` (Biome), `pnpm changeset`.
