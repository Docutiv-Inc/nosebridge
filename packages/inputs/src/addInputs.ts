import type { DeviceSession } from '@nosebridge/core';

import NativeModule, { type Inputs } from './NosebridgeInputsModule';
import type { InputsConfiguration } from './types';

/**
 * Starts receiving input from the glasses of a `started` session. Listen with
 * `inputs.addListener('onInput', ...)` or {@link useInputEvents}.
 *
 * Throws `SESSION_IDLE` before the session started and `CAPABILITY_ALREADY_ACTIVE` when inputs
 * are already attached.
 *
 * @experimental See {@link Inputs}.
 */
export function addInputs(session: DeviceSession, configuration: InputsConfiguration = {}): Inputs {
  return NativeModule.addInputs(session, configuration);
}
