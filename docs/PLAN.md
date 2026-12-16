# Nosebridge implementation plan

Expo / React Native bridge for the Meta Wearables Device Access Toolkit (DAT), iOS and Android.
Targets DAT **1.1.0** (released 2026-11-20) and **Expo SDK 58** (React Native 0.88).

## Decisions

| Topic          | Decision                                                                     |
| -------------- | ---------------------------------------------------------------------------- |
| Package layout | One npm package per DAT module, mirroring Meta's SDK                         |
| npm scope      | `@nosebridge/*` (fixed versioning across all packages via Changesets)        |
| Monorepo       | pnpm workspaces + Turborepo                                                  |
| Docs site      | Nimbus (Astro) in `apps/web`, static, docs.nosebridge.dev (hosted on Azure)  |
| Example app    | `apps/example`, exercising every package (Expo Router, native tabs)          |
| Expo           | SDK 58, New Architecture only                                                |
| Meta binaries  | Never bundled: Swift package (iOS) and Maven Central (Android) at build time |

## Packages

| Package                             | DAT module                         | Status                                                        |
| ----------------------------------- | ---------------------------------- | ------------------------------------------------------------- |
| `@nosebridge/core`                  | MWDATCore / mwdat-core             | iOS verified on simulator · Android written, not compiled yet |
| `@nosebridge/camera`                | MWDATCamera / mwdat-camera         | iOS verified on simulator · Android written, not compiled yet |
| `@nosebridge/mock-device`           | MWDATMockDevice / mwdat-mockdevice | iOS verified on simulator · Android written, not compiled yet |
| `@nosebridge/display`               | MWDATDisplay / mwdat-display       | iOS verified on simulator · Android written, not compiled yet |
| `@nosebridge/inputs` (experimental) | MWDATInputs / mwdat-inputs         | iOS verified on simulator · Android written, not compiled yet |
| `@nosebridge/motion` (experimental) | MWDATMotion / mwdat-motion         | iOS verified on simulator · Android written, not compiled yet |
| `@nosebridge/speech` (experimental) | MWDATSpeech / mwdat-speech         | iOS verified on simulator · Android written, not compiled yet |

Experimental DAT features can't ship in published apps yet, so they stay in separate 0.x packages,
outside the Changesets `fixed` group. Voice invocations live in core, like in DAT.

## Phases

0. **Foundations** ✅ monorepo, tooling, native linking proven on iOS.
1. **Core** ✅ (iOS) config plugin, launch/URL glue, registration (incl. Meta AI-initiated requests),
   permissions, devices, selectors, sessions, error codes, hooks.
2. **Camera** ✅ (iOS) stream, native preview view, photo capture, snapshots, native frame consumers.
3. **Mock device** ✅ (iOS) core controls, `MockDevicePanel` (drop-in dev UI that reads live device
   state from the SDK), Maestro E2E flows in `apps/example/.maestro` (pass locally on the iOS
   simulator; the `e2e-ios` CI job runs them once the repo is on GitHub). Simulating inputs,
   motion, speech, voice invocations and photo-capture failures moved to the phases that add what
   receives them (5 and 6): nothing in Nosebridge could observe them yet.
4. **Display** ✅ (iOS) JSX components serialized to the SDK's builders (no reconciler: state stays
   in the phone component), `<WearablesDisplay>`, `useDisplay`, `display.render()` with diffing
   and generation-scoped tap handlers, inline/remote images, video with events, and
   `MockDisplayPreview` + `sendDisplayClick` in mock-device.
5. **Advanced camera** ✅ (iOS) · Android written, not compiled yet.
   - Recording: `stream.startRecording()` / `stopRecording()` write an MP4 natively. `hevc`
     streams are written as they arrive (no re-encoding), `raw` streams are encoded to H.264, audio
     to AAC. `packages/camera/native-tests/recorder` checks the writer on macOS (in CI).
   - Frame processors: `useFrameProcessor(stream, worklet, deps, { fps, pixels, width })` runs a
     worklet (`react-native-worklets`, optional peer) on Expo's worklets UI runtime, synchronously
     on a background thread, with a small scaled gray/RGBA copy of the frame.
   - Experimental (dev and beta only in DAT): `camera.photo` (full-resolution stills with transfer
     progress; mock: `setCapturedPhoto`, `simulatePhotoCaptureFailure`, a panel button) and stream
     audio (`StreamConfiguration.audio`, delivered to native consumers and recordings).
   - **MockDeviceKit can't stream audio** (DAT 1.1, iOS): with an audio codec configured, the
     simulated stream times out (`TIMEOUT`), whatever the feed. The example disables Sound with
     simulated glasses; audio is only covered by the recorder tests until real hardware.
