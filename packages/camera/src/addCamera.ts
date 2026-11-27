import type { DeviceSession } from '@nosebridge/core';

import NativeModule, { type Camera } from './NosebridgeCameraModule';
import type { StreamConfiguration } from './types';

/**
 * Attaches the camera to a session. The session must be `started`, and the app needs the camera
 * permission (`Wearables.requestPermission('camera')`).
 *
 * Throws `SESSION_IDLE` before the session started and `CAPABILITY_ALREADY_ACTIVE` when a camera
 * is already attached.
 */
export function addCamera(session: DeviceSession, configuration: StreamConfiguration = {}): Camera {
  const { audio, ...video } = configuration;
  return NativeModule.addCamera(session, {
    ...video,
    ...(audio ? { audio: audio === true ? {} : audio } : {}),
  });
}
