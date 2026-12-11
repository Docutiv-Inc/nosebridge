![Nosebridge: Meta's AI glasses in your Expo app. Stream and capture, display UI in JSX, simulated glasses. iOS and Android, one TypeScript API.](.github/assets/banner.png)

# Nosebridge

[![CI](https://github.com/Docutiv-Inc/nosebridge/actions/workflows/ci.yml/badge.svg)](https://github.com/Docutiv-Inc/nosebridge/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@nosebridge/core?label=%40nosebridge%2Fcore)](https://www.npmjs.com/package/@nosebridge/core)
[![Docs](https://img.shields.io/badge/docs-docs.nosebridge.dev-303030)](https://docs.nosebridge.dev)
[![License: MIT](https://img.shields.io/badge/license-MIT-303030)](LICENSE)

Expo and React Native bridge for the [Meta Wearables Device Access Toolkit](https://wearables.developer.meta.com/docs/develop/):
connect your app to Ray-Ban Meta and Meta Ray-Ban Display glasses, stream their camera, take photos,
and develop without hardware using simulated glasses.

> Nosebridge is a community project and is not affiliated with or endorsed by Meta.
> Using the toolkit means agreeing to the [Meta Wearables Developer Terms](https://wearables.developer.meta.com/terms).

## Packages

| Package                                           | What it does                                                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [`@nosebridge/core`](packages/core)               | Setup, registration with Meta AI, permissions, devices, sessions, config plugin     |
| [`@nosebridge/camera`](packages/camera)           | Camera streaming, native preview, photos, recording, frame processors               |
| [`@nosebridge/display`](packages/display)         | Layouts, images, video and taps on Meta Ray-Ban Display glasses, written in JSX     |
| [`@nosebridge/mock-device`](packages/mock-device) | Simulated glasses (including an in-app display preview) for development and tests   |
| [`@nosebridge/inputs`](packages/inputs)           | Experimental: touchpad swipes, the capture and action buttons, Neural Band gestures |
| [`@nosebridge/motion`](packages/motion)           | Experimental: accelerometer, gyroscope, magnetometer and head orientation           |
| [`@nosebridge/speech`](packages/speech)           | Experimental: speech recognition on the glasses                                     |

The experimental packages, and voice invocations ("Hey Meta, open <app>") in `@nosebridge/core`,
wrap features Meta marks "dev and beta only": they work in development and beta builds, not in
apps released to the public. They stay at 0.x until Meta publishes them.

## Requirements

- Expo SDK 58 (New Architecture), development build (not Expo Go)
- iOS 17.2+, Xcode 26.4+ · Android 10+ (API 29)
- Meta AI app with Developer Mode enabled, or `@nosebridge/mock-device`

## Quick start

```sh
npx expo install @nosebridge/core @nosebridge/camera
```

```json
{
  "expo": {
    "scheme": "myapp",
    "plugins": ["@nosebridge/core", "@nosebridge/camera"]
  }
}
```

```tsx
import { useCamera, WearablesCameraView } from '@nosebridge/camera';
import { useDeviceSession, useRegistrationState, Wearables } from '@nosebridge/core';
import { Button } from 'react-native';

export function GlassesPreview() {
  const registration = useRegistrationState();
  const { session } = useDeviceSession({ enabled: registration === 'registered' });
  const { stream } = useCamera(session, { resolution: 'medium', frameRate: 24 });

  if (registration !== 'registered') {
    return <Button title="Connect glasses" onPress={() => Wearables.startRegistration()} />;
  }
  return <WearablesCameraView stream={stream} style={{ flex: 1 }} />;
}
```

Call `await Wearables.initialize()` once at startup, and request the camera permission with
`Wearables.requestPermission('camera')` before streaming.

On Meta Ray-Ban Display glasses, describe the screen in JSX. State lives in your phone component,
and taps call your handlers:

```tsx
import { useDeviceSession } from '@nosebridge/core';
import { Button, FlexBox, Text, WearablesDisplay } from '@nosebridge/display';
import { useState } from 'react';

export function Counter() {
  const [count, setCount] = useState(0);
  const { session } = useDeviceSession({ selector: { type: 'auto', requireDisplay: true } });
  return (
    <WearablesDisplay session={session}>
      <FlexBox gap={12} padding={16}>
        <Text variant="heading">{count} taps</Text>
        <Button label="Tap" icon="plus" onPress={() => setCount((c) => c + 1)} />
      </FlexBox>
    </WearablesDisplay>
  );
}
```

## Example app

[`apps/example`](apps/example) is a complete app that uses every package: connecting glasses, the
camera, a cooking guide on the display, and simulated glasses. Its code is written to be read; start
with its [README](apps/example/README.md).

## Development

```sh
pnpm install
pnpm build        # turbo: build every package
pnpm typecheck
pnpm test
pnpm lint
pnpm sdk-reference   # download Meta's API reference (Swift interfaces + Android docs) to .sdk-reference/
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) before your first pull request.

## Community

- [Documentation](https://docs.nosebridge.dev)
- [Discussions](https://github.com/Docutiv-Inc/nosebridge/discussions) for questions and ideas,
  [issues](https://github.com/Docutiv-Inc/nosebridge/issues/new/choose) for bugs
- [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)
- [Changelogs](https://github.com/Docutiv-Inc/nosebridge/releases) on each release

## License

[MIT](LICENSE) for Nosebridge's own code. The Meta Wearables Device Access Toolkit is subject to
Meta's terms.
