/** Code shown on the page. Kept in sync with the README and the docs. */

export const displaySnippet = `import { useDeviceSession } from '@nosebridge/core';
import { Button, FlexBox, Text, WearablesDisplay } from '@nosebridge/display';
import { useState } from 'react';

export function Counter() {
  const [count, setCount] = useState(0);
  const { session } = useDeviceSession({
    selector: { type: 'auto', requireDisplay: true },
  });

  return (
    <WearablesDisplay session={session}>
      <FlexBox gap={12} padding={16}>
        <Text variant="heading">{count} taps</Text>
        <Button label="Tap" icon="plus" onPress={() => setCount((c) => c + 1)} />
      </FlexBox>
    </WearablesDisplay>
  );
}`;

export const cameraSnippet = `import { useCamera, WearablesCameraView } from '@nosebridge/camera';
import { useDeviceSession, useRegistrationState, Wearables } from '@nosebridge/core';
import { Button } from 'react-native';

export function GlassesPreview() {
  const registration = useRegistrationState();
  const { session } = useDeviceSession({ enabled: registration === 'registered' });
  const { stream } = useCamera(session, { resolution: 'medium', frameRate: 24 });

  if (registration !== 'registered') {
    return <Button title="Connect glasses" onPress={() => Wearables.startRegistration()} />;
  }
  return <WearablesCameraView stream={stream} style={{ flex: 1 }} />;
}`;

export const simulatedSnippet = `import { Wearables } from '@nosebridge/core';
import { MockDeviceKit } from '@nosebridge/mock-device';

await Wearables.initialize();

if (__DEV__) {
  MockDeviceKit.enable({ initiallyRegistered: true, initialPermissionsGranted: true });

  const glasses = MockDeviceKit.pairGlasses('metaRayBanDisplay');
  glasses.powerOn();
  glasses.unfold();
  glasses.don(); // worn
  glasses.setBatteryLevel(82);
}`;

export const configSnippet = `{
  "expo": {
    "scheme": "myapp",
    "plugins": ["@nosebridge/core", "@nosebridge/camera"]
  }
}`;

export const hookSnippet = `const { session } = useDeviceSession({ enabled: registration === 'registered' });
const { stream } = useCamera(session, { resolution: 'medium', frameRate: 24 });

return <WearablesCameraView stream={stream} style={{ flex: 1 }} />;`;

/** The simulated-glasses log in the hero, one line per call above. */
export const simulatedLog = [
  { call: "pairGlasses('metaRayBanDisplay')", result: 'paired' },
  { call: 'powerOn()', result: 'on' },
  { call: 'unfold()', result: 'unfolded' },
  { call: 'don()', result: 'worn' },
  { call: 'setBatteryLevel(82)', result: '82%' },
];

export const packages = [
  { key: 'core', name: '@nosebridge/core', docs: '/reference/core/', experimental: false },
  { key: 'camera', name: '@nosebridge/camera', docs: '/reference/camera/', experimental: false },
  { key: 'display', name: '@nosebridge/display', docs: '/reference/display/', experimental: false },
  {
    key: 'mockDevice',
    name: '@nosebridge/mock-device',
    docs: '/reference/mock-device/',
    experimental: false,
  },
  { key: 'inputs', name: '@nosebridge/inputs', docs: '/experimental/inputs/', experimental: true },
  { key: 'motion', name: '@nosebridge/motion', docs: '/experimental/motion/', experimental: true },
  { key: 'speech', name: '@nosebridge/speech', docs: '/experimental/speech/', experimental: true },
] as const;
