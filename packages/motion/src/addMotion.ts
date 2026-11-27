import type { DeviceSession } from '@nosebridge/core';

import NativeModule, { type Motion } from './NosebridgeMotionModule';
import type { MotionConfiguration } from './types';

/**
 * Attaches the motion sensors of a `started` session's glasses, stopped. Call `start()` to receive
 * samples.
 *
 * Throws `SESSION_IDLE` before the session started and `CAPABILITY_ALREADY_ACTIVE` when motion is
 * already attached.
 *
 * @experimental See {@link Motion}.
 */
export function addMotion(session: DeviceSession, configuration: MotionConfiguration = {}): Motion {
  return NativeModule.addMotion(session, configuration);
}
