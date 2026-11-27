import { toEulerAngles } from '../orientation';

/** A rotation of `degrees` around one axis. */
function around(axis: 'x' | 'y' | 'z', degrees: number) {
  const half = (degrees * Math.PI) / 360;
  return {
    x: axis === 'x' ? Math.sin(half) : 0,
    y: axis === 'y' ? Math.sin(half) : 0,
    z: axis === 'z' ? Math.sin(half) : 0,
    w: Math.cos(half),
  };
}

describe('toEulerAngles', () => {
  it('reads level glasses as zero', () => {
    expect(toEulerAngles({ x: 0, y: 0, z: 0, w: 1 })).toEqual({ yaw: 0, pitch: 0, roll: 0 });
  });

  it.each([
    ['z', 'yaw', 45],
    ['x', 'pitch', -20],
    ['y', 'roll', 30],
  ] as const)('maps a turn around %s to %s', (axis, angle, degrees) => {
    const angles = toEulerAngles(around(axis, degrees));
    expect(angles[angle]).toBeCloseTo(degrees);
    for (const other of ['yaw', 'pitch', 'roll'] as const) {
      if (other !== angle) expect(angles[other]).toBeCloseTo(0);
    }
  });

  it('limits pitch to ±90°', () => {
    expect(toEulerAngles(around('x', 90)).pitch).toBeCloseTo(90);
  });
});
