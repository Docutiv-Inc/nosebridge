import { requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

import type { CameraStream } from './NosebridgeCameraModule';

export interface WearablesCameraViewProps extends ViewProps {
  /** The stream to render. Frames are drawn natively and never cross into JS. */
  stream: CameraStream | null;
  /** Defaults to `contain`. */
  resizeMode?: 'contain' | 'cover' | 'stretch';
}

const NativeView = requireNativeView<WearablesCameraViewProps>('NosebridgeCamera');

/** Live preview of the glasses camera. Keeps showing the last frame while the stream is paused. */
export function WearablesCameraView(props: WearablesCameraViewProps) {
  return <NativeView {...props} />;
}
