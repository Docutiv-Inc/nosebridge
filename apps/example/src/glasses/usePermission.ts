import {
  type NosebridgeErrorEvent,
  type Permission,
  type PermissionStatus,
  Wearables,
} from '@nosebridge/core';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toErrorEvent } from './errors';
import { useGlasses } from './GlassesProvider';

export interface PermissionResult {
  /** `null` while unknown: not registered yet, no glasses linked, or still checking. */
  status: PermissionStatus | null;
  /** Opens Meta AI so the person can allow it. */
  request: () => Promise<void>;
  requesting: boolean;
  error: NosebridgeErrorEvent | null;
}

/**
 * A glasses permission (`camera` or `microphone`). These are granted per app in the Meta AI app,
 * not in iOS or Android settings: `checkPermissionStatus` reads it silently and
 * `requestPermission` sends the person to Meta AI and resolves with their answer.
 */
export function usePermission(permission: Permission): PermissionResult {
  const { registration, devices } = useGlasses();
  const [status, setStatus] = useState<PermissionStatus | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const focused = useIsFocused();
  const ready = registration === 'registered' && devices.length > 0 && focused;

  const check = useCallback(() => {
    Wearables.checkPermissionStatus(permission).then(
      (next) => {
        setStatus(next);
        setError(null);
      },
      (e: unknown) => {
        setStatus(null);
        setError(toErrorEvent(e));
      },
    );
  }, [permission]);

  // Check when glasses show up or the screen comes into view, and again when coming back to the
  // app: the person may have changed it in Meta AI meanwhile.
  useEffect(() => {
    if (!ready) return;
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [ready, check]);

  const request = useCallback(async () => {
    setRequesting(true);
    try {
      setStatus(await Wearables.requestPermission(permission));
      setError(null);
    } catch (e) {
      setError(toErrorEvent(e));
    } finally {
      setRequesting(false);
    }
  }, [permission]);

  const registered = registration === 'registered';
  return {
    status: registered ? status : null,
    request,
    requesting,
    error: registered ? error : null,
  };
}
