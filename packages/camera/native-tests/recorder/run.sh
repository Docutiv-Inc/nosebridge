#!/bin/sh
# Builds ios/NBRecorder.swift for macOS against small stand-ins for the SDK types and checks the
# MP4 files it writes: HEVC passthrough, H.264 encoding, AAC audio and timestamps.
# Needs macOS with Xcode. Usage: sh native-tests/recorder/run.sh
set -eu

HERE="$(cd "$(dirname "$0")" && pwd)"
PACKAGE="$(cd "$HERE/../.." && pwd)"
CLIP="$PACKAGE/../../apps/example/assets/simulator/camera-feed.mp4"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# The recorder without its SDK imports; Stubs.swift stands in for them.
grep -vE '^import (MWDATCamera|NosebridgeCore)$' "$PACKAGE/ios/NBRecorder.swift" > "$WORK/NBRecorder.swift"
swiftc -O -suppress-warnings -o "$WORK/recorder-test" \
  "$HERE/Stubs.swift" "$WORK/NBRecorder.swift" "$HERE/main.swift"
"$WORK/recorder-test" "$CLIP" "$WORK"
