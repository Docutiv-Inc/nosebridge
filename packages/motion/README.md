# @nosebridge/motion

Head motion from Meta AI glasses (accelerometer, gyroscope, orientation) in Expo and React Native (experimental).

> **Experimental.** This wraps a feature Meta marks "dev and beta only": it works in development
> and beta builds, not in apps released to the public, and stays at 0.x until Meta publishes it.

Part of [Nosebridge](https://github.com/Docutiv-Inc/nosebridge), the Expo and React Native bridge for
Meta's [Wearables Device Access Toolkit](https://wearables.developer.meta.com/docs/develop/).

## Install

Nosebridge runs in a [development build](https://docs.expo.dev/develop/development-builds/introduction/)
(not Expo Go), Expo SDK 58 with the New Architecture, iOS 17.2+ and Android 10+.

```sh
npx expo install @nosebridge/core @nosebridge/motion
```

Rebuild your development build afterwards (`npx expo prebuild`).

## Documentation

- [Motion guide](https://docs.nosebridge.dev/experimental/motion/)
- [API reference](https://docs.nosebridge.dev/reference/experimental-packages/)
- [Example app](https://github.com/Docutiv-Inc/nosebridge/tree/main/apps/example)

## License

MIT. Nosebridge is a community project, not affiliated with or endorsed by Meta. Using the toolkit
means agreeing to the [Meta Wearables Developer Terms](https://wearables.developer.meta.com/terms).
