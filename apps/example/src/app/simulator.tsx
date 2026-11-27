import {
  type GlassesModel,
  type MockCameraFeedOption,
  MockDeviceKit,
  MockDevicePanel,
  type MockGlasses,
} from '@nosebridge/mock-device';
import { Asset } from 'expo-asset';
import * as Device from 'expo-device';
import { useEffect, useState } from 'react';
import { Platform, Switch } from 'react-native';

import { modelName } from '@/glasses/format';
import { SIMULATOR_AVAILABLE, useSimulator } from '@/simulator/SimulatorProvider';
import { Icon, Notice, Row, Screen, Section, useColors } from '@/ui';

const MODELS: GlassesModel[] = [
  'metaRayBanDisplay',
  'rayBanMeta',
  'rayBanMetaOptics',
  'oakleyMetaHSTN',
  'oakleyMetaVanguard',
  'metaGlasses',
];

/**
 * Controls for simulated glasses from `@nosebridge/mock-device`: change what the "hardware" does
 * and watch the rest of the app react, exactly as it would with real glasses.
 */
export default function SimulatorScreen() {
  const colors = useColors();
  const simulator = useSimulator();

  if (!SIMULATOR_AVAILABLE) {
    return (
      <Screen title="Simulator">
        <Notice tone="neutral" title="Simulated glasses are only in development builds." />
      </Screen>
    );
  }

  return (
    <Screen
      title="Simulator"
      subtitle="Simulated glasses for building and testing without hardware."
    >
      <Section footer="While on, the app talks to simulated glasses instead of real ones. They start connected to Meta AI with every permission allowed.">
        <Row
          icon="simulator"
          title="Simulated glasses"
          right={
            <Switch
              value={simulator.enabled}
              disabled={simulator.busy}
              onValueChange={(on) => (on ? simulator.enable(simulator.model) : simulator.disable())}
              trackColor={{ true: colors.accent }}
            />
          }
        />
      </Section>

      {simulator.enabled ? (
        <Section title="Model">
          {MODELS.map((model) => (
            <Row
              key={model}
              icon="glasses"
              iconTone={model === simulator.model ? 'accent' : 'neutral'}
              title={modelName(model)}
              detail={model === 'metaRayBanDisplay' ? 'Camera and display' : 'Camera'}
              right={
                model === simulator.model ? (
                  <Icon name="check" size={18} color={colors.accent} />
                ) : null
              }
              disabled={simulator.busy}
              onPress={() => model !== simulator.model && simulator.enable(model)}
            />
          ))}
        </Section>
      ) : null}

      {/* New glasses, new controls: their state starts over. */}
      {simulator.glasses ? (
        <GlassesControls key={simulator.glasses.deviceId} glasses={simulator.glasses} />
      ) : null}
    </Screen>
  );
}

/**
 * `<MockDevicePanel>` from `@nosebridge/mock-device` controls one simulated pair: power, hinges,
 * wearing, battery, temperature, the touchpad, the camera feed, permissions and updates, plus a
 * preview of the display. Each control is one `MockGlasses` call; the panel's source shows which.
 */
function GlassesControls({ glasses }: { glasses: MockGlasses }) {
  const colors = useColors();
  const cameraFeeds = useCameraFeeds();
  const [testServerPort, setTestServerPort] = useState<number | null>(null);

  return (
    <>
      {/* The Display tab already mirrors the glasses, so the panel skips its own preview. */}
      <MockDevicePanel glasses={glasses} cameraFeeds={cameraFeeds} showDisplayPreview={false} />

      {Platform.OS === 'ios' ? (
        <Section
          title="UI tests"
          footer="A local HTTP server that end-to-end tests use to drive the simulated glasses, for example to tap elements on the display."
        >
          <Row
            icon="server"
            title="Test server"
            value={testServerPort ? `Port ${testServerPort}` : undefined}
            right={
              <Switch
                value={testServerPort != null}
                trackColor={{ true: colors.accent }}
                onValueChange={async (on) => {
                  if (on) setTestServerPort(await MockDeviceKit.startTestServer(9000));
                  else {
                    await MockDeviceKit.stopTestServer();
                    setTestServerPort(null);
                  }
                }}
              />
            }
          />
        </Section>
      ) : null}
    </>
  );
}

/**
 * The bundled sample clip (what `SimulatorProvider` streams first), plus the phone's cameras on a
 * real phone. Simulators and emulators have no camera to stream.
 */
function useCameraFeeds(): MockCameraFeedOption[] {
  const [clipUri, setClipUri] = useState<string | null>(null);
  useEffect(() => {
    Asset.loadAsync(require('@/assets/simulator/camera-feed.mp4')).then(([clip]) =>
      setClipUri(clip?.localUri ?? null),
    );
  }, []);

  const feeds: MockCameraFeedOption[] = [];
  if (clipUri) feeds.push({ label: 'Sample clip', feed: { uri: clipUri } });
  if (Device.isDevice) {
    feeds.push({ label: 'Back camera', feed: { phoneCamera: 'back' } });
    feeds.push({ label: 'Front camera', feed: { phoneCamera: 'front' } });
  }
  return feeds;
}
