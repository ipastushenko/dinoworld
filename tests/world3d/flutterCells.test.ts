import { describe, expect, it } from 'vitest';

import {
  BUTTERFLY_BIOMES,
  butterflyKind,
  type FlutterCache,
  fireflyKind,
  FLUTTER_RADIUS,
  homeAt,
  homesAround,
} from '@/components/three/flutterCells';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7);
const kind = butterflyKind(0.45);
const key = (h: { x: number; z: number }) => `${h.x.toFixed(3)},${h.z.toFixed(3)}`;

/** Lives everywhere on dry land, so only water can thin it out. */
const everywhere = { seed: 3, chance: 0.5, lives: () => true };

/** A spot with dry land in a wide circle all around. */
function drySpot() {
  for (let i = 0; i < 4000; i++) {
    const x = (i % 63) * 37 - 1100;
    const z = Math.floor(i / 63) * 41 - 1300;
    let all = true;
    for (let a = 0; a < 16 && all; a++) {
      for (const r of [0, 40, 85]) {
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        const y = world.height(px, pz);
        if (y < WATER_LEVEL + 1) all = false;
      }
    }
    if (all) return { x, z };
  }
  throw new Error('no dry land');
}

describe('homes of butterflies and fireflies', () => {
  it('a cell always gets the same home', () => {
    for (let i = 0; i < 50; i++) {
      expect(homeAt(world, kind, i, -i * 2)).toEqual(homeAt(world, kind, i, -i * 2));
    }
  });

  it('homes stay in their places when the hero walks', () => {
    const c = drySpot();
    const a = homesAround(world, everywhere, c, new Map());
    const b = homesAround(world, everywhere, { x: c.x + 23, z: c.z - 17 }, new Map());
    const before = new Set(a.map(key));
    const shared = b.filter((h) => before.has(key(h)));
    expect(shared.length).toBeGreaterThan(a.length * 0.5);
  });

  it('butterflies live only in their biomes, never over water', () => {
    const cache: FlutterCache = new Map();
    for (const c of [
      { x: 0, z: 0 },
      { x: 900, z: -400 },
      { x: -700, z: 800 },
    ]) {
      for (const h of homesAround(world, kind, c, cache)) {
        expect(h.y).toBeGreaterThanOrEqual(WATER_LEVEL);
        expect(BUTTERFLY_BIOMES).toContain(world.biome(h.x, h.z, h.y));
      }
    }
    for (const h of homesAround(world, fireflyKind(0.7), { x: 0, z: 0 }, new Map())) {
      expect(world.biome(h.x, h.z, h.y)).not.toBe('snow');
    }
  });

  it('as thick far away as close by: no ring around the hero', () => {
    const c = drySpot();
    const homes = homesAround(world, everywhere, c, new Map());
    const d = (h: { x: number; z: number }) => Math.hypot(h.x - c.x, h.z - c.z);
    expect(Math.max(...homes.map(d))).toBeGreaterThan(FLUTTER_RADIUS - 10);
    // Per square metre in the inner 40 m and in the ring 40…80 m.
    const inner = homes.filter((h) => d(h) < 40).length / (Math.PI * 40 * 40);
    const outer = homes.filter((h) => d(h) >= 40).length / (Math.PI * (80 * 80 - 40 * 40));
    expect(outer / inner).toBeGreaterThan(0.7);
    expect(outer / inner).toBeLessThan(1.4);
  });
});
