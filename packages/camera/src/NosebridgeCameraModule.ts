import type { DeviceSession, NosebridgeErrorEvent } from '@nosebridge/core';
import { NativeModule, requireNativeModule, SharedObject } from 'expo';
import type { FrameProcessorOptions } from './frameProcessor';
import type {
  CameraPhotoCaptureOptions,
  CameraState,
  CapturedPhoto,
  CapturePhotoOptions,
  Photo,
  PhotoState,
  PhotoTransferProgress,
  Recording,
  RecordingOptions,
  Snapshot,
  StreamConfiguration,
  StreamState,
} from './types';

/** The native shape of {@link StreamConfiguration}: `audio: true` is expanded in JS. */
export type NativeStreamConfiguration = Omit<StreamConfiguration, 'audio'> & {
  audio?: { sampleRate?: number; channels?: number };
};

export type CameraStreamEvents = {
  onStateChange(event: { state: StreamState }): void;
  onError(event: NosebridgeErrorEvent): void;
};

/** The video stream of a {@link Camera}. Render it with `WearablesCameraView`. */
export declare class CameraStream extends SharedObject<CameraStreamEvents> {
  readonly state: StreamState;
  readonly configuration: Required<StreamConfiguration>;
  /** Starts streaming. Failures arrive through `onError`. */
  start(): void;
  /** Stops streaming. The stream cannot be restarted afterwards; add a new camera. */
  stop(): void;
  /** Captures a photo while streaming. */
  capturePhoto(options?: CapturePhotoOptions): Promise<Photo>;
  /** Saves the latest raw frame as a JPEG. Rejects with `NO_FRAME` before the first frame. */
  takeSnapshot(): Promise<Snapshot>;
  /** Whether {@link startRecording} is writing a file. */
  readonly isRecording: boolean;
  /**
   * Starts writing the stream to an MP4 file, from the next key frame. Throws `NOT_STREAMING`
   * unless the state is `streaming`, and `RECORDING_IN_PROGRESS` when it's already recording.
   * Pauses leave a gap; the recording continues when the stream resumes.
   */
  startRecording(options?: RecordingOptions): void;
  /**
   * Finishes the file and resolves with it. Rejects with `NOT_RECORDING`, or with `NO_FRAME` when
   * no key frame arrived. Releasing the stream discards an unfinished recording.
   */
  stopRecording(): Promise<Recording>;
  /**
   * Native side of {@link setFrameProcessor}: use that (or `useFrameProcessor`), which checks the
   * worklet and installs the worklets runtime first.
   */
  setFrameProcessor(
    /** The worklet, made serializable with `createSerializable` from react-native-worklets. */
    worklet: unknown,
    options: Required<FrameProcessorOptions>,
  ): void;
  removeFrameProcessor(): void;
}

export type CameraPhotoEvents = {
  onStateChange(event: { state: PhotoState }): void;
  onTransferProgress(event: PhotoTransferProgress): void;
  onError(event: NosebridgeErrorEvent): void;
};

/**
 * High-quality stills taken by the glasses and sent over as files, up to the sensor's full
 * 4032×3024, without streaming video. `start()` it, wait for `started`, then `capture()`.
 *
 * The glasses can't take a photo while they stream video: keep the stream stopped
 * (`useCamera(session, { autoStart: false })`). On iOS, `start()` runs the stream briefly when
 * the camera is off, because only the stream powers the sensor up, and stops it again once the
 * state is `started`.
 *
 * @experimental Meta marks it "dev and beta only": it works in development and beta builds but
 * not in apps released to the public.
 */
export declare class CameraPhoto extends SharedObject<CameraPhotoEvents> {
  readonly state: PhotoState;
  /**
   * Gets the glasses ready to take photos. Watch `onStateChange` for `started`. On iOS this
   * briefly runs the video stream if the camera is off, to power up the sensor.
   */
  start(): void;
  stop(): void;
  /**
   * Takes a photo and resolves once its file has arrived. Rejects with `NOT_READY` unless the
   * state is `started`, and with `CAPTURE_IN_PROGRESS` while another capture is running.
   */
  capture(options?: CameraPhotoCaptureOptions): Promise<CapturedPhoto>;
}

export type CameraEvents = {
  onStateChange(event: { state: CameraState }): void;
};

/** The camera capability attached to a started {@link DeviceSession}. */
export declare class Camera extends SharedObject<CameraEvents> {
  readonly state: CameraState;
  readonly stream: CameraStream;
  /** High-quality photos, without streaming. @experimental See {@link CameraPhoto}. */
  readonly photo: CameraPhoto;
  /**
   * Stops the camera and its stream and detaches it from the session, so `addCamera` can be called
   * again on the same session.
   */
  stop(): void;
}

declare class NosebridgeCameraNativeModule extends NativeModule {
  Camera: typeof Camera;
  CameraStream: typeof CameraStream;
  CameraPhoto: typeof CameraPhoto;
  addCamera(session: DeviceSession, configuration: NativeStreamConfiguration): Camera;
}

export default requireNativeModule<NosebridgeCameraNativeModule>('NosebridgeCamera');
