import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { useDeviceSessionState } from '@nosebridge/core';
import { type ReactNode, useEffect, useState } from 'react';

import { addDisplay, isPlayingVideo } from './Display';
import type { Display } from './NosebridgeDisplayModule';
import type { DisplayState } from './types';

/** The live state of a display, or `null` without one. */
export function useDisplayState(display: Display | null | undefined): DisplayState | null {
  const [state, setState] = useState<DisplayState | null>(() => display?.state ?? null);
  useEffect(() => {
    if (!display) {
      setState(null);
      return;
    }
    setState(display.state);
    const sub = display.addListener('onStateChange', (event) => setState(event.state));
    return () => sub.remove();
  }, [display]);
  return state;
}

export interface UseDisplayOptions {
  /** Attach the display only while `true`. Defaults to `true`. */
  enabled?: boolean;
}

export interface UseDisplayResult {
  display: Display | null;
  state: DisplayState | null;
  error: NosebridgeErrorEvent | null;
}

/** Attaches a display once `session` is `started` and detaches it on unmount. */
export function useDisplay(
  session: DeviceSession | null,
  options: UseDisplayOptions = {},
): UseDisplayResult {
  const { enabled = true } = options;
  const sessionState = useDeviceSessionState(session);
  const [display, setDisplay] = useState<Display | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const state = useDisplayState(display);
  const ready =
    enabled && session != null && (sessionState === 'started' || sessionState === 'paused');

  useEffect(() => {
    if (!ready || !session) return;
    let attached: Display;
    try {
      attached = addDisplay(session);
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    setError(null);
    setDisplay(attached);
    return () => {
      attached.stop();
      attached.release();
      setDisplay(null);
    };
  }, [ready, session]);

  return { display, state, error };
}

/**
 * Keeps `content` on the display: sends it when the display reaches `started` and whenever it
 * changes. Content is compared after every render, and only changes are sent to the glasses.
 *
 * While a video from `display.playVideo()` is playing, content waits, and it's sent again when the
 * video ends or stops.
 */
export function useDisplayContent(
  display: Display | null,
  content: ReactNode,
): { error: NosebridgeErrorEvent | null } {
  const state = useDisplayState(display);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const [, setVideoEnded] = useState(0);

  useEffect(() => {
    if (!display) return;
    const sub = display.addListener('onVideoEvent', (event) => {
      if (event.type === 'ended' || event.type === 'stopped' || event.type === 'error') {
        setVideoEnded((n) => n + 1);
      }
    });
    return () => sub.remove();
  }, [display]);

  // No dependency list: content is a new element every render, and render() skips unchanged content.
  useEffect(() => {
    if (!display || state !== 'started' || isPlayingVideo(display)) return;
    let current = true;
    display.render(content).then(
      () => current && setError(null),
      (e: unknown) => {
        if (!current) return;
        const next = toErrorEvent(e);
        // Keep the same object for the same error, so a failing render doesn't loop.
        setError((prev) =>
          prev?.code === next.code && prev.message === next.message ? prev : next,
        );
      },
    );
    return () => {
      current = false;
    };
  });

  return { error };
}

export function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
