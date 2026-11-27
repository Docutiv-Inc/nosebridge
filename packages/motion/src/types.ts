/** How many samples a second the glasses send. Lower rates save battery. */
export type MotionSamplingRate = 5 | 10 | 15 | 24 | 30 | 60;

export interface MotionConfiguration {
  /** Defaults to 10. 24 matches the camera's frame rate. */
  samplingRate?: MotionSamplingRate;
}

/** `paused` is Android only. */
export type MotionState = 'stopped' | 'starting' | 'started' | 'stopping' | 'paused';

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** One reading. Each sensor is `null` when the glasses didn't report it. */
export interface MotionSample {
  /** Sensor time in milliseconds, on the device's monotonic clock. */
  timestamp: number;
  /** Acceleration in m/s², gravity included. */
  accelerometer: Vector3 | null;
  /** Rotation speed in rad/s. */
  gyroscope: Vector3 | null;
  /** Magnetic field in µT. Not available on Ray-Ban Meta. */
  magnetometer: Vector3 | null;
  /** Orientation of the glasses. */
  orientation: Quaternion | null;
  source: 'glasses' | 'neuralBand' | 'unknown';
}

export type MotionErrorCode = 'SENSOR_UNAVAILABLE' | 'CAPABILITY_CLOSED' | 'DEVICE_DISCONNECTED';
