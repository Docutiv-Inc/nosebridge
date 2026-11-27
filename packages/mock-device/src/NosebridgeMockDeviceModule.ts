import type { ChargingState, Permission, PermissionStatus, ThermalLevel } from '@nosebridge/core';
import { NativeModule, requireNativeModule, SharedObject } from 'expo';

export type GlassesModel =
  | 'rayBanMeta'
  | 'oakleyMetaHSTN'
  | 'oakleyMetaVanguard'
  | 'rayBanMetaOptics'
  | 'metaGlasses'
  | 'metaRayBanDisplay';

/** Where a simulated input comes from. Matches `InputSource` in @nosebridge/inputs. */
export type MockInputSource =
  | 'captouch'
  | 'neuralBand'
  | 'captureButton'
  | 'actionButton'
  | 'neuralBandDrag'
  | 'unknown';

/** A simulated motion reading. Matches `MotionSample` in @nosebridge/motion. */
export interface MockMotionSample {
  /** Milliseconds on the device's clock. */
  timestamp: number;
  /** m/s². */
  accelerometer?: { x: number; y: number; z: number };
  /** rad/s. */
  gyroscope?: { x: number; y: number; z: number };
  /** µT. */
  magnetometer?: { x: number; y: number; z: number };
  orientation?: { x: number; y: number; z: number; w: number };
  source?: 'glasses' | 'neuralBand' | 'unknown';
}

export declare class NativeMockGlasses extends SharedObject {
  readonly deviceId: string;
  powerOn(): void;
  powerOff(): void;
  don(): void;
  doff(): void;
  fold(): void;
  unfold(): void;
  setBatteryLevel(level: number | null): void;
  setChargingState(state: ChargingState): void;
  setThermalLevel(level: ThermalLevel): void;
  tap(): void;
  tapAndHold(): void;
  setCameraFeedFile(uri: string): void;
  setCameraFeedPhoneCamera(facing: 'front' | 'back'): void;
  setCapturedImage(uri: string): void;
  /**
   * The image file (`file://`) that `camera.photo.capture()` returns. Without one, captures fail.
   * @experimental `camera.photo` is "dev and beta only".
   */
  setCapturedPhoto(uri: string): void;
  /**
   * Makes the next `camera.photo.capture()` fail with `PHOTO_CAPTURE_FAILED`.
   * @experimental `camera.photo` is "dev and beta only".
   */
  simulatePhotoCaptureFailure(): void;
  setDATAppUpdateRequired(required: boolean): void;
  setFirmwareUpdateRequired(required: boolean): void;
  /**
   * Delivers a tap on the display element with this SDK identifier, as if the wearer selected it.
   * Returns `false` when nothing on the display has that identifier.
   */
  sendDisplayClick(identifier: string): boolean;

  // Inputs (experimental), received by `Inputs` from @nosebridge/inputs.
  /** A swipe or Neural Band nav gesture. `source` defaults to `captouch`. */
  simulateNav(direction: 'up' | 'down' | 'left' | 'right', source?: MockInputSource): void;
  simulateSelect(source?: MockInputSource): void;
  simulateBack(source?: MockInputSource): void;
  /** A capture button press (the source is always the capture button). */
  simulateCapture(pressType: 'shortPress' | 'hold' | 'doublePress'): void;
  /** An action button press. */
  simulateButton(): void;
  /** One sample of a Neural Band pinch-and-drag: `down`, any number of `move`s, then `up`. */
  simulateDrag(action: 'down' | 'move' | 'up', x: number, y: number, dx: number, dy: number): void;

  // Motion (experimental), received by `Motion` from @nosebridge/motion once it's started.
  /**
   * Replays a CSV recording (`file://`) with the columns `timestampNs, accelX, accelY, accelZ,
   * gyroX, gyroY, gyroZ, magX, magY, magZ, orientationW, orientationX, orientationY, orientationZ`.
   */
  setMotionFeedFile(uri: string): void;
  /**
   * Replays these samples, from the next time the app starts motion (a feed set while it's
   * streaming waits). iOS plays them once and keeps the last one; `loop` repeats them on Android.
   */
  setMotionFeed(samples: MockMotionSample[], loop: boolean): void;
  /** Whether a started `Motion` is receiving the feed. */
  readonly isMotionStreaming: boolean;

  // Speech (experimental), received by `Speech` from @nosebridge/speech.
  /**
   * `injected` (default) delivers only `simulateTranscription()` calls; `liveDeviceAsr` transcribes
   * the phone's microphone. Applies to the next `speech.start()`.
   */
  setSpeechSource(source: 'injected' | 'liveDeviceAsr'): void;
  /** Delivers a transcription to a started `Speech`. `confidence` is 0–1. */
  simulateTranscription(text: string, isFinal: boolean, confidence: number): void;
  /** Ends recognition with an error. `errorCode` is an Android `SpeechRecognizer` error code. */
  simulateSpeechError(errorCode: number, message: string): void;
  /** Ends recognition normally. */
  simulateSpeechCompletion(): void;
  /** The locale the next recognition reports, such as `en_US` (the default). */
  setSpeechLocale(locale: string): void;
  /** Whether a `Speech` is listening. */
  readonly isSpeechListening: boolean;

  // Voice invocations (experimental), received by `useVoiceInvocations` from @nosebridge/core.
  /**
   * Says "Hey Meta, open <app>". Returns the request id, or `null` when no app is listening
   * (start a voice invocations stream first).
   */
  simulateLaunchAppAction(): string | null;
  /** Sends an invocation the app can't act on. Returns the request id, or `null`. */
  simulateIncompleteAction(): string | null;
  /** Whether an app is listening for voice invocations. */
  readonly hasVoiceInvocationApps: boolean;
}

declare class NosebridgeMockDeviceNativeModule extends NativeModule {
  MockGlasses: typeof NativeMockGlasses;
  isEnabled(): boolean;
  enable(
    initiallyRegistered: boolean,
    initialPermissionsGranted: boolean,
    isDevMode: boolean | null,
  ): void;
  disable(): Promise<void>;
  pairGlasses(model: GlassesModel): NativeMockGlasses;
  unpair(glasses: NativeMockGlasses): Promise<void>;
  getPairedDeviceIds(): string[];
  setPermissionStatus(permission: Permission, status: PermissionStatus): void;
  setPermissionRequestResult(permission: Permission, status: PermissionStatus): void;
  startTestServer(port: number, portFilePath: string | null): Promise<number>;
  stopTestServer(): Promise<void>;
}

export default requireNativeModule<NosebridgeMockDeviceNativeModule>('NosebridgeMockDevice');
