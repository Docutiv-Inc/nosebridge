import type { DeviceSession } from '@nosebridge/core';

import NativeModule, { type Speech } from './NosebridgeSpeechModule';

/**
 * Attaches speech recognition to a `started` session, stopped. Call `start()` to listen.
 *
 * Throws `SESSION_IDLE` before the session started and `CAPABILITY_ALREADY_ACTIVE` when speech is
 * already attached.
 *
 * @experimental See {@link Speech}.
 */
export function addSpeech(session: DeviceSession): Speech {
  return NativeModule.addSpeech(session);
}
