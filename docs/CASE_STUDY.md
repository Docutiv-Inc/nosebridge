# Bringing Meta's AI glasses to every Expo app

For Docutiv, our long-term digital-health client, we built Nosebridge: an open-source Expo and React Native bridge for Meta's Wearables Device Access Toolkit. It gives the whole toolkit (camera, display, controls and simulated glasses) one TypeScript API on iOS and Android. React Native teams can now get live video from the glasses in three steps, without owning a pair.

## At a glance

- **Client:** Docutiv (Canadian digital-health startup)
- **Industry:** Developer tools · Wearables / AR
- **Services:** Native SDK development (iOS & Android), React Native / Expo modules, developer experience, documentation site, landing page, CI and end-to-end testing
- **Tech stack:** Swift, Kotlin, TypeScript, Expo Modules API (SDK 58, New Architecture), React Native 0.88, react-native-worklets, pnpm + Turborepo, Changesets, Biome, Jest, Maestro, GitHub Actions, Astro (docs and landing page), Azure
- **Timeline:** [X weeks] · built on the toolkit's 1.1 release (November 2026)
- **Key results:** 7 packages, one per Meta toolkit module · 1 API for iOS and Android · 0 glasses needed to start · 7 end-to-end test flows on every push

## The client

Docutiv builds software for family doctors and small clinics. Its main product is an AI medical scribe that we have designed, built and run with them since 2024 ([see that case study](./docutiv-ai-medical-scribe)).

Nosebridge is a second product, separate from the scribe. When Meta opened its AI glasses to third-party apps (Ray-Ban Meta, Oakley Meta and the new Meta Ray-Ban Display, which has a screen in the lens), Docutiv saw an open gap. Meta shipped its toolkit only for native iOS and Android, and nothing for React Native or Expo. Docutiv asked us to fill that gap with an open-source bridge, released under the MIT license and published under its name.

## The challenge

Without a bridge, a React Native team has two options: build and maintain the glasses integration twice, in Swift and in Kotlin, or skip the glasses. For most teams that means skipping them and missing an early place on a new platform. Docutiv wanted Nosebridge to be the obvious way in, which meant covering the whole toolkit, working well on both platforms, and arriving while the toolkit was still new.

Doing that well was hard:

- **A brand-new, fast-moving SDK.** The toolkit was days old. Some of its features are marked "dev and beta only" by Meta and must never end up in a published app by accident.
- **Video doesn't belong in JavaScript.** The camera sends a constant stream of frames. Passing them through React Native's bridge would ruin performance, yet developers still need to record video and analyse frames.
- **A display with no web view.** Meta Ray-Ban Display glasses build their UI from native calls, not HTML, and taps happen on the glasses, away from the app's React state on the phone.
- **A hostile native build setup.** Meta's frameworks come as dynamic Swift packages that clash with how React Native builds its native dependencies. They also have to be downloaded from Meta at build time and can't be shipped with the library.
- **No hardware in the loop.** Most developers, and every CI runner, have no glasses, so everything also had to work on simulated glasses.

## Our approach

We set one rule early: mirror Meta's toolkit rather than reinvent it. We kept the same modules, names and lifecycle, so Meta's documentation still applies and each new toolkit release maps cleanly onto Nosebridge.

1. **Discovery & architecture**: We added a script that pulls Meta's API reference (the Swift interfaces and Android docs) into the repo, and checked every call we wrapped against it. The key decisions came early: one npm package per toolkit module, a pnpm + Turborepo monorepo, Expo's New Architecture only, and never bundling Meta's binaries.
2. **Foundations & core**: We proved native linking on iOS first, because it was the riskiest part. Then came the core package:
   - an Expo config plugin that writes the iOS and Android native setup
   - registration with the Meta AI app
   - permissions, device selection and sessions
   - one set of error codes shared by both platforms
3. **Capabilities**: Camera streaming with a native preview, photos, MP4 recording and frame processors, then the display, built from JSX. After that came Meta's experimental inputs, motion, speech and "Hey Meta" voice commands, each in its own opt-in package.
4. **Simulated glasses & testing**: We treated Meta's simulated-glasses kit as a full package, with a drop-in control panel and an in-app preview of the glasses' display. That let us write Maestro end-to-end tests that run on the iOS simulator in CI, with no hardware.
5. **Docs, example app & launch site**: A 27-page documentation site, an example app written to be read, and a landing page for nosebridge.dev.

