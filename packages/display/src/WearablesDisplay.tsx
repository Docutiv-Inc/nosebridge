import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { type ReactNode, useEffect, useRef } from 'react';

import { useDisplay, useDisplayContent } from './hooks';
import type { Display } from './NosebridgeDisplayModule';
import type { DisplayState } from './types';

export interface WearablesDisplayProps {
  /** A session on display glasses: `useDeviceSession({ selector: { type: 'auto', requireDisplay: true } })`. */
  session: DeviceSession | null;
  /** Attach the display only while `true`. Defaults to `true`. */
  enabled?: boolean;
  /** What the glasses show, built from `FlexBox`, `Text`, `Image`, `Icon`, `Button` and `ButtonGroup`. */
  children?: ReactNode;
  onStateChange?: (state: DisplayState) => void;
  onError?: (error: NosebridgeErrorEvent) => void;
  /** Receives the attached display, for `playVideo()` and friends. */
  onDisplay?: (display: Display | null) => void;
}

/**
 * Shows its children on the glasses' display and keeps them in sync with your component's state.
 * Renders nothing on the phone.
 *
 * ```tsx
 * <WearablesDisplay session={session}>
 *   <FlexBox gap={12} padding={16}>
 *     <Text variant="heading">{count} taps</Text>
 *     <Button label="Tap" onPress={() => setCount((c) => c + 1)} />
 *   </FlexBox>
 * </WearablesDisplay>
 * ```
 */
export function WearablesDisplay({
  session,
  enabled,
  children,
  onStateChange,
  onError,
  onDisplay,
}: WearablesDisplayProps): null {
  const { display, state, error: attachError } = useDisplay(session, { enabled });
  const { error: renderError } = useDisplayContent(display, children);
  const callbacks = useRef({ onStateChange, onError, onDisplay });
  callbacks.current = { onStateChange, onError, onDisplay };

  useEffect(() => {
    callbacks.current.onDisplay?.(display);
  }, [display]);
  useEffect(() => {
    if (state) callbacks.current.onStateChange?.(state);
  }, [state]);
  const error = attachError ?? renderError;
  useEffect(() => {
    if (error) callbacks.current.onError?.(error);
  }, [error]);

  return null;
}
