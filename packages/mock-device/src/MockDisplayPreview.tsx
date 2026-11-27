import { requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

import type { NativeMockGlasses } from './NosebridgeMockDeviceModule';

export interface MockDisplayPreviewProps extends ViewProps {
  /** Simulated `metaRayBanDisplay` glasses, powered on and worn. */
  glasses: NativeMockGlasses | null;
}

const NativeView = requireNativeView<MockDisplayPreviewProps>('NosebridgeMockDevice');

/**
 * Shows what simulated Meta Ray-Ban Display glasses are displaying, and lets you tap it. The
 * display is 600×600 and transparent, so give it a square size and your own background.
 *
 * Development only: keep it out of production builds.
 */
export function MockDisplayPreview(props: MockDisplayPreviewProps) {
  return <NativeView {...props} />;
}
