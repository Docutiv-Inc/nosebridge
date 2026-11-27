import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { NativeModule, requireNativeModule, SharedObject } from 'expo';

import type { InputEvent, InputsConfiguration, InputsState } from './types';

export type InputsEvents = {
  onStateChange(event: { state: InputsState }): void;
  onInput(event: InputEvent): void;
  onError(event: NosebridgeErrorEvent): void;
};

/**
 * Buttons, touchpad swipes and Neural Band gestures from the glasses, attached to a started
 * {@link DeviceSession}. Events arrive through `onInput` while the state is `active`.
 *
 * @experimental Meta marks inputs "dev and beta only": they work in development and beta builds
 * but not in apps released to the public.
 */
export declare class Inputs extends SharedObject<InputsEvents> {
  readonly state: InputsState;
  readonly configuration: Required<InputsConfiguration>;
  /** Detaches the capability from its session, so `addInputs` can be called again. */
  remove(): void;
}

declare class NosebridgeInputsNativeModule extends NativeModule {
  Inputs: typeof Inputs;
  addInputs(session: DeviceSession, configuration: InputsConfiguration): Inputs;
}

export default requireNativeModule<NosebridgeInputsNativeModule>('NosebridgeInputs');
