# Getting help

- **Documentation**: [docs.nosebridge.dev](https://docs.nosebridge.dev) covers setup, every
  package, and error codes. The [example app](apps/example) shows each feature in working code.
- **Questions and ideas**: [GitHub Discussions](https://github.com/Docutiv-Inc/nosebridge/discussions).
- **Bugs**: [open an issue](https://github.com/Docutiv-Inc/nosebridge/issues/new/choose) with the
  versions, platform and a way to reproduce it.
- **Security problems**: see [SECURITY.md](SECURITY.md), never a public issue.

Many problems come from setup rather than code. Before asking, check that:

- you're using a development build, not Expo Go;
- the glasses are paired in the Meta AI app with Developer Mode on (or try `@nosebridge/mock-device`);
- `npx expo prebuild --clean` ran after adding or updating a `@nosebridge/*` package.

Problems in Meta's toolkit itself belong in Meta's repositories
([iOS](https://github.com/meta/meta-wearables-dat-ios),
[Android](https://github.com/meta/meta-wearables-dat-android)).
