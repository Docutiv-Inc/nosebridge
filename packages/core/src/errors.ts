/**
 * Error codes reported by Nosebridge, shared by iOS and Android.
 *
 * Native SDK errors are normalized to these codes. Codes marked with a platform only
 * occur on that platform.
 */
export type NosebridgeErrorCode =
  // SDK setup
  | 'NOT_INITIALIZED'
  | 'ALREADY_INITIALIZED'
  | 'CONFIGURATION_ERROR'
  | 'BLUETOOTH_PERMISSION_DENIED' // Android
  // Registration
  | 'ALREADY_REGISTERED'
  | 'ALREADY_UNREGISTERED'
  | 'CONFIGURATION_INVALID'
  | 'META_AI_NOT_INSTALLED'
  | 'NETWORK_UNAVAILABLE'
  | 'UNAUTHORIZED'
  | 'REGISTRATION_FAILED'
  | 'UNREGISTRATION_FAILED'
  | 'INVALID_REQUEST'
  | 'ALREADY_HANDLED'
  | 'CANCELLATION_FAILED'
  | 'HANDLE_URL_FAILED' // iOS
  // Permissions
  | 'NO_DEVICE'
  | 'NO_DEVICE_WITH_CONNECTION'
  | 'CONNECTION_ERROR'
  | 'REQUEST_IN_PROGRESS'
  | 'REQUEST_TIMEOUT'
  // Navigation to Meta AI
  | 'NOT_REGISTERED'
  // Device sessions
  | 'NO_ELIGIBLE_DEVICE'
  | 'SESSION_ALREADY_STOPPED'
  | 'SESSION_ALREADY_EXISTS'
  | 'SESSION_IDLE'
  | 'CAPABILITY_ALREADY_ACTIVE'
  | 'CAPABILITY_NOT_FOUND'
  | 'CAPABILITY_DENIED' // Android
  | 'DEVICE_DISCONNECTED'
  | 'SESSION_ENDED_BY_DEVICE' // Android
  | 'THERMAL_CRITICAL'
  | 'THERMAL_EMERGENCY'
  | 'PEAK_POWER_SHUTDOWN'
  | 'BATTERY_CRITICAL'
  | 'DAT_APP_UPDATE_REQUIRED'
  | 'DWA_UNAVAILABLE'
  | 'DWA_OUT_OF_STU_RANGE'
  | 'INSUFFICIENT_SDK_VERSION'
  | 'NO_ACTIVITY' // Android: the call needs a foreground Activity
  | 'INTERNAL_ERROR'
  | 'UNKNOWN';

/** Shape of errors thrown by Nosebridge native calls. */
export interface NosebridgeError extends Error {
  code: NosebridgeErrorCode | (string & {});
}

/** An error delivered through an `onError` event rather than thrown. */
export interface NosebridgeErrorEvent {
  code: NosebridgeErrorCode | (string & {});
  message: string;
}

/** Narrows an unknown thrown value to a Nosebridge error, optionally with a given code. */
export function isNosebridgeError(
  error: unknown,
  code?: NosebridgeErrorCode | (string & {}),
): error is NosebridgeError {
  if (!(error instanceof Error) || typeof (error as { code?: unknown }).code !== 'string') {
    return false;
  }
  return code === undefined || (error as NosebridgeError).code === code;
}
