/** Identifier of a pair of glasses, stable for as long as the device stays linked to Meta AI. */
export type DeviceId = string;

/**
 * Registration of this app with the Meta AI companion app.
 *
 * `unregistering` is only reported on Android.
 */
export type RegistrationState =
  | 'unavailable'
  | 'available'
  | 'registering'
  | 'registered'
  | 'unregistering';

/** Device permissions granted through the Meta AI app. */
export type Permission = 'camera' | 'microphone';

export type PermissionStatus = 'granted' | 'denied';

export type DeviceType =
  | 'unknown'
  | 'rayBanMeta'
  | 'oakleyMetaHSTN'
  | 'oakleyMetaVanguard'
  | 'metaRayBanDisplay'
  | 'rayBanMetaOptics'
  | 'metaGlasses';

export type LinkState = 'disconnected' | 'connecting' | 'connected';

/** Whether the glasses firmware, the SDK and this app can work together. */
export type Compatibility =
  | 'undefined'
  | 'compatible'
  | 'deviceUpdateRequired'
  | 'sdkUpdateRequired';

export type ChargingState = 'unknown' | 'charging' | 'notCharging';

/** Whether the glasses are being worn. */
export type DonState = 'unknown' | 'doffed' | 'donned';

/** Whether the glasses arms are open or folded. */
export type HingeState = 'unknown' | 'closed' | 'open';

export type ThermalLevel =
  | 'unknown'
  | 'none'
  | 'light'
  | 'moderate'
  | 'severe'
  | 'critical'
  | 'emergency'
  | 'shutdown';

/** A snapshot of a linked pair of glasses. */
export interface Device {
  id: DeviceId;
  /** Display name, or the identifier when the device has no name yet. */
  name: string;
  type: DeviceType;
  linkState: LinkState;
  compatibility: Compatibility;
  /** `true` for glasses with a display (Meta Ray-Ban Display). */
  supportsDisplay: boolean;
  /** Battery percentage (0-100), or `null` while unknown. */
  batteryLevel: number | null;
  chargingState: ChargingState;
  donState: DonState;
  hingeState: HingeState;
  thermalLevel: ThermalLevel;
  /** Firmware version string. Android only; `null` on iOS. */
  firmwareVersion: string | null;
}

/**
 * Chooses which glasses a session connects to.
 *
 * - `auto` picks the best available device and follows connectivity changes.
 * - `specific` always targets one device.
 */
export type DeviceSelector =
  | {
      type: 'auto';
      /** Only consider glasses with a display. */
      requireDisplay?: boolean;
    }
  | {
      type: 'specific';
      deviceId: DeviceId;
    };

/** Lifecycle of a {@link DeviceSession}. `stopped` is terminal. */
export type DeviceSessionState =
  | 'idle'
  | 'starting'
  | 'started'
  | 'paused'
  | 'stopping'
  | 'stopped';

/** A registration flow that the Meta AI app started and handed to this app. */
export interface RegistrationRequest {
  flowId: string;
  protocolVersion: number;
}

/** Result of {@link Wearables.initialize}. */
export interface InitializationResult {
  initialized: boolean;
  /** Error code when initialization failed, for example a missing Info.plist entry. */
  errorCode: string | null;
  errorMessage: string | null;
}
