import type { Permission, PermissionStatus } from '@nosebridge/core';

import NativeModule, {
  type GlassesModel,
  type NativeMockGlasses,
} from './NosebridgeMockDeviceModule';

export type { MockCameraFeedOption, MockDevicePanelProps } from './MockDevicePanel';
export { MockDevicePanel } from './MockDevicePanel';
export type { MockDisplayPreviewProps } from './MockDisplayPreview';
export { MockDisplayPreview } from './MockDisplayPreview';
export { mockMotion } from './motionFeeds';
export type {
  GlassesModel,
  MockInputSource,
  MockMotionSample,
} from './NosebridgeMockDeviceModule';

/** A simulated pair of glasses. It shows up in `Wearables.getDevices()` once powered on and unfolded. */
export type MockGlasses = NativeMockGlasses;

/** Where the simulated camera gets its video. */
export type MockCameraFeed =
  /** A local HEVC (H.265) video file, as a `file://` URI. */
  | { uri: string }
  /** The phone's own camera. Needs the phone camera permission. */
  | { phoneCamera: 'front' | 'back' };

export interface MockDeviceKitConfig {
  /** Start already registered with Meta AI. Defaults to `true`. */
  initiallyRegistered?: boolean;
  /** Start with every DAT permission granted. Defaults to `true`. */
  initialPermissionsGranted?: boolean;
  /**
   * Whether the simulated registration is a developer-mode app (`Wearables.isDevMode()`). Leave
   * unset to keep the current value. Android only.
   */
  isDevMode?: boolean;
}

export interface MockTestServerOptions {
  /** Port to listen on. Defaults to `0`, any free port. */
  port?: number;
  /** A file the server writes its port to, for a test runner in another process. iOS only. */
  portFilePath?: string;
}

/**
 * Simulated glasses for development and tests, so you can build without hardware or the Meta AI
 * app. While enabled, `Wearables` talks to the simulated devices instead of real ones.
 *
 * Keep this out of production builds.
 */
export const MockDeviceKit = {
  get isEnabled(): boolean {
    return NativeModule.isEnabled();
  },

  /** Replaces real devices with simulated ones. Further calls are ignored until `disable()`. */
  enable(config: MockDeviceKitConfig = {}): void {
    NativeModule.enable(
      config.initiallyRegistered ?? true,
      config.initialPermissionsGranted ?? true,
      config.isDevMode ?? null,
    );
  },

  /** Removes every simulated device and returns to real hardware. */
  disable(): Promise<void> {
    return NativeModule.disable();
  },

  /** Pairs a simulated device. Call `powerOn()` and `unfold()` to make it available. */
  pairGlasses(model: GlassesModel = 'rayBanMeta'): MockGlasses {
    return NativeModule.pairGlasses(model);
  },

  unpair(glasses: MockGlasses): Promise<void> {
    return NativeModule.unpair(glasses);
  },

  getPairedDeviceIds(): string[] {
    return NativeModule.getPairedDeviceIds();
  },

  permissions: {
    /** What `Wearables.checkPermissionStatus` returns. */
    setStatus(permission: Permission, status: PermissionStatus): void {
      NativeModule.setPermissionStatus(permission, status);
    },
    /** What `Wearables.requestPermission` returns, as if the user answered. */
    setRequestResult(permission: Permission, status: PermissionStatus): void {
      NativeModule.setPermissionRequestResult(permission, status);
    },
  },

  /**
   * Starts the HTTP server UI tests use to drive the simulated devices from another process.
   * Resolves with the port. Pass a number as a shorthand for `{ port }`.
   */
  startTestServer(options: MockTestServerOptions | number = {}): Promise<number> {
    const { port = 0, portFilePath } = typeof options === 'number' ? { port: options } : options;
    return NativeModule.startTestServer(port, portFilePath ?? null);
  },

  stopTestServer(): Promise<void> {
    return NativeModule.stopTestServer();
  },
};

/** Sets what the simulated camera streams. */
export function setMockCameraFeed(glasses: MockGlasses, feed: MockCameraFeed): void {
  if ('uri' in feed) {
    glasses.setCameraFeedFile(feed.uri);
  } else {
    glasses.setCameraFeedPhoneCamera(feed.phoneCamera);
  }
}
