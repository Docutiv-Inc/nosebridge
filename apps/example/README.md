# Nosebridge example app

A small, complete app that uses every Nosebridge package: it connects to Meta glasses, streams
and photographs with their camera, shows a hands-free cooking guide on Meta Ray-Ban Display glasses,
tries Meta's experimental inputs, motion, speech and "Hey Meta" on a Labs tab, and simulates all of
it when you have no glasses.

The code is meant to be read. Each screen is one file, and the comments explain what each
Nosebridge call does and why.

## Run it

You need a development build (Expo Go can't load native modules). From the repository root:

```sh
pnpm install
pnpm build                  # build the @nosebridge/* packages
cd apps/example
npx expo run:ios            # or: npx expo run:android
```

On an iOS Simulator or Android Emulator, the app starts with **simulated Meta Ray-Ban Display
glasses**, so every tab works right away. On a phone, connect real glasses from the Glasses tab
(they must be paired in the Meta AI app with Developer Mode on), or turn on simulated glasses in the
Simulator tab.

## End-to-end tests

[`.maestro/`](.maestro) holds [Maestro](https://maestro.dev) flows that drive the app on the iOS
Simulator against simulated glasses: connecting, changing the simulated hardware, streaming with a
frame processor, photos (from the stream and full quality, including a failure), recording,
tapping the cooking guide on the simulated display, and the Labs tab (inputs, motion, speech and
"Hey Meta"). CI runs them on every push.

To run them locally you need Java 17 and the Maestro CLI. Build a release app with simulated
glasses turned on, install it on a booted simulator, then run the flows:

```sh
cd apps/example/ios
EXPO_PUBLIC_E2E=1 xcodebuild -workspace Nosebridge.xcworkspace -scheme Nosebridge \
  -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath build/dd build
xcrun simctl install booted build/dd/Build/Products/Release-iphonesimulator/Nosebridge.app
cd .. && maestro test .maestro
```

The flows also work against a development build running with Metro.

## Where to look

| To learn how to…                                                  | Read                                                                         |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Initialize the SDK and share one session across the app           | [`src/glasses/GlassesProvider.tsx`](src/glasses/GlassesProvider.tsx)         |
| Connect to Meta AI, show devices, pick glasses, pause the session | [`src/app/index.tsx`](src/app/index.tsx)                                     |
| Check and request glasses permissions                             | [`src/glasses/usePermission.ts`](src/glasses/usePermission.ts)               |
| Turn error codes into messages and actions                        | [`src/glasses/errors.ts`](src/glasses/errors.ts)                             |
| Stream the camera, take photos and snapshots, record              | [`src/app/camera.tsx`](src/app/camera.tsx)                                   |
| Take full-quality photos with `camera.photo` (experimental)       | [`src/app/camera.tsx`](src/app/camera.tsx) (`useFullQualityPhotos`)          |
| Read frames with a frame processor (a worklet)                    | [`src/camera/useBrightness.ts`](src/camera/useBrightness.ts)                 |
| Keep photos and recordings after capture                          | [`src/media/library.ts`](src/media/library.ts)                               |
| Show content on the display, handle taps, play video              | [`src/app/display.tsx`](src/app/display.tsx)                                 |
| Write glasses layouts in JSX                                      | [`src/display/RecipeOnGlasses.tsx`](src/display/RecipeOnGlasses.tsx)         |
| Show images on the glasses                                        | [`src/display/PhotosOnGlasses.tsx`](src/display/PhotosOnGlasses.tsx)         |
| Receive swipes, button presses and gestures (experimental)        | [`src/app/labs.tsx`](src/app/labs.tsx) (`InputsSection`)                     |
| Track head motion (experimental)                                  | [`src/app/labs.tsx`](src/app/labs.tsx) (`MotionSection`)                     |
| Recognize speech on the glasses (experimental)                    | [`src/app/labs.tsx`](src/app/labs.tsx) (`SpeechSection`)                     |
| Answer "Hey Meta, open <app>" (experimental)                      | [`src/glasses/GlassesProvider.tsx`](src/glasses/GlassesProvider.tsx)         |
| Simulate glasses during development                               | [`src/simulator/SimulatorProvider.tsx`](src/simulator/SimulatorProvider.tsx) |
| Control simulated hardware with `<MockDevicePanel>`               | [`src/app/simulator.tsx`](src/app/simulator.tsx)                             |
| Test the app end to end against simulated glasses                 | [`.maestro/`](.maestro)                                                      |

`src/ui` is the app's own small design system and has nothing to do with Nosebridge.

## How it fits together

- **One session for the whole app.** `GlassesProvider` opens a device session once glasses are
  available and closes it when they go away. The camera (`useCamera`) and the display
  (`<WearablesDisplay>`) attach to that session, so the tabs share it.
- **The camera only streams while you look at it, or while it records.** The Camera tab passes
  `enabled: (recording || (focused && appActive)) && permission granted` to `useCamera`, which
  saves the glasses' battery.
- **The phone owns the state; the glasses render it.** The cooking guide's step and timer live in a
  hook on the phone. Both the phone screen and the glasses render from it, and taps on either side
  update both.
- **Simulation is development-only.** `SIMULATOR_AVAILABLE` is `__DEV__`, so release builds talk
  only to real glasses.

## Configuration

`app.json` adds the `@nosebridge/core` and `@nosebridge/camera` config plugins. They write the
Meta Wearables settings (`MWDAT` in Info.plist, the Android manifest entries), the URL scheme Meta AI
returns to, and the Bluetooth and local network permissions. The example uses Developer Mode
(app ID `0`); for a published app, pass your `metaAppId` and `clientToken` from the Wearables
Developer Center to the core plugin.

The sample video comes from Meta's sample app. The simulated camera clip and photo in
`assets/simulator` are generated, not real footage.
