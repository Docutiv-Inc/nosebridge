import type { Quaternion } from './types';

/** Rotation in degrees around the vertical (`yaw`), side-to-side (`pitch`) and forward (`roll`) axes. */
export interface EulerAngles {
  yaw: number;
  pitch: number;
  roll: number;
}

const DEGREES = 180 / Math.PI;

/**
 * Converts an orientation to yaw, pitch and roll in degrees (Tait-Bryan angles, applied yaw, then
 * pitch, then roll, with z as the vertical axis). Pitch is limited to ±90°.
 */
export function toEulerAngles({ x, y, z, w }: Quaternion): EulerAngles {
  const sinPitch = Math.max(-1, Math.min(1, 2 * (w * x - y * z)));
  return {
    yaw: Math.atan2(2 * (w * z + x * y), 1 - 2 * (x * x + z * z)) * DEGREES,
    pitch: Math.asin(sinPitch) * DEGREES,
    roll: Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)) * DEGREES,
  };
}
