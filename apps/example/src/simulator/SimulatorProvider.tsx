import {
  type GlassesModel,
  MockDeviceKit,
  type MockGlasses,
  setMockCameraFeed,
} from '@nosebridge/mock-device';
import { Asset } from 'expo-asset';
import * as Device from 'expo-device';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useGlasses } from '@/glasses/GlassesProvider';

/**
 * Simulated glasses from `@nosebridge/mock-device`, so the whole app works without hardware or
 * the Meta AI app. While enabled, every `@nosebridge/core` call talks to the simulated pair.
 *
 * Only development builds include it (see `SIMULATOR_AVAILABLE`); on a simulator or emulator it
 * starts with simulated Meta Ray-Ban Display glasses, so every tab works right away.
 */
export const SIMULATOR_AVAILABLE =
  // End-to-end tests (.maestro/) run a release build with `EXPO_PUBLIC_E2E=1`.
  __DEV__ || process.env.EXPO_PUBLIC_E2E === '1';

interface SimulatorContextValue {
  enabled: boolean;
  /** The simulated pair, once paired. */
  glasses: MockGlasses | null;
  model: GlassesModel;
  busy: boolean;
  /** Turns simulation on with a new pair of `model` glasses, replacing any previous pair. */
  enable: (model?: GlassesModel) => Promise<void>;
  /** Removes the simulated glasses and goes back to real hardware. */
  disable: () => Promise<void>;
}

const SimulatorContext = createContext<SimulatorContextValue | null>(null);

export function SimulatorProvider({ children }: { children: ReactNode }) {
  const { initialization } = useGlasses();
  const [glasses, setGlasses] = useState<MockGlasses | null>(null);
  const [model, setModel] = useState<GlassesModel>('metaRayBanDisplay');
  const [busy, setBusy] = useState(false);
  const glassesRef = useRef<MockGlasses | null>(null);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      glassesRef.current = null;
      setGlasses(null);
      if (MockDeviceKit.isEnabled) await MockDeviceKit.disable();
    } finally {
      setBusy(false);
    }
  }, []);

  const enable = useCallback(async (nextModel: GlassesModel = 'metaRayBanDisplay') => {
    setBusy(true);
    try {
      // Registered with Meta AI and every permission granted, like a fully set-up phone.
      MockDeviceKit.enable({ initiallyRegistered: true, initialPermissionsGranted: true });
      if (glassesRef.current) await MockDeviceKit.unpair(glassesRef.current);
      const paired = await pairGlasses(nextModel);
      glassesRef.current = paired;
      setGlasses(paired);
      setModel(nextModel);
    } finally {
      setBusy(false);
    }
  }, []);

  const initialized = initialization?.initialized === true;
  useEffect(() => {
    if (!SIMULATOR_AVAILABLE || !initialized) return;
    (async () => {
      // Native state outlives a JS reload, but our handles to the old glasses don't: start over.
      if (MockDeviceKit.isEnabled) await MockDeviceKit.disable();
      if (!Device.isDevice) await enable('metaRayBanDisplay');
    })();
  }, [initialized, enable]);

  const value = useMemo<SimulatorContextValue>(
    () => ({ enabled: glasses != null, glasses, model, busy, enable, disable }),
    [glasses, model, busy, enable, disable],
  );
  return <SimulatorContext value={value}>{children}</SimulatorContext>;
}

export function useSimulator(): SimulatorContextValue {
  const value = use(SimulatorContext);
  if (!value) throw new Error('useSimulator() must be used inside <SimulatorProvider>');
  return value;
}

/** Pairs simulated glasses and gets them ready: powered on, unfolded, worn, with a camera feed. */
async function pairGlasses(model: GlassesModel): Promise<MockGlasses> {
  const glasses = MockDeviceKit.pairGlasses(model);

  // What the simulated camera streams (an HEVC video) and what photo captures return.
  const [feed, photo] = await Asset.loadAsync([
    require('@/assets/simulator/camera-feed.mp4'),
    require('@/assets/simulator/photo.jpg'),
  ]);
  if (feed?.localUri) setMockCameraFeed(glasses, { uri: feed.localUri });
  if (photo?.localUri) {
    glasses.setCapturedImage(photo.localUri); // stream.capturePhoto()
    glasses.setCapturedPhoto(photo.localUri); // camera.photo.capture(), experimental
  }

  // New glasses start powered off and folded; they show up in `Wearables.getDevices()` once on.
  glasses.powerOn();
  glasses.unfold();
  glasses.don();
  glasses.setBatteryLevel(82);
  return glasses;
}
