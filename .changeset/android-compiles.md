---
"@nosebridge/camera": patch
"@nosebridge/display": patch
---

Android: fix compile errors against Expo SDK 58, where a shared object's `appContext` is nullable. Photos, snapshots, recordings and display content now report `NO_CONTEXT` (camera) or a lost React context (display) when the app context is gone.
