import { installOnUIRuntime } from 'expo';
import { type DependencyList, useEffect, useMemo } from 'react';

import type { CameraStream } from './NosebridgeCameraModule';

/** Pixels a frame processor can ask for. */
export type FramePixelFormat = 'gray' | 'rgba';

export interface FrameProcessorOptions {
  /** How many frames a second, at most, reach the processor. Defaults to 5. */
  fps?: number;
  /**
   * Pixels to hand to the processor, scaled down to `width`: `gray` (1 byte per pixel), `rgba`
   * (4 bytes) or `none` (just the frame's size and time). Only `raw` streams have pixels.
   * Defaults to `none`.
   */
  pixels?: 'none' | FramePixelFormat;
  /** Width of the pixels in pixels; the height keeps the aspect ratio. Defaults to 160. */
  width?: number;
}

/** What a frame processor receives. */
export interface Frame {
  /** Presentation time in milliseconds, on the stream's clock. */
  timestamp: number;
  /** Size of the streamed frame. */
  sourceWidth: number;
  sourceHeight: number;
  /** Size of `pixels`, or 0 without pixels. */
  width: number;
  height: number;
  bytesPerRow: number;
  pixelFormat: FramePixelFormat | null;
  /** A copy of the scaled pixels, row by row, or `null`. */
  pixels: Uint8Array | null;
}

/** A worklet (`'worklet'` directive) called with stream frames, off the JS thread. */
export type FrameProcessor = (frame: Frame) => void;

type Worklets = {
  getUIRuntimeHolder(): object;
  isWorkletFunction(value: unknown): boolean;
  createSerializable<T>(value: T): unknown;
};

let workletsReady = false;

/** Loads `react-native-worklets` (optional) and gives Expo its UI runtime, once. */
function prepareWorklets(): Worklets {
  let worklets: Worklets;
  try {
    worklets = require('react-native-worklets');
  } catch {
    throw new Error(
      'Frame processors need react-native-worklets: run `npx expo install react-native-worklets` and rebuild the app.',
    );
  }
  if (!workletsReady) {
    installOnUIRuntime(worklets.getUIRuntimeHolder());
    workletsReady = true;
  }
  return worklets;
}

/**
 * Runs `processor` on the stream's frames until it's removed with
 * `stream.removeFrameProcessor()` or replaced. The processor must be a worklet: it runs on the
 * worklets UI runtime, synchronously on a background thread, and frames that arrive while it's
 * still busy are skipped. Send results back to React with `scheduleOnRN` from
 * `react-native-worklets`.
 *
 * Needs `react-native-worklets`.
 */
export function setFrameProcessor(
  stream: CameraStream,
  processor: FrameProcessor,
  options: FrameProcessorOptions = {},
): void {
  const worklets = prepareWorklets();
  if (!worklets.isWorkletFunction(processor)) {
    throw new Error("A frame processor must be a worklet: add the 'worklet' directive.");
  }
  // Native code receives worklets as serializables, which it can run on another runtime.
  stream.setFrameProcessor(worklets.createSerializable(processor), {
    fps: options.fps ?? 5,
    pixels: options.pixels ?? 'none',
    width: options.width ?? 160,
  });
}

/**
 * Runs a frame processor while `stream` exists. Like `useMemo`, the processor is recreated when
 * `deps` change.
 *
 * ```tsx
 * const [brightness, setBrightness] = useState(0);
 * useFrameProcessor(stream, (frame) => {
 *   'worklet';
 *   if (!frame.pixels) return;
 *   let sum = 0;
 *   for (let i = 0; i < frame.pixels.length; i++) sum += frame.pixels[i];
 *   scheduleOnRN(setBrightness, sum / frame.pixels.length / 255);
 * }, [], { pixels: 'gray', width: 64 });
 * ```
 */
export function useFrameProcessor(
  stream: CameraStream | null | undefined,
  processor: FrameProcessor,
  deps: DependencyList,
  options: FrameProcessorOptions = {},
): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `deps` decides, like useMemo
  const memoized = useMemo(() => processor, deps);
  const { fps, pixels, width } = options;
  useEffect(() => {
    if (!stream) return;
    setFrameProcessor(stream, memoized, { fps, pixels, width });
    return () => stream.removeFrameProcessor();
  }, [stream, memoized, fps, pixels, width]);
}
