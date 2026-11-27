import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { NativeModule, requireNativeModule, SharedObject } from 'expo';

import type { MotionConfiguration, MotionSample, MotionState } from './types';

export type MotionEvents = {
  onStateChange(event: { state: MotionState }): void;
  onSample(event: MotionSample): void;
  onError(event: NosebridgeErrorEvent): void;
};

/**
 * Motion sensors of the glasses, attached to a started {@link DeviceSession}. It's added stopped:
 * `start()` it, then samples arrive through `onSample` while the state is `started`.
 *
 * @experimental Meta marks motion "dev and beta only": it works in development and beta builds
 * but not in apps released to the public.
 */
export declare class Motion extends SharedObject<MotionEvents> {
  readonly state: MotionState;
  readonly configuration: Required<MotionConfiguration>;
  /** Starts sending samples. Does nothing unless the state is `stopped`. */
  start(): void;
  /** Stops sending samples. It can be started again. */
  stop(): void;
  /** Stops and detaches the capability from its session, so `addMotion` can be called again. */
  remove(): void;
}

declare class NosebridgeMotionNativeModule extends NativeModule {
  Motion: typeof Motion;
  addMotion(session: DeviceSession, configuration: MotionConfiguration): Motion;
}

export default requireNativeModule<NosebridgeMotionNativeModule>('NosebridgeMotion');