6. **Experimental** ✅ (iOS) · Android written, not compiled yet.
   - `@nosebridge/inputs`: `addInputs` / `useInputs(session, onInput)`, events as a `type` union
     (nav, select, back, button, capture, drag). Back goes to the app while attached.
   - `@nosebridge/motion`: `addMotion` / `useMotion`, samples as JS events (5–60 Hz),
     `useMotionSample(s)`, `toEulerAngles`.
   - `@nosebridge/speech`: `addSpeech` / `useSpeech`, `useTranscript`, locale.
   - Core: `startVoiceInvocations` / `useVoiceInvocations` ("Hey Meta, open <app>", answered with
     `sendSuccess` / `sendFailure`). iOS restarts the SDK stream for each active device of the
     selector; Android's stream takes the selector.
   - New capabilities detach with `remove()` (camera and display keep `stop()`, which also
     detaches). Each removes itself from the session only once.
   - Mock: inputs, motion feeds (`mockMotion.still/nod/lookAround`), speech, voice invocations,
     each with a `MockDevicePanel` section. The example's Labs tab shows all four;
     `.maestro/labs.yaml` drives them. On Android the mock depends on `mwdat-inputs` and
     `mwdat-motion` for the kits' types.
   - Small gaps against DAT closed: `Wearables.isDevMode()` (Android; `null` on iOS),
     `Wearables.reset()`, `MockDeviceKit.enable({ isDevMode })` (Android), and
     `startTestServer({ portFilePath })` (iOS). `removeCamera`/`removeDisplay` were already covered
     by `stop()`, except Android's `display.stop()`, which now removes the display too.
7. **1.0**: hardware QA (Ray-Ban Meta, Meta Ray-Ban Display), performance, docs.

