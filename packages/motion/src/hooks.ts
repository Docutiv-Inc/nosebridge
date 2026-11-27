import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { useDeviceSessionState } from '@nosebridge/core';
import { useEffect, useRef, useState } from 'react';

import { addMotion } from './addMotion';
import type { Motion } from './NosebridgeMotionModule';
import type { MotionConfiguration, MotionSample, MotionState } from './types';

export interface UseMotionOptions extends MotionConfiguration {
  /** Attach only while `true`. Defaults to `true`. */
  enabled?: boolean;
  /** Call `start()` once attached. Defaults to `true`. */
  autoStart?: boolean;
}

export interface UseMotionResult {
  motion: Motion | null;
  state: MotionState | null;
  error: NosebridgeErrorEvent | null;
}

/**
 * Attaches motion once `session` is `started` (and starts it, unless `autoStart` is `false`), and
 * removes it on unmount or when the sampling rate changes.
 *
 * @experimental See {@link Motion}.
 */
export function useMotion(
  session: DeviceSession | null,
  options: UseMotionOptions = {},
): UseMotionResult {
  const { enabled = true, autoStart = true, samplingRate } = options;
  const sessionState = useDeviceSessionState(session);
  const [motion, setMotion] = useState<Motion | null>(null);
  const [state, setState] = useState<MotionState | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const ready =
    enabled && session != null && (sessionState === 'started' || sessionState === 'paused');

  useEffect(() => {
    if (!ready || !session) return;
    let attached: Motion;
    try {
      attached = addMotion(session, samplingRate ? { samplingRate } : {});
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    setError(null);
    setMotion(attached);
    setState(attached.state);
    const subs = [
      attached.addListener('onStateChange', (event) => setState(event.state)),
      attached.addListener('onError', setError),
    ];
    if (autoStart) attached.start();
    return () => {
      for (const sub of subs) sub.remove();
      attached.remove();
      attached.release();
      setMotion(null);
      setState(null);
    };
  }, [ready, session, samplingRate, autoStart]);

  return { motion, state, error };
}

/** Calls `listener` for every sample of `motion`. The listener can change between renders. */
export function useMotionSamples(
  motion: Motion | null | undefined,
  listener: (sample: MotionSample) => void,
): void {
  const current = useRef(listener);
  current.current = listener;
  useEffect(() => {
    if (!motion) return;
    const sub = motion.addListener('onSample', (sample) => current.current(sample));
    return () => sub.remove();
  }, [motion]);
}

/**
 * The latest sample of `motion`, or `null` before the first one. Re-renders on every sample, so
 * prefer {@link useMotionSamples} at high sampling rates.
 */
export function useMotionSample(motion: Motion | null | undefined): MotionSample | null {
  // Remember which capability the sample came from, so a new one starts empty.
  const [latest, setLatest] = useState<{ from: Motion; sample: MotionSample } | null>(null);
  useMotionSamples(motion, (sample) => {
    if (motion) setLatest({ from: motion, sample });
  });
  return latest && latest.from === motion ? latest.sample : null;
}

function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