The main trade-off was breadth versus verification. We wrote the Android side of every package alongside the iOS side, so the API stayed identical on both. We verified iOS end to end first, and made Android compilation and testing on real glasses the gate for version 1.0.

## The solution

With Nosebridge, a React Native developer installs two packages, adds a config plugin, and calls one hook to stream the glasses' camera into their app. From there they can:

- draw interactive screens on the glasses' display in JSX
- record video and analyse frames
- build and test everything on simulated glasses before buying a pair

![Nosebridge: Meta's AI glasses in your Expo app. Stream and capture, display UI in JSX, simulated glasses.](../.github/assets/banner.png)

The project includes:

- **Seven packages**: `core`, `camera`, `display` and `mock-device`, plus the experimental `inputs`, `motion` and `speech`
- **An example app** with five tabs (Glasses, Camera, Display, Labs and Simulator) sharing one connection to the glasses. The Display tab shows a hands-free cooking guide on the glasses.
- **A documentation site** with guides, an API reference and an `llms.txt` file for AI coding assistants
- **A landing page** with a live, interactive demo of the glasses' display

### A glasses display you write like React

Meta Ray-Ban Display glasses don't run a web view, so we built a JSX layer that turns components like `<FlexBox>`, `<Text>` and `<Button>` into the SDK's native calls. We chose not to build a full React renderer. State stays in the phone's component, Nosebridge redraws only what changed, and taps on the glasses call ordinary `onPress` handlers. A tap counter on the glasses takes about ten lines of code.

### Frames stay native

Video only reaches JavaScript when the developer asks for it. The preview is drawn natively, and recordings are written to MP4 natively. HEVC streams are saved as they arrive, without re-encoding; raw streams are encoded to H.264 and audio to AAC. For computer vision, a frame processor (a small function that runs on a background thread) gets a scaled-down copy of each frame, so apps get the pixels they need without carrying the full stream.

### Build without glasses

The `mock-device` package simulates the glasses and everything they do:

- pairing, and a camera that plays back a video
- the buttons, head motion, speech and "Hey Meta"
- a live preview of the display inside the app

Screen-reader tools can see the simulated display, so our Maestro tests read and tap it directly. On every push, CI builds the example app and runs seven end-to-end tests on the iOS simulator.

### Native setup in one command

Meta's dynamic Swift frameworks don't fit how React Native builds native code. We solved a chain of build problems to make them work: shared module maps, a build step that embeds Meta's frameworks in the app, and raising the minimum iOS version to 17.2. Every fix lives in the config plugin, so for the developer, `npx expo prebuild` is the whole native setup.

### Experimental features can't ship by accident

Features that Meta allows only in development and beta builds live in separate 0.x packages or carry an `@experimental` tag. That covers touchpad gestures, Neural Band input, motion and speech. Teams can prototype with them today without risking a store rejection.

## Results

- **Every toolkit module covered**: all seven of Meta's modules, from registration to speech, in about 11,800 lines of Swift, Kotlin and TypeScript
- **One code path**: the same calls, states and error codes on iOS and Android, instead of two native integrations to maintain
- **No hardware needed to start**: every feature, including the glasses' display, can be built and tested on simulated glasses
- **Three steps to live video**: install, add the config plugin, call `useCamera`
- **Automated quality**: 7 Maestro end-to-end tests and native recording tests run in CI, and iOS is verified end to end on the simulator
- **Ready for developers and their AI tools**: a 27-page docs site with `llms.txt`, and an example app written to be read

> "[Client testimonial, ideally from Docutiv's founder on why they backed an open-source bridge and how the build went]"
> — [Name], [Role], Docutiv

## What's next

Nosebridge is heading toward version 1.0. The next steps are:

- compile and verify the Android side in CI
- test on real Ray-Ban Meta and Meta Ray-Ban Display glasses (performance, display limits, stream audio)
- publish the packages to npm and launch docs.nosebridge.dev

We continue as Docutiv's engineering partner on both products. Nosebridge will keep pace with each new release of Meta's toolkit.

## Before publishing (delete this section)

- [ ] Confirm with Docutiv why they started Nosebridge. "The client" describes their motivation as filling a gap for React Native teams. Add their real reason if it's more specific (for example, hands-free use in clinics).
- [ ] Fill in the timeline.
- [ ] Get a testimonial and Docutiv's approval to publish.
- [ ] Fix the link to the AI scribe case study and the banner image path for your site.
- [ ] Add screenshots: the example app's camera tab, the cooking guide on the simulated display, and the landing page's interactive demo.
