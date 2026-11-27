import { NativeModule, requireNativeModule, type SharedObject } from 'expo';

import type { NosebridgeErrorEvent } from './errors';
import type {
  Device,
  DeviceId,
  DeviceSelector,
  DeviceSessionState,
  InitializationResult,
  Permission,
  PermissionStatus,
  RegistrationRequest,
  RegistrationState,
} from './types';
import type { NativeVoiceInvocationsStream } from './voiceInvocations';

export type DeviceSessionEvents = {
  onStateChange(event: { state: DeviceSessionState }): void;
  onError(event: NosebridgeErrorEvent): void;
};

/**
 * A connection to one pair of glasses. Create it with {@link Wearables.createSession}, start it,
 * then attach capabilities (camera, display, ...) once its state is `started`.
 *
 * A session that reached `stopped` cannot be restarted; create a new one.
 */
export declare class DeviceSession extends SharedObject<DeviceSessionEvents> {
  /** The device this session is connected to, or `null` before one is selected. */
  readonly deviceId: DeviceId | null;
  readonly state: DeviceSessionState;
  /** Live snapshot of the session's device. */
  readonly device: Device | null;
  /**
   * Starts connecting. Returns immediately: observe `onStateChange` for `started` and `onError`
   * for failures.
   */
  start(): void;
  /** Pauses a `started` session. No-op in any other state. */
  pause(): void;
  /** Resumes a `paused` session. No-op in any other state. */
  resume(): void;
  /** Stops the session and every capability attached to it. */
  stop(): void;
}

export type CoreModuleEvents = {
  onRegistrationStateChange(event: { state: RegistrationState }): void;
  onRegistrationError(event: NosebridgeErrorEvent): void;
  onRegistrationRequest(event: RegistrationRequest): void;
  onDevicesChange(event: { devices: Device[] }): void;
};

declare class NosebridgeCoreNativeModule extends NativeModule<CoreModuleEvents> {
  DeviceSession: typeof DeviceSession;

  initialize(): Promise<InitializationResult>;
  isInitialized(): boolean;
  isDevMode(): boolean | null;
  reset(): void;

  getRegistrationState(): RegistrationState;
  startRegistration(): Promise<void>;
  startUnregistration(): Promise<void>;
  continueRegistrationRequest(flowId: string): Promise<void>;
  cancelRegistrationRequest(flowId: string, returnToMetaAI: boolean): Promise<void>;
  handleUrl(url: string): Promise<boolean>;

  checkPermissionStatus(permission: Permission): Promise<PermissionStatus>;
  requestPermission(permission: Permission): Promise<PermissionStatus>;

  getDevices(): Device[];
  getDevice(deviceId: DeviceId): Device | null;
  getActiveDeviceId(selector: DeviceSelector): DeviceId | null;

  createSession(selector: DeviceSelector): DeviceSession;

  openFirmwareUpdate(): Promise<void>;
  openDATGlassesAppUpdate(): Promise<void>;

  VoiceInvocationsStream: typeof NativeVoiceInvocationsStream;
  startVoiceInvocations(selector: DeviceSelector): NativeVoiceInvocationsStream;
  isVoiceInvocationLaunch(): boolean | null;
}

export default requireNativeModule<NosebridgeCoreNativeModule>('NosebridgeCore');
