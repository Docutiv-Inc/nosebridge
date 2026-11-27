import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { useDeviceSessionState } from '@nosebridge/core';
import { useEffect, useRef, useState } from 'react';

import { addInputs } from './addInputs';
import type { Inputs } from './NosebridgeInputsModule';
import type { InputEvent, InputsConfiguration, InputsState } from './types';

export interface UseInputsOptions extends InputsConfiguration {
  /** Attach only while `true`. Defaults to `true`. */
  enabled?: boolean;
}

export interface UseInputsResult {
  inputs: Inputs | null;
  state: InputsState | null;
  error: NosebridgeErrorEvent | null;
}

/**
 * Attaches inputs once `session` is `started` and removes them on unmount, or when the
 * configuration changes. Pass `onInput` to receive events.
 *
 * @experimental See {@link Inputs}.
 */
export function useInputs(
  session: DeviceSession | null,
  onInput?: (event: InputEvent) => void,
  options: UseInputsOptions = {},
): UseInputsResult {
  const { enabled = true, sources, consumeBack } = options;
  const sessionState = useDeviceSessionState(session);
  const [inputs, setInputs] = useState<Inputs | null>(null);
  const [state, setState] = useState<InputsState | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const ready =
    enabled && session != null && (sessionState === 'started' || sessionState === 'paused');
  const configKey = JSON.stringify({ sources, consumeBack });

  useEffect(() => {
    if (!ready || !session) return;
    let attached: Inputs;
    try {
      attached = addInputs(session, JSON.parse(configKey));
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    setError(null);
    setInputs(attached);
    setState(attached.state);
    const subs = [
      attached.addListener('onStateChange', (event) => setState(event.state)),
      attached.addListener('onError', setError),
    ];
    return () => {
      for (const sub of subs) sub.remove();
      attached.remove();
      attached.release();
      setInputs(null);
      setState(null);
    };
  }, [ready, session, configKey]);

  useInputEvents(inputs, onInput);

  return { inputs, state, error };
}

/** Calls `listener` for every input event of `inputs`. The listener can change between renders. */
export function useInputEvents(
  inputs: Inputs | null | undefined,
  listener: ((event: InputEvent) => void) | undefined,
): void {
  const current = useRef(listener);
  current.current = listener;
  useEffect(() => {
    if (!inputs) return;
    const sub = inputs.addListener('onInput', (event) => current.current?.(event));
    return () => sub.remove();
  }, [inputs]);
}

function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
