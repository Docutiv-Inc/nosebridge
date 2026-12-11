# @nosebridge/camera

Camera streaming, photo capture and a native video preview for Meta AI glasses, for Expo and React Native.

Part of [Nosebridge](https://github.com/Docutiv-Inc/nosebridge), the Expo and React Native bridge for
Meta's [Wearables Device Access Toolkit](https://wearables.developer.meta.com/docs/develop/).

## Install

Nosebridge runs in a [development build](https://docs.expo.dev/develop/development-builds/introduction/)
(not Expo Go), Expo SDK 58 with the New Architecture, iOS 17.2+ and Android 10+.

```sh
npx expo install @nosebridge/core @nosebridge/camera
```

Add `react-native-worklets` too if you use frame processors.

Then set a URL `scheme` (Meta AI opens your app through it), add the config plugin to `app.json`
and rebuild (`npx expo prebuild`):

```json
{ "expo": { "scheme": "myapp", "plugins": ["@nosebridge/core", "@nosebridge/camera"] } }
```

## Documentation

- [Camera guide](https://docs.nosebridge.dev/guides/camera/)
- [API reference](https://docs.nosebridge.dev/reference/camera/)
- [Example app](https://github.com/Docutiv-Inc/nosebridge/tree/main/apps/example)

## License

MIT. Nosebridge is a community project, not affiliated with or endorsed by Meta. Using the toolkit
means agreeing to the [Meta Wearables Developer Terms](https://wearables.developer.meta.com/terms).
