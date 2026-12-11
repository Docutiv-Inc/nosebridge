import { isNosebridgeError, type NosebridgeErrorEvent, Wearables } from '@nosebridge/core';

import type { NoticeAction } from '@/ui';

/**
 * Nosebridge reports failures two ways, both with a `code` that's the same on iOS and Android:
 * - calls throw (or reject with) a `NosebridgeError`: check it with `isNosebridgeError()`;
 * - long-running things (sessions, streams, displays) deliver `{ code, message }` through `onError`
 *   or the `error` returned by the hooks.
 *
 * This turns either into one shape, then into text people can act on.
 */
export function toErrorEvent(error: unknown): NosebridgeErrorEvent {
  if (isNosebridgeError(error)) return { code: error.code, message: error.message };
  return { code: 'UNKNOWN', message: error instanceof Error ? error.message : String(error) };
}

export interface FriendlyError {
  title: string;
  message: string;
  action?: NoticeAction;
}

export function describeError(error: NosebridgeErrorEvent): FriendlyError {
  switch (error.code) {
    // Registration and Meta AI
    case 'META_AI_NOT_INSTALLED':
      return {
        title: 'Meta AI is not installed',
        message: 'Install the Meta AI app and pair your glasses there first.',
      };
    case 'NETWORK_UNAVAILABLE':
      return {
        title: 'No internet connection',
        message: 'Connecting to Meta AI needs the internet.',
      };
    case 'NOT_REGISTERED':
      return {
        title: 'Not connected to Meta AI',
        message: 'Connect your glasses on the Glasses tab.',
      };
    case 'BLUETOOTH_PERMISSION_DENIED':
      return {
        title: 'Bluetooth is off for this app',
        message: 'Allow Nearby devices in Android settings to talk to your glasses.',
      };

    // Devices and sessions
    case 'NO_DEVICE':
    case 'NO_DEVICE_WITH_CONNECTION':
    case 'NO_ELIGIBLE_DEVICE':
      return {
        title: 'No glasses nearby',
        message: 'Turn your glasses on, unfold them and keep them close to your phone.',
      };
    case 'DEVICE_DISCONNECTED':
      return {
        title: 'Glasses disconnected',
        message: 'They will reconnect when they are back in range.',
      };
    case 'DAT_APP_UPDATE_REQUIRED':
      return {
        title: 'Update needed on your glasses',
        message: 'Meta AI needs to update this app’s companion on your glasses.',
        action: { label: 'Update in Meta AI', onPress: () => Wearables.openDATGlassesAppUpdate() },
      };
    case 'INSUFFICIENT_SDK_VERSION':
      return {
        title: 'Update this app',
        message: 'Your glasses need a newer version of this app.',
      };
    case 'THERMAL_CRITICAL':
    case 'THERMAL_EMERGENCY':
    case 'THERMAL_HOT':
      return { title: 'Glasses are too warm', message: 'Let them cool down for a few minutes.' };
    case 'BATTERY_CRITICAL':
    case 'BATTERY_LOW':
    case 'PEAK_POWER_SHUTDOWN':
    case 'PEAK_POWER_LIMIT':
      return { title: 'Battery too low', message: 'Charge your glasses to keep using them.' };

    // Permissions
    case 'PERMISSION_DENIED':
    case 'CAPABILITY_DENIED':
      return {
        title: 'Camera access is off',
        message: 'Allow camera access for this app in Meta AI.',
        action: { label: 'Allow in Meta AI', onPress: () => Wearables.requestPermission('camera') },
      };
    case 'REQUEST_IN_PROGRESS':
      return { title: 'Already asking', message: 'Finish the request in Meta AI first.' };
    case 'REQUEST_TIMEOUT':
      return { title: 'Meta AI didn’t answer', message: 'Try again.' };

    // Camera
    case 'HINGES_CLOSED':
      return { title: 'Glasses are folded', message: 'Unfold your glasses to use the camera.' };
    case 'CAPTURE_IN_PROGRESS':
      return { title: 'Still taking the last photo', message: 'Try again in a moment.' };
    case 'NOT_STREAMING':
    case 'NO_FRAME':
      return { title: 'Camera isn’t streaming yet', message: 'Wait for the preview to appear.' };
    case 'PHOTO_CAPTURE_FAILED':
      return {
        title: 'The photo didn’t work',
        // The message carries the glasses' reason, when they give one.
        message: `The glasses couldn’t take it. Try again. (${error.message})`,
      };
    case 'NOT_READY':
      return { title: 'Camera isn’t ready yet', message: 'Try again in a moment.' };
    case 'RECORDING_FAILED':
      return { title: 'The recording couldn’t be saved', message: error.message };

    // Display
    case 'INVALID_CONTENT':
      return { title: 'The glasses can’t show this', message: error.message };
    case 'IMAGE_LOAD_FAILED':
      return { title: 'An image didn’t load', message: error.message };
    case 'INVALID_VIDEO_URL':
    case 'VIDEO_INVALID_DIMENSIONS':
    case 'VIDEO_PLAYBACK_FAILED':
    case 'VIDEO_STREAM_REJECTED':
      return { title: 'The video can’t play', message: error.message };

    default:
      return { title: 'Something went wrong', message: `${error.message} (${error.code})` };
  }
}
