import type { EventSubscription, SharedObject } from 'expo';
import { useEffect, useRef, useState } from 'react';

import type { NosebridgeErrorEvent } from './errors';
import NativeModule from './NosebridgeCoreModule';
import type { DeviceId, DeviceSelector } from './types';

/** Whether the stream is listening to a pair of glasses. */
export type VoiceInvocationsState = 'starting' | 'started' | 'stopped';

/** Errors reported by a {@link VoiceInvocationsStream}. */
export type VoiceInvocationErrorCode =
  | 'DEVICE_NOT_FOUND' // iOS
  | 'INVALID_WEARABLES_INTERFACE' // iOS
  | 'CHANNEL_NOT_CONNECTED'
  | 'CHANNEL_ERROR'
  | 'FAIL_TO_SEND_INIT_REQUEST'
  | 'FAIL_TO_SEND_MESSAGE'
  | 'INIT_REQUEST_ERROR'
  | 'INVALID_ACTION_MESSAGE_PROTO'
  | 'UNKNOWN_MESSAGE_TYPE'
  | 'ACTION_FAILED'
  | 'INVALID_SESSION_STATE';

/**
 * "Hey Meta, open <your app>". Answer it exactly once with `sendSuccess()` once the app is ready,
 * or `sendFailure()`: Meta AI waits for the answer and may show a fallback otherwise.
 */
export interface VoiceInvocation {
  readonly type: 'launchApp';
  /** The glasses that asked (iOS), or `null` (Android doesn't say). */
  readonly deviceId: DeviceId | null;
  /** Resolves with whether Meta AI received the answer. `output` is optional text for Meta AI. */
  sendSuccess(output?: string): Promise<boolean>;
  sendFailure(output?: string): Promise<boolean>;
}

/** @internal The native object behind {@link VoiceInvocationsStream}. */
export declare class NativeVoiceInvocationsStream extends SharedObject<{
  onInvocation(event: { id: string; type: 'launchApp'; deviceId: DeviceId | null }): void;
  onStateChange(event: { state: VoiceInvocationsState }): void;
  onError(event: NosebridgeErrorEvent): void;
}> {
  readonly state: VoiceInvocationsState;
  respond(id: string, success: boolean, output: string | null): Promise<boolean>;
  stop(): void;
}

/**
 * Receives voice invocations of this app from the glasses. Create one with
 * {@link startVoiceInvocations} (or `useVoiceInvocations`) early, so a "Hey Meta" that launched
 * the app is delivered.
 *
 * @experimental Meta marks voice invocations "dev and beta only". Enable Voice Invocation for the
 * app in the Wearables Developer Center; the app's name there is what users say.
 */
export interface VoiceInvocationsStream {
  readonly state: VoiceInvocationsState;
  addInvocationListener(listener: (invocation: VoiceInvocation) => void): EventSubscription;
  addStateListener(listener: (state: VoiceInvocationsState) => void): EventSubscription;
  addErrorListener(listener: (error: NosebridgeErrorEvent) => void): EventSubscription;
  /** Stops listening and releases the stream. Start a new one to listen again. */
  stop(): void;
}

/**
 * Starts listening for voice invocations from the glasses `selector` picks (by default whichever
 * glasses are active, following changes).
 *
 * @experimental See {@link VoiceInvocationsStream}.
 */
export function startVoiceInvocations(
  selector: DeviceSelector = { type: 'auto' },
): VoiceInvocationsStream {
  const native = NativeModule.startVoiceInvocations(selector);
  return {
    get state() {
      return native.state;
    },
    addInvocationListener(listener) {
      return native.addListener('onInvocation', ({ id, type, deviceId }) => {
        listener({
          type,
          deviceId,
          sendSuccess: (output) => native.respond(id, true, output ?? null),
          sendFailure: (output) => native.respond(id, false, output ?? null),
        });
      });
    },
    addStateListener(listener) {
      return native.addListener('onStateChange', ({ state }) => listener(state));
    },
    addErrorListener(listener) {
      return native.addListener('onError', listener);
    },
    stop() {
      native.stop();
      native.release();
    },
  };
}

/**
 * Whether the app was opened by a voice invocation (Android), or `null` where the SDK can't tell
 * (iOS). The invocation itself still arrives through a {@link VoiceInvocationsStream}.
 */
export function isVoiceInvocationLaunch(): boolean | null {
  return NativeModule.isVoiceInvocationLaunch();
}

export interface UseVoiceInvocationsOptions {
  /** Listen only while `true`, for example once registered. Defaults to `true`. */
  enabled?: boolean;
  /** Which glasses to listen to. Defaults to `{ type: 'auto' }`. */
  selector?: DeviceSelector;
}

/**
 * Listens for voice invocations while mounted and calls `onInvocation` for each one. Mount it near
 * the root of the app so invocations that launched the app are received.
 *
 * @experimental See {@link VoiceInvocationsStream}.
 */
export function useVoiceInvocations(
  onInvocation: (invocation: VoiceInvocation) => void,
  options: UseVoiceInvocationsOptions = {},
): { state: VoiceInvocationsState | null; error: NosebridgeErrorEvent | null } {
  const { enabled = true } = options;
  const selectorKey = JSON.stringify(options.selector ?? { type: 'auto' });
  const listener = useRef(onInvocation);
  listener.current = onInvocation;
  const [state, setState] = useState<VoiceInvocationsState | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stream: VoiceInvocationsStream;
    try {
      stream = startVoiceInvocations(JSON.parse(selectorKey));
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    setError(null);
    setState(stream.state);
    const subs = [
      stream.addInvocationListener((invocation) => listener.current(invocation)),
      stream.addStateListener(setState),
      stream.addErrorListener(setError),
    ];
    return () => {
      for (const sub of subs) sub.remove();
      stream.stop();
      setState(null);
    };
  }, [enabled, selectorKey]);

  return { state, error };
}

function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