**Docs site** `apps/web`: Nimbus 0.20.1 (pinned), static output for docs.nosebridge.dev on Azure
Static Web Apps, like the landing page. Deploy pipeline written (`infra/` Bicep,
`.github/workflows/infra.yml` and `sites.yml`, setup in `infra/README.md`); waiting on the Azure
subscription, resource group and DNS. Monochrome brand (`--nb-brand` #303030 / #D4D4D4) in
`src/styles/globals.css`; logo in `src/components/logo.ts`. Content in `src/content/docs`: get
started, guides, experimental, reference, example app. The landing page is `apps/landing`.

**Example app** ✅ (iOS) `apps/example`: Glasses, Camera, Display, Labs and Simulator tabs on one
shared session; verified on the iOS simulator with simulated Meta Ray-Ban Display glasses.

## Native integration notes (learned the hard way)

These are encoded in `packages/core/ios/nosebridge_dat.rb` and the config plugin.

- **Only `NosebridgeCore` declares the DAT Swift package.** React Native's `spm_dependency` builds
  every pod that uses a Swift package into the shared products dir; several such Swift pods then
  clash ("umbrella already covers this directory"). Core lists the DAT products of every installed
  `@nosebridge/*` package (`PACKAGE_PRODUCTS`); other pods find the modules on the shared path.
- **Dependent pods need a module map at a fixed path.** Because core is built into the shared dir,
  pods that `import NosebridgeCore` look for `<products>/NosebridgeCore/NosebridgeCore.modulemap`,
  which RN doesn't rewrite. A core script phase writes it there; dependents wait on its stamp file.
- **Dependent pods use implicit modules** (`SWIFT_ENABLE_EXPLICIT_MODULES = NO`): explicit scanning
  of core's generated header fails against Expo's precompiled ExpoModulesCore.
- **DAT frameworks are dynamic and must be embedded.** RN links them but doesn't copy them into the
  app. The config plugin adds an "Embed DAT frameworks" build phase (only frameworks the app links).
- **The app target needs iOS 17.2**; the plugin raises both the pods and the Xcode project.
- **The SDK's listeners fire synchronously with the current value**: never register one while
  holding a lock the callback also takes.
- **Display icon raw values are snake case** (`arrow_u_left`), not the Swift case names, and
  `IconName` isn't `CaseIterable`. JS uses the case names; iOS converts, Android maps from the enum.
- **Expo modules take worklets as serializables**: pass `createSerializable(worklet)` from
  `react-native-worklets`, and call `installOnUIRuntime(getUIRuntimeHolder())` (from `expo`) once
  before. Native code then runs it with `Worklet.execute(on: appContext.uiRuntime)`.
- **iOS `Photo` has no `state` property**, only `statePublisher`; track the state from it.
- **Display content is automatable in the simulator**: with `MockDeviceKit.startTestServer(9000)`,
  `GET /display-preview/content` returns the current payload (base64 JSON with each tappable
  element's `identifier`) and `POST /display/send-click {"identifier"}` taps it. Maestro doesn't
  need it: `<MockDisplayPreview>`'s content is in the accessibility tree, so flows read and tap
  it directly. (Don't vendor Meta's preview JS: it's marked confidential.)
- **The example's Metro may not get port 8081** when another project's Metro holds it. Start it
  with `--port 8091` and point the app there:
  `xcrun simctl spawn booted defaults write dev.nosebridge.example RCT_jsLocation localhost:8091`.
- **MockDeviceKit's motion feed starts with motion.** A feed set while the app's `Motion` is
  streaming waits for the next `start()`, and iOS plays an in-memory feed once, then stops sending
  (Android can loop). The panel's feeds last a minute.
- **`Wearables.reset()` drops MockDeviceKit's state too**: after `initialize()` the app is
  unregistered with no devices until the mock is enabled and paired again.
- **Maestro sees a button's icon in its label** (`"microphone, Listen"`): match with `".*Listen"`.
- **The example's Debug build can fail to link after a Release build** (`facebook::react::Sealable`
  undefined in Reanimated, gesture handler and screens): the prebuilt React core stays in its
  Release flavor. Build Release with `EXPO_PUBLIC_E2E=1` for the flows, or clean before Debug.
- **Don't stop the stream on AppState `inactive`** (real glasses, iOS): the SDK joins the
  glasses' Wi-Fi through a system prompt, which makes the app `inactive`. Stopping the stream then
  cancels the join, and iOS shows "Unable to join the network". Only stop on `background`.
- **Full-quality photos fail while the stream runs** (real Meta Ray-Ban Display, iOS):
  `camera.photo.capture` reports `captureFailure` unless the stream is stopped. MockDeviceKit
  allows both, so the simulator doesn't catch it. The example has separate Video and Full-res
  photo modes.
- **Only the video stream powers the camera sensor** (Meta's BirdSpotter sample): `Photo.start()`
  on a cold camera stays `starting`. iOS `CameraPhoto.start()` runs the stream until frames flow,
  starts the photo, then stops the stream. Captures time out after 20 s without transfer progress.
- **Unsigned simulator builds fail `Wearables.configure()`** with `internalError` (keychain access).
  Build with normal simulator signing.

## Open items

- Compile and run Android. The `android` CI job builds the example app (release, arm64) and
  uploads an APK that installs with `adb install`. Verify the raw `VideoFrame` YUV layout
  (assumed I420), the HEVC preview decoder, and the display DSL calls (`flexBox(padding…)`,
  nullable `onClick`, `image(uri, bitmap)`), which follow Meta's docs and sample.
- Android Phase 5, once it compiles: recording (MediaMuxer with HEVC parameter sets as `csd-0`,
  I420 into the H.264 encoder's input image, 16-bit PCM into AAC), frame processor pixels (assumes
  I420), and whether `camera.photo` needs anything to reach `started` (Android's `Photo` has no
  `start()`; JS `start()` does nothing there).
- Android Phase 6, once it compiles: the DAT package paths assumed for the new APIs
  (`com.meta.wearable.dat.inputs.addInputs`, `…motion.addMotion`, `…speech.addSpeech`,
  `…core.voiceinvocations.startVoiceInvocationsStream`) and the mock kits' types. (All seven
  `com.meta.wearable:mwdat-*` 1.1.0 artifacts the modules use are on Maven Central.)
- Phase 6 on real glasses: input sources and drag units, the motion axes (the mock feeds and
  `toEulerAngles` assume z up), speech locales, and voice invocations (needs Voice Invocation
  enabled for the app in the Wearables Developer Center).
- Stream audio on real glasses: the PCM format the SDK delivers, and whether audio and video
  timestamps share a clock (the recorders realign them when they're over a second apart).
- Display on real glasses: content limits, image fetching for `https` URIs, display sleep/wake.
- Verify the `e2e-ios` CI job on GitHub (runner image, Xcode version, build time). Locally the
  flows pass against both Debug (Metro) and Release (`EXPO_PUBLIC_E2E=1`) builds.
- Create the npm organization `nosebridge` and confirm the GitHub repository slug.
