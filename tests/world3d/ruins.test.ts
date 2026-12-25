import { describe, expect, it } from 'vitest';

import {
  buildingStyle,
  STYLE_OF_BIOME,
  WRECK_RADIUS,
  type Building,
  type ChunkData,
} from '@/game/world3d/chunk';
import { createTerrainNoise } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const SEED = 2024;
const world = createWorld(SEED);
const noise = createTerrainNoise(SEED);

function chunks(): ChunkData[] {
  const out: ChunkData[] = [];
  for (let cx = -24; cx <= 24; cx += 1) {
    for (let cz = -24; cz <= 24; cz += 1) out.push(world.chunk(cx, cz));
  }
  return out;
}
const all = chunks();
const houses: Building[] = all.flatMap((c) => c.buildings).filter((b) => b.kind === 'house');

describe('old expedition buildings look like their biome', () => {
  it('each house has the look of the biome it stands in (or is a rare hangar)', () => {
    expect(houses.length).toBeGreaterThan(100);
    for (const b of houses) {
      const biome = noise.biome(b.x, b.z, noise.base(b.x, b.z));
      expect([STYLE_OF_BIOME[biome], 'hangar']).toContain(b.style);
      expect(b.style).toBe(buildingStyle(biome, b.id));
    }
  });

  it('there are many looks in one world, and hangars are rare', () => {
    const looks = new Set(houses.map((b) => b.style));
    expect(looks.size).toBeGreaterThanOrEqual(5);
    const hangars = houses.filter((b) => b.style === 'hangar').length;
    expect(hangars).toBeGreaterThan(0);
    expect(hangars / houses.length).toBeLessThan(0.2);
  });

  it('the same seed gives the same buildings, crates and debris', () => {
    const again = createWorld(SEED);
    for (const [cx, cz] of [
      [3, 4],
      [-10, 7],
      [12, -15],
      [20, 20],
    ] as const) {
      const a = again.chunk(cx, cz);
      const b = world.chunk(cx, cz);
      expect(JSON.stringify(a.buildings)).toBe(JSON.stringify(b.buildings));
      expect(JSON.stringify(a.boxes)).toBe(JSON.stringify(b.boxes));
      expect(JSON.stringify(a.debris)).toBe(JSON.stringify(b.debris));
    }
  });
});

describe('wrecks of old expeditions', () => {
  it('jeeps and helicopters lie somewhere, are solid and never cover a crate', () => {
    const wrecks = all.flatMap((c) =>
      c.decor.filter((d) => d.kind === 'jeep' || d.kind === 'wreck').map((d) => ({ d, c })),
    );
    expect(wrecks.length).toBeGreaterThan(0);
    for (const { d, c } of wrecks) {
      expect(c.solidCircles).toContainEqual({ x: d.x, z: d.z, r: WRECK_RADIUS });
      for (const box of c.boxes) expect(Math.hypot(box.x - d.x, box.z - d.z)).toBeGreaterThan(2);
    }
  });
});
