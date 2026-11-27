import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { useDeviceSessionState } from '@nosebridge/core';
import { useEffect, useRef, useState } from 'react';

import { addSpeech } from './addSpeech';
import type { Speech } from './NosebridgeSpeechModule';
import type { SpeechState, TranscriptionResult } from './types';

export interface UseSpeechOptions {
  /** Attach only while `true`. Defaults to `true`. */
  enabled?: boolean;
}

export interface UseSpeechResult {
  speech: Speech | null;
  state: SpeechState | null;
  /** The glasses' language, once known. */
  locale: string | null;
  error: NosebridgeErrorEvent | null;
}

/**
 * Attaches speech recognition once `session` is `started`, and removes it on unmount. It's
 * attached stopped: call `speech.start()` when the app wants to listen.
 *
 * @experimental See {@link Speech}.
 */
export function useSpeech(
  session: DeviceSession | null,
  options: UseSpeechOptions = {},
): UseSpeechResult {
  const { enabled = true } = options;
  const sessionState = useDeviceSessionState(session);
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [state, setState] = useState<SpeechState | null>(null);
  const [locale, setLocale] = useState<string | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const ready =
    enabled && session != null && (sessionState === 'started' || sessionState === 'paused');

  useEffect(() => {
    if (!ready || !session) return;
    let attached: Speech;
    try {
      attached = addSpeech(session);
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    setError(null);
    setSpeech(attached);
    setState(attached.state);
    setLocale(attached.locale);
    const subs = [
      attached.addListener('onStateChange', (event) => {
        setState(event.state);
        // A new start clears the last failure.
        if (event.state === 'started') setError(null);
      }),
      attached.addListener('onLocaleChange', (event) => setLocale(event.locale)),
      attached.addListener('onError', setError),
    ];
    return () => {
      for (const sub of subs) sub.remove();
      attached.remove();
      attached.release();
      setSpeech(null);
      setState(null);
    };
  }, [ready, session]);

  return { speech, state, locale, error };
}

/** Calls `listener` for every transcription of `speech`. The listener can change between renders. */
export function useTranscriptionListener(
  speech: Speech | null | undefined,
  listener: (result: TranscriptionResult) => void,
): void {
  const current = useRef(listener);
  current.current = listener;
  useEffect(() => {
    if (!speech) return;
    const sub = speech.addListener('onTranscription', (result) => current.current(result));
    return () => sub.remove();
  }, [speech]);
}

/**
 * What the wearer said: `final` holds the finished phrases, oldest first, and `partial` the phrase
 * being said (or `null`).
 */
export function useTranscript(speech: Speech | null | undefined): {
  final: TranscriptionResult[];
  partial: TranscriptionResult | null;
  clear(): void;
} {
  const [final, setFinal] = useState<TranscriptionResult[]>([]);
  const [partial, setPartial] = useState<TranscriptionResult | null>(null);
  useTranscriptionListener(speech, (result) => {
    if (result.isFinal) {
      setFinal((previous) => [...previous, result]);
      setPartial(null);
    } else {
      setPartial(result);
    }
  });
  const clear = () => {
    setFinal([]);
    setPartial(null);
  };
  return { final, partial, clear };
}

function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
