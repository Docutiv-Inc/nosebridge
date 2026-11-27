import { type CameraStream, useFrameProcessor } from '@nosebridge/camera';
import { useState } from 'react';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * How bright the glasses' view is, from 0 to 1, measured by a frame processor.
 *
 * The processor is a worklet: it runs off the JavaScript thread, five times a second, on a
 * 32-pixel-wide grayscale copy of the frame (the full frame never reaches JavaScript).
 * `scheduleOnRN` hands the result back to React.
 */
export function useBrightness(stream: CameraStream | null): number | null {
  const [brightness, setBrightness] = useState<number | null>(null);

  useFrameProcessor(
    stream,
    (frame) => {
      'worklet';
      const pixels = frame.pixels;
      if (!pixels || pixels.length === 0) return;
      let sum = 0;
      for (let i = 0; i < pixels.length; i++) sum += pixels[i] ?? 0;
      scheduleOnRN(setBrightness, sum / pixels.length / 255);
    },
    [],
    { fps: 5, pixels: 'gray', width: 32 },
  );

  return stream ? brightness : null;
}
