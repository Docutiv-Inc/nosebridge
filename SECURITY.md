# Security policy

## Reporting a vulnerability

Please don't report security problems in public issues, discussions or pull requests.

Report them privately through GitHub:
[**Report a vulnerability**](https://github.com/Docutiv-Inc/nosebridge/security/advisories/new)
(the Security tab › Advisories › Report a vulnerability). Include what's affected (package and
version, iOS or Android), how to reproduce it, and the impact you expect.

We aim to acknowledge a report within 3 working days and to agree on a fix and disclosure timeline
with you within 10. Once a fix is released we publish a GitHub security advisory, crediting you
unless you'd rather stay anonymous.

## Supported versions

Fixes go into the latest release of each `@nosebridge/*` package. Nosebridge is at 0.x, so please
update to the latest version before reporting.

## Scope

In scope: the `@nosebridge/*` packages (TypeScript, Swift, Kotlin, the Expo config plugin), the
example app, and the docs and landing sites in this repository.

Out of scope, report these to their owners:

- Meta's Wearables Device Access Toolkit, the Meta AI app and the glasses: Meta's
  [bug bounty program](https://bugbounty.meta.com/)
- Expo and React Native: their own security policies
