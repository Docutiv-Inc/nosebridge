import type { MockMotionSample } from './NosebridgeMockDeviceModule';

/** Standard gravity, in m/s². */
const G = 9.80665;

type Axis = 'x' | 'y' | 'z';

/**
 * Samples of the head rotating back and forth around one axis: `amplitude` degrees each way,
 * once every `period` seconds. Axes: z points up, x to the wearer's right and y forward, so `x` is
 * a nod and `z` a look left and right.
 */
function oscillate(
  axis: Axis,
  amplitude: number,
  period: number,
  seconds: number,
  rate: number,
): MockMotionSample[] {
  const samples: MockMotionSample[] = [];
  const count = Math.max(1, Math.round(seconds * rate));
  const peak = (amplitude * Math.PI) / 180;
  const omega = (2 * Math.PI) / period;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const angle = peak * Math.sin(omega * t);
    const speed = peak * omega * Math.cos(omega * t);
    const half = angle / 2;
    samples.push({
      timestamp: t * 1000,
      orientation: {
        x: axis === 'x' ? Math.sin(half) : 0,
        y: axis === 'y' ? Math.sin(half) : 0,
        z: axis === 'z' ? Math.sin(half) : 0,
        w: Math.cos(half),
      },
      gyroscope: {
        x: axis === 'x' ? speed : 0,
        y: axis === 'y' ? speed : 0,
        z: axis === 'z' ? speed : 0,
      },
      // Gravity seen from the tilted glasses (turning around `z` doesn't change it).
      accelerometer: {
        x: axis === 'y' ? -G * Math.sin(angle) : 0,
        y: axis === 'x' ? G * Math.sin(angle) : 0,
        z: axis === 'z' ? G : G * Math.cos(angle),
      },
      source: 'glasses',
    });
  }
  return samples;
}

/**
 * Ready-made feeds for `glasses.setMotionFeed()`. Each returns `seconds` of samples at `rate`
 * samples a second. The axes are illustrative (z up, y forward), not the glasses' real frame.
 *
 * iOS plays a feed once, so ask for as many seconds as the test needs.
 *
 * ```ts
 * glasses.setMotionFeed(mockMotion.nod(), true);
 * ```
 */
export const mockMotion = {
  /** Glasses held level and still. */
  still(seconds = 2, rate = 10): MockMotionSample[] {
    return oscillate('x', 0, 1, seconds, rate);
  },
  /** Nodding: tilting 20° down and up once a second. */
  nod(seconds = 4, rate = 10): MockMotionSample[] {
    return oscillate('x', 20, 1, seconds, rate);
  },
  /** Looking 45° left and right, every 4 seconds. */
  lookAround(seconds = 8, rate = 10): MockMotionSample[] {
    return oscillate('z', 45, 4, seconds, rate);
  },
};
