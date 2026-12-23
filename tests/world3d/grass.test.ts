import { describe, expect, it } from 'vitest';

import {
  forEachTuft,
  ringCapacity,
  ringRows,
  ringWeight,
  type GrassRing,
  type Tuft,
} from '@/components/three/grassCells';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7);
const near: GrassRing = { cell: 0.7, fadeIn: [0, 0], fadeOut: [18, 26], scale: 1, step: 6 };
const far: GrassRing = { cell: 1.6, fadeIn: [18, 26], fadeOut: [50, 70], scale: 1.8, step: 15 };

function tufts(ring: GrassRing, center: { x: number; z: number }) {
  const out: Tuft[] = [];
  forEachTuft(world, ring, center, [], -ringRows(ring), ringRows(ring), (t) => out.push(t));
  return out;
}

const key = (t: Tuft) => `${t.x.toFixed(3)},${t.z.toFixed(3)}`;

describe('grass rings', () => {
  const road = world.landmarks.roads[0] ?? [];
  const spot = road[Math.floor(road.length / 2)] ?? { x: 0, z: 0 };

  it('the two rings hand over smoothly: together they are always full', () => {
    for (let d = 0; d <= 50; d += 0.5) {
      const sum = ringWeight(near, d) + ringWeight(far, d);
      expect(sum).toBeCloseTo(1, 5);
    }
    expect(ringWeight(near, 26)).toBe(0);
    expect(ringWeight(far, 18)).toBe(0);
    expect(ringWeight(far, 70)).toBe(0);
  });

  it('a world cell always gets the same tuft, wherever the hero stands', () => {
    const a = new Map(tufts(near, spot).map((t) => [key(t), t]));
    const b = tufts(near, { x: spot.x + 6, z: spot.z });
    let shared = 0;
    for (const t of b) {
      const same = a.get(key(t));
      if (!same) continue;
      shared++;
      expect(same).toEqual(t);
    }
    expect(shared).toBeGreaterThan(100);
  });

  it('no grass on roads or in water, and the far ring reaches far', () => {
    for (const t of [...tufts(near, spot), ...tufts(far, spot)]) {
      expect(world.roadDistance(t)).toBeGreaterThanOrEqual(2.3);
      expect(t.y).toBeGreaterThanOrEqual(WATER_LEVEL + 0.9);
      expect(world.buildingAt(t)).toBeFalsy();
    }
    const farthest = Math.max(
      ...tufts(far, spot).map((t) => Math.hypot(t.x - spot.x, t.z - spot.z)),
    );
    expect(farthest).toBeGreaterThan(55);
  });

  it('the buffers are big enough and the far ring is cheap', () => {
    for (const ring of [near, far])
      expect(tufts(ring, spot).length).toBeLessThanOrEqual(ringCapacity(ring));
    // Far tufts are bigger but much fewer per square metre.
    expect(ringCapacity(far)).toBeLessThan(ringCapacity(near) * 1.6);
  });

  it('a farm building keeps its ground bare', () => {
    const bare = [{ minX: spot.x - 5, maxX: spot.x + 5, minZ: spot.z - 5, maxZ: spot.z + 5 }];
    const inside: Tuft[] = [];
    forEachTuft(world, near, spot, bare, -ringRows(near), ringRows(near), (t) => {
      if (Math.abs(t.x - spot.x) < 5 && Math.abs(t.z - spot.z) < 5) inside.push(t);
    });
    expect(inside).toEqual([]);
  });
});
