import type {
  Device,
  DeviceSessionState,
  DeviceType,
  LinkState,
  PermissionStatus,
  RegistrationState,
  ThermalLevel,
} from '@nosebridge/core';

import type { Tone } from '@/ui';

/** Display names for the `Device.type` values. */
export function modelName(type: DeviceType): string {
  switch (type) {
    case 'rayBanMeta':
      return 'Ray-Ban Meta';
    case 'rayBanMetaOptics':
      return 'Ray-Ban Meta Optics';
    case 'oakleyMetaHSTN':
      return 'Oakley Meta HSTN';
    case 'oakleyMetaVanguard':
      return 'Oakley Meta Vanguard';
    case 'metaRayBanDisplay':
      return 'Meta Ray-Ban Display';
    case 'metaGlasses':
      return 'Meta glasses';
    default:
      return 'Glasses';
  }
}

export function linkStateBadge(state: LinkState): { label: string; tone: Tone } {
  switch (state) {
    case 'connected':
      return { label: 'Connected', tone: 'success' };
    case 'connecting':
      return { label: 'Connecting', tone: 'warning' };
    default:
      return { label: 'Not connected', tone: 'neutral' };
  }
}

export function registrationBadge(state: RegistrationState): { label: string; tone: Tone } {
  switch (state) {
    case 'registered':
      return { label: 'Connected', tone: 'success' };
    case 'registering':
      return { label: 'Connecting', tone: 'warning' };
    case 'unregistering':
      return { label: 'Disconnecting', tone: 'warning' };
    case 'available':
      return { label: 'Not connected', tone: 'neutral' };
    default:
      return { label: 'Unavailable', tone: 'danger' };
  }
}

export function sessionBadge(state: DeviceSessionState | null): { label: string; tone: Tone } {
  switch (state) {
    case 'started':
      return { label: 'Active', tone: 'success' };
    case 'starting':
      return { label: 'Starting', tone: 'warning' };
    case 'paused':
      return { label: 'Paused', tone: 'accent' };
    case 'stopping':
    case 'stopped':
      return { label: 'Stopped', tone: 'neutral' };
    case 'idle':
      return { label: 'Idle', tone: 'neutral' };
    default:
      return { label: 'No session', tone: 'neutral' };
  }
}

export function permissionBadge(status: PermissionStatus | null): { label: string; tone: Tone } {
  if (status === 'granted') return { label: 'Allowed', tone: 'success' };
  if (status === 'denied') return { label: 'Not allowed', tone: 'warning' };
  return { label: 'Unknown', tone: 'neutral' };
}

export function batteryText(device: Device): string {
  if (device.batteryLevel == null) return '—';
  return `${device.batteryLevel}%${device.chargingState === 'charging' ? ' · Charging' : ''}`;
}

export function wornText(device: Device): string {
  if (device.donState === 'donned') return 'Worn';
  if (device.donState === 'doffed') return 'Not worn';
  return '—';
}

export function hingesText(device: Device): string {
  if (device.hingeState === 'open') return 'Open';
  if (device.hingeState === 'closed') return 'Folded';
  return '—';
}

export function thermalText(level: ThermalLevel): string {
  switch (level) {
    case 'none':
    case 'light':
      return 'Normal';
    case 'moderate':
      return 'Warm';
    case 'severe':
      return 'Hot';
    case 'critical':
    case 'emergency':
    case 'shutdown':
      return 'Too hot';
    default:
      return '—';
  }
}
