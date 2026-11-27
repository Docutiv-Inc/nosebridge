import {
  type Device,
  type DeviceSelector,
  type DeviceSession,
  type DeviceSessionState,
  type InitializationResult,
  type NosebridgeErrorEvent,
  type RegistrationState,
  useDevice,
  useDeviceSession,
  useDevices,
  useRegistrationState,
  useVoiceInvocations,
  type VoiceInvocationsState,
  Wearables,
} from '@nosebridge/core';
import { createContext, type ReactNode, use, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { describeError } from './errors';

interface GlassesContextValue {
  /** `null` until `Wearables.initialize()` resolves. */
  initialization: InitializationResult | null;
  registration: RegistrationState;
  /** Every pair of glasses linked to Meta AI. */
  devices: Device[];
  /** Which glasses to connect to: `auto`, or a pair the user picked. */
  selector: DeviceSelector;
  setSelector: (selector: DeviceSelector) => void;
  /** Lets people stop the session without disconnecting the app from Meta AI. */
  connectionEnabled: boolean;
  setConnectionEnabled: (enabled: boolean) => void;
  /** The app's one session, shared by the camera and the display. `null` while there's nothing to connect to. */
  session: DeviceSession | null;
  sessionState: DeviceSessionState | null;
  sessionError: NosebridgeErrorEvent | null;
  /** The glasses the session is connected to, kept up to date (battery, worn, ...). */
  device: Device | null;
  /** "Hey Meta, open Nosebridge" (experimental): whether we're listening, and the last request. */
  voice: { state: VoiceInvocationsState | null; lastRequest: VoiceRequest | null };
}

export interface VoiceRequest {
  at: Date;
  /** Whether Meta AI got our answer. */
  answered: boolean | null;
}

const GlassesContext = createContext<GlassesContextValue | null>(null);

/**
 * Everything the app needs from `@nosebridge/core`, set up once at the root:
 *
 * 1. Initialize the SDK.
 * 2. Answer registrations started from the Meta AI app.
 * 3. Keep one device session open while glasses are available. Capabilities (camera, display)
 *    attach to it, so screens share it instead of each opening their own.
 * 4. Answer "Hey Meta, open Nosebridge" (experimental).
 */
export function GlassesProvider({ children }: { children: ReactNode }) {
  // 1. Initialize. On iOS the SDK is configured at launch and this only reports the result; on
  //    Android it asks for the Bluetooth permission first. Hooks work before it resolves.
  const [initialization, setInitialization] = useState<InitializationResult | null>(null);
  useEffect(() => {
    Wearables.initialize().then(setInitialization, (error: Error) =>
      setInitialization({ initialized: false, errorCode: 'UNKNOWN', errorMessage: error.message }),
    );
  }, []);

  // 2. People can also connect from the Meta AI app. Meta AI then opens this app with a request
  //    that we confirm or decline, exactly once.
  useEffect(() => {
    const requests = Wearables.addRegistrationRequestListener((request) => {
      Alert.alert('Connect your glasses?', 'Meta AI wants to connect Nosebridge to your glasses.', [
        { text: 'Not now', style: 'cancel', onPress: () => request.cancel() },
        { text: 'Connect', onPress: () => request.continue() },
      ]);
    });
    // Android reports registration failures after the round trip to Meta AI.
    const errors = Wearables.addRegistrationErrorListener((error) => {
      const { title, message } = describeError(error);
      Alert.alert(title, message);
    });
    return () => {
      requests.remove();
      errors.remove();
    };
  }, []);

  const registration = useRegistrationState();
  const devices = useDevices();
  const [selector, setSelector] = useState<DeviceSelector>({ type: 'auto' });
  const [connectionEnabled, setConnectionEnabled] = useState(true);

  // 3. Open the session only once the selector has glasses to pick, so it doesn't fail with
  //    NO_ELIGIBLE_DEVICE. It closes when they go away and reopens when they're back.
  const eligibleDeviceId = useEligibleDeviceId(selector, registration === 'registered', devices);
  const {
    session,
    state: sessionState,
    error: sessionError,
  } = useDeviceSession({
    selector,
    enabled: connectionEnabled && eligibleDeviceId != null,
  });
  // `deviceId` is known once the session picked its glasses; the state change re-renders us.
  const device = useDevice(sessionState ? session?.deviceId : null);

  // 4. Voice invocations (experimental, dev and beta only). Listening near the root means a "Hey
  //    Meta" that launched the app still arrives. Answer each request once, when the app is ready
  //    for the wearer; Meta AI waits for it.
  const [lastRequest, setLastRequest] = useState<VoiceRequest | null>(null);
  const { state: voiceState } = useVoiceInvocations(
    (invocation) => {
      const at = new Date();
      setLastRequest({ at, answered: null });
      invocation.sendSuccess().then(
        (answered) => setLastRequest({ at, answered }),
        () => setLastRequest({ at, answered: false }),
      );
    },
    { enabled: registration === 'registered' },
  );
  const voice = useMemo(() => ({ state: voiceState, lastRequest }), [voiceState, lastRequest]);

  const value = useMemo<GlassesContextValue>(
    () => ({
      initialization,
      registration,
      devices,
      selector,
      setSelector,
      connectionEnabled,
      setConnectionEnabled,
      session,
      sessionState,
      sessionError,
      device,
      voice,
    }),
    [
      initialization,
      registration,
      devices,
      selector,
      connectionEnabled,
      session,
      sessionState,
      sessionError,
      device,
      voice,
    ],
  );

  return <GlassesContext value={value}>{children}</GlassesContext>;
}

export function useGlasses(): GlassesContextValue {
  const value = use(GlassesContext);
  if (!value) throw new Error('useGlasses() must be used inside <GlassesProvider>');
  return value;
}

/**
 * The glasses `selector` would connect to right now. `Wearables.getActiveDeviceId()` is a
 * snapshot, so read it again whenever the device list changes. Newly connected glasses can take
 * a moment to become eligible, so keep checking briefly while some are connected.
 */
function useEligibleDeviceId(
  selector: DeviceSelector,
  registered: boolean,
  devices: Device[],
): string | null {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  // Compare selectors by value: callers may pass a new object each render.
  const selectorKey = JSON.stringify(selector);

  useEffect(() => {
    if (!registered) {
      setDeviceId(null);
      return;
    }
    const current = Wearables.getActiveDeviceId(selector);
    setDeviceId(current);
    if (current || !devices.some((d) => d.linkState === 'connected')) return;
    const timer = setInterval(() => {
      const next = Wearables.getActiveDeviceId(selector);
      if (next) {
        setDeviceId(next);
        clearInterval(timer);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [selectorKey, registered, devices]);

  return deviceId;
}
