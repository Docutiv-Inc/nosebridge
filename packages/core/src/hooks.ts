import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import type { NosebridgeErrorEvent } from './errors';
import type { DeviceSession } from './NosebridgeCoreModule';
import type {
  Device,
  DeviceId,
  DeviceSelector,
  DeviceSessionState,
  RegistrationState,
} from './types';
import { Wearables } from './Wearables';

function createNativeStore<T>(
  read: () => T,
  subscribe: (onChange: (value: T) => void) => { remove(): void },
) {
  let value: T | undefined;
  let hasValue = false;
  const listeners = new Set<() => void>();
  let subscription: { remove(): void } | null = null;

  return {
    getSnapshot(): T {
      if (!hasValue) {
        value = read();
        hasValue = true;
      }
      return value as T;
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      if (!subscription) {
        subscription = subscribe((next) => {
          value = next;
          hasValue = true;
          for (const l of listeners) l();
        });
        // Catch changes that happened before the native subscription existed.
        value = read();
        hasValue = true;
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && subscription) {
          subscription.remove();
          subscription = null;
          hasValue = false;
        }
      };
    },
  };
}

/** Hooks must not throw while the SDK isn't initialized yet; they report empty values instead. */
function safely<T>(read: () => T, fallback: T): () => T {
  return () => {
    try {
      return Wearables.isInitialized() ? read() : fallback;
    } catch {
      return fallback;
    }
  };
}

const NO_DEVICES: Device[] = [];

const registrationStore = createNativeStore<RegistrationState>(
  safely(() => Wearables.getRegistrationState(), 'unavailable'),
  (onChange) => Wearables.addRegistrationStateListener(onChange),
);

const devicesStore = createNativeStore<Device[]>(
  safely(() => Wearables.getDevices(), NO_DEVICES),
  (onChange) => Wearables.addDevicesListener(onChange),
);

/** The app's current registration state with Meta AI. */
export function useRegistrationState(): RegistrationState {
  return useSyncExternalStore(registrationStore.subscribe, registrationStore.getSnapshot);
}

/** Every device linked to Meta AI, kept up to date. */
export function useDevices(): Device[] {
  return useSyncExternalStore(devicesStore.subscribe, devicesStore.getSnapshot);
}

/** One linked device, or `null` when it is not linked. */
export function useDevice(deviceId: DeviceId | null | undefined): Device | null {
  const devices = useDevices();
  return useMemo(
    () => (deviceId ? (devices.find((d) => d.id === deviceId) ?? null) : null),
    [devices, deviceId],
  );
}

/** The live state of a session, or `null` without a session. */
export function useDeviceSessionState(
  session: DeviceSession | null | undefined,
): DeviceSessionState | null {
  const [state, setState] = useState<DeviceSessionState | null>(() => session?.state ?? null);
  useEffect(() => {
    if (!session) {
      setState(null);
      return;
    }
    setState(session.state);
    const sub = session.addListener('onStateChange', (event) => setState(event.state));
    return () => sub.remove();
  }, [session]);
  return state;
}

export interface UseDeviceSessionOptions {
  /** Which glasses to connect to. Defaults to `{ type: 'auto' }`. */
  selector?: DeviceSelector;
  /** Create the session only while `true`, for example once registered. Defaults to `true`. */
  enabled?: boolean;
  /** Call `start()` right after creating the session. Defaults to `true`. */
  autoStart?: boolean;
}

export interface UseDeviceSessionResult {
  session: DeviceSession | null;
  state: DeviceSessionState | null;
  /** The last error thrown while creating or starting, or reported by the session. */
  error: NosebridgeErrorEvent | null;
}

/**
 * Creates a {@link DeviceSession} while the component is mounted, and stops and releases it on
 * unmount or when the selector changes. A session that reaches `stopped` is replaced by a new one
 * the next time `enabled` turns `true`.
 */
export function useDeviceSession(options: UseDeviceSessionOptions = {}): UseDeviceSessionResult {
  const { enabled = true, autoStart = true } = options;
  const selectorKey = JSON.stringify(options.selector ?? { type: 'auto' });
  const selectorRef = useRef(options.selector);
  selectorRef.current = options.selector;

  const [session, setSession] = useState<DeviceSession | null>(null);
  const [error, setError] = useState<NosebridgeErrorEvent | null>(null);
  const state = useDeviceSessionState(session);

  // biome-ignore lint/correctness/useExhaustiveDependencies: selectorKey stands in for the selector object
  useEffect(() => {
    if (!enabled) return;
    let created: DeviceSession;
    try {
      created = Wearables.createSession(selectorRef.current);
    } catch (e) {
      setError(toErrorEvent(e));
      return;
    }
    const errorSub = created.addListener('onError', setError);
    setError(null);
    setSession(created);
    if (autoStart) {
      try {
        created.start();
      } catch (e) {
        setError(toErrorEvent(e));
      }
    }
    return () => {
      errorSub.remove();
      created.stop();
      created.release();
      setSession(null);
    };
  }, [enabled, autoStart, selectorKey]);

  return { session, state, error };
}

function toErrorEvent(e: unknown): NosebridgeErrorEvent {
  if (e instanceof Error) {
    return { code: (e as { code?: string }).code ?? 'UNKNOWN', message: e.message };
  }
  return { code: 'UNKNOWN', message: String(e) };
}
