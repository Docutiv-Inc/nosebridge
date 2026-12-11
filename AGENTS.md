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
  commented and readable (`src/ui` is app-only design code). Its colours in `src/ui/theme.ts`
  follow the sites' brand tokens; its icon and splash images are rendered from the logo mark
- `apps/web`: docs site (Nimbus, Astro). Its own `AGENT.md` covers editing it. Keep pages in step
  with the package APIs when they change
- `apps/landing`: landing page for nosebridge.dev (Astro + React islands + shadcn/ui, Tailwind 4).
  Copy lives in `src/i18n/locales/*.ts` (add a locale in `src/i18n/config.ts`), code samples in
  `src/lib/snippets.ts`; keep both in step with the README. `src/components/ui` is shadcn CLI
  output (`pnpm dlx shadcn@latest add <name>` from `apps/landing`; check it imports `cn` from
  `@/lib/utils`). In `.astro` files, `<Button asChild>` loses its styles (Astro wraps children in
  `<astro-slot>`): style links with `cn(buttonVariants({ ... }))` instead. Design: monochrome `#303030`
  brand on a block layout of gray hairlines (`--line`: page rails, `Divider.astro`, 1px-gap
  grids); the only colours are two accents, `--highlight` (lime) and `--coral`. In copy,
  `==words==` get the highlighter
- `infra`: Azure Static Web Apps hosting for both sites (Bicep, one-time `bootstrap.sh`), deployed
  by `.github/workflows/infra.yml` and `sites.yml`; `infra/README.md` covers setup. Each site's
  headers live in `public/staticwebapp.config.json` (Azure ignores `_headers`)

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

Human-facing contributor guide: [CONTRIBUTING.md](CONTRIBUTING.md); keep it in step with this file.
Releases: a changeset per user-visible package change; `.github/workflows/release.yml` opens the
version pull request and publishes to npm when it merges.
