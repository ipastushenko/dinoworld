import { describe, expect, it } from 'vitest';

import { dist, pushOutOfCircle, pushOutOfRect } from '@/game/world3d/geometry';

describe('geometry', () => {
  it('pushes a circle out of another circle', () => {
    const p = pushOutOfCircle({ x: 1, z: 0 }, 0.5, { x: 0, z: 0, r: 1 });
    expect(dist(p, { x: 0, z: 0 })).toBeCloseTo(1.5);
  });

  it('pushes a circle out of a rectangle, also from inside', () => {
    const rect = { minX: 0, maxX: 4, minZ: 0, maxZ: 1 };
    expect(pushOutOfRect({ x: 2, z: 1.2 }, 0.5, rect).z).toBeCloseTo(1.5);
    expect(pushOutOfRect({ x: 2, z: 0.9 }, 0.5, rect).z).toBeCloseTo(1.5);
    expect(pushOutOfRect({ x: 2, z: 3 }, 0.5, rect)).toEqual({ x: 2, z: 3 });
  });
});
