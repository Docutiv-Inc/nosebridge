import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { NativeModule, requireNativeModule, SharedObject } from 'expo';

import type { SpeechState, TranscriptionResult } from './types';

export type SpeechEvents = {
  onStateChange(event: { state: SpeechState }): void;
  onTranscription(event: TranscriptionResult): void;
  onLocaleChange(event: { locale: string }): void;
  onError(event: NosebridgeErrorEvent): void;
};

/**
 * Speech recognition on the glasses (their microphones, on-device recognition), attached to a
 * started {@link DeviceSession}. `start()` it, then transcriptions arrive through
 * `onTranscription`.
 *
 * @experimental Meta marks speech "dev and beta only": it works in development and beta builds but
 * not in apps released to the public.
 */
export declare class Speech extends SharedObject<SpeechEvents> {
  readonly state: SpeechState;
  /** The glasses' language, such as `en_US`, or `null` until the first `start()` answered. */
  readonly locale: string | null;
  /** Starts listening. Failures arrive through `onError`. */
  start(): void;
  /** Stops listening. It can be started again. */
  stop(): void;
  /** Stops and detaches the capability from its session, so `addSpeech` can be called again. */
  remove(): void;
}

declare class NosebridgeSpeechNativeModule extends NativeModule {
  Speech: typeof Speech;
  addSpeech(session: DeviceSession): Speech;
}

export default requireNativeModule<NosebridgeSpeechNativeModule>('NosebridgeSpeech');
