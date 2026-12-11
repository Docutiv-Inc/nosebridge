# @nosebridge/mock-device

Simulated Meta AI glasses (MockDeviceKit) for developing and testing Nosebridge apps without hardware.

Part of [Nosebridge](https://github.com/Docutiv-Inc/nosebridge), the Expo and React Native bridge for
Meta's [Wearables Device Access Toolkit](https://wearables.developer.meta.com/docs/develop/).

## Install

Nosebridge runs in a [development build](https://docs.expo.dev/develop/development-builds/introduction/)
(not Expo Go), Expo SDK 58 with the New Architecture, iOS 17.2+ and Android 10+.

```sh
npx expo install @nosebridge/core @nosebridge/mock-device
```

Rebuild your development build afterwards (`npx expo prebuild`).

## Documentation

- [Simulated glasses guide](https://docs.nosebridge.dev/guides/simulated-glasses/)
- [API reference](https://docs.nosebridge.dev/reference/mock-device/)
- [Example app](https://github.com/Docutiv-Inc/nosebridge/tree/main/apps/example)

## License

MIT. Nosebridge is a community project, not affiliated with or endorsed by Meta. Using the toolkit
means agreeing to the [Meta Wearables Developer Terms](https://wearables.developer.meta.com/terms).
