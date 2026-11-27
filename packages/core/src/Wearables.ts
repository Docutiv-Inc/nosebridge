import type { EventSubscription } from 'expo';

import type { NosebridgeErrorEvent } from './errors';
import NativeModule, { type DeviceSession } from './NosebridgeCoreModule';
import type {
  Device,
  DeviceId,
  DeviceSelector,
  InitializationResult,
  Permission,
  PermissionStatus,
  RegistrationState,
} from './types';

/** A registration flow started from the Meta AI app, delivered to this app to confirm or decline. */
export interface RegistrationRequestHandle {
  readonly flowId: string;
  readonly protocolVersion: number;
  /** Completes the registration. */
  continue(): Promise<void>;
  /**
   * Declines the registration. By default the user is sent back to Meta AI; pass
   * `returnToMetaAI: false` to stay in your app (iOS only; Android always stays).
   */
  cancel(options?: { returnToMetaAI?: boolean }): Promise<void>;
}

const AUTO: DeviceSelector = { type: 'auto' };

/**
 * Entry point to the Meta Wearables Device Access Toolkit.
 *
 * Call {@link Wearables.initialize} once early in your app, then register with Meta AI,
 * request permissions, and create device sessions.
 */
export const Wearables = {
  /**
   * Initializes the native SDK. Safe to call more than once.
   *
   * On iOS the SDK is configured at app launch, so this only reports the result. On Android it
   * asks for the Bluetooth runtime permission if needed and then initializes the SDK.
   */
  initialize(): Promise<InitializationResult> {
    return NativeModule.initialize();
  },

  isInitialized(): boolean {
    return NativeModule.isInitialized();
  },

  /**
   * Whether Meta AI registered this app in developer mode, or `null` where the SDK doesn't say
   * (iOS). Android only.
   */
  isDevMode(): boolean | null {
    return NativeModule.isDevMode();
  },

  /**
   * Tears the SDK down: every session stops and its capabilities are released. Call
   * {@link Wearables.initialize} again before using it. Mostly useful between tests; simulated
   * glasses from `@nosebridge/mock-device` are gone too, so enable and pair them again.
   */
  reset(): void {
    NativeModule.reset();
  },

  getRegistrationState(): RegistrationState {
    return NativeModule.getRegistrationState();
  },

  /** Opens the Meta AI app so the user can connect this app to their glasses. */
  startRegistration(): Promise<void> {
    return NativeModule.startRegistration();
  },

  /** Opens the Meta AI app to disconnect this app. Stops every active session. */
  startUnregistration(): Promise<void> {
    return NativeModule.startUnregistration();
  },

  /**
   * Forwards a URL that opened the app to the SDK. Nosebridge already does this for URLs that
   * carry `metaWearablesAction`; call it only if your app intercepts those URLs itself.
   * Resolves `true` when the SDK handled the URL.
   */
  handleUrl(url: string): Promise<boolean> {
    return NativeModule.handleUrl(url);
  },

  /** Silently checks whether a permission is granted on any linked device. */
  checkPermissionStatus(permission: Permission): Promise<PermissionStatus> {
    return NativeModule.checkPermissionStatus(permission);
  },

  /** Opens the Meta AI app to ask the user for a permission. */
  requestPermission(permission: Permission): Promise<PermissionStatus> {
    return NativeModule.requestPermission(permission);
  },

  /** Snapshots of every device linked to Meta AI. */
  getDevices(): Device[] {
    return NativeModule.getDevices();
  },

  getDevice(deviceId: DeviceId): Device | null {
    return NativeModule.getDevice(deviceId);
  },

  /** The device a selector would pick right now, or `null` when none is eligible. */
  getActiveDeviceId(selector: DeviceSelector = AUTO): DeviceId | null {
    return NativeModule.getActiveDeviceId(selector);
  },

  /**
   * Creates a session for the device picked by `selector`. Throws `NOT_REGISTERED` if the app is
   * not registered yet. Call `start()` on the result, after adding your listeners.
   */
  createSession(selector: DeviceSelector = AUTO): DeviceSession {
    return NativeModule.createSession(selector);
  },

  /** Opens Meta AI on the firmware update screen (for `compatibility: 'deviceUpdateRequired'`). */
  openFirmwareUpdate(): Promise<void> {
    return NativeModule.openFirmwareUpdate();
  },

  /** Opens Meta AI to update this app's companion on the glasses (`DAT_APP_UPDATE_REQUIRED`). */
  openDATGlassesAppUpdate(): Promise<void> {
    return NativeModule.openDATGlassesAppUpdate();
  },

  addRegistrationStateListener(listener: (state: RegistrationState) => void): EventSubscription {
    return NativeModule.addListener('onRegistrationStateChange', ({ state }) => listener(state));
  },

  /** Registration failures reported after the Meta AI round trip (Android only). */
  addRegistrationErrorListener(listener: (error: NosebridgeErrorEvent) => void): EventSubscription {
    return NativeModule.addListener('onRegistrationError', listener);
  },

  addDevicesListener(listener: (devices: Device[]) => void): EventSubscription {
    return NativeModule.addListener('onDevicesChange', ({ devices }) => listener(devices));
  },

  /**
   * Called when the user starts registration from the Meta AI app. Show your own confirmation,
   * then call `continue()` or `cancel()` exactly once.
   */
  addRegistrationRequestListener(
    listener: (request: RegistrationRequestHandle) => void,
  ): EventSubscription {
    return NativeModule.addListener('onRegistrationRequest', ({ flowId, protocolVersion }) => {
      listener({
        flowId,
        protocolVersion,
        continue: () => NativeModule.continueRegistrationRequest(flowId),
        cancel: (options) =>
          NativeModule.cancelRegistrationRequest(flowId, options?.returnToMetaAI ?? true),
      });
    });
  },
};
