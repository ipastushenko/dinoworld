import { describe, expect, it } from 'vitest';

import { dist, distToSegment } from '@/game/world3d/geometry';
import { BIOME_INFO, createTerrainNoise, type Biome } from '@/game/world3d/noise';
import { dryFront, type PortalSite } from '@/game/world3d/portals';
import { createWorld } from '@/game/world3d/world';

const BIOMES = Object.keys(BIOME_INFO) as Biome[];
const SEEDS = [7919, 101, 2024, 1, 42, 333, 777, 1234, 5555, 9001];
/** How far from home the arches are looked for: every land lies within it. */
const REACH = 3200;

describe('the portal arches', () => {
  for (const seed of SEEDS) {
    it(`world ${seed}: the first by the museum, an arch in every land`, () => {
      const w = createWorld(seed);
      const noise = createTerrainNoise(seed);
      const { home, museum, segments } = w.landmarks;
      const f = w.portals.first;
      expect(f.first).toBe(true);
      expect(dist(f, museum)).toBeLessThan(80);
      expect(dist(f, home)).toBeLessThan(dist(museum, home) + 10);
      const arches: PortalSite[] = w.portals.near(home.x, home.z, REACH);
      expect(arches.filter((p) => p.first)).toHaveLength(1);
      const kinds = new Set(arches.map((p) => p.biome));
      const missing = BIOMES.filter((b) => !kinds.has(b));
      expect(missing, `world ${seed} has no arch in ${missing.join(', ')}`).toEqual([]);
      for (const p of arches) {
        for (const [a, b] of segments) expect(distToSegment(p, a, b)).toBeGreaterThan(8);
        // Dry ground in front, to step out onto.
        expect(dryFront(p, p.angle, noise), `arch ${p.id} (${p.biome})`).toBe(true);
        for (const q of arches) if (q !== p) expect(dist(p, q)).toBeGreaterThan(200);
      }
      // Near home, each stands on its levelled step above the water, with no house on it.
      for (const p of w.portals.near(home.x, home.z, 900)) {
        expect(w.height(p.x, p.z)).toBeGreaterThan(0.5);
        for (const c of w.chunksNear(p, 20))
          for (const b of c.buildings) expect(dist(b, p)).toBeGreaterThan(9);
      }
      // The same every time.
      expect(
        createWorld(seed)
          .portals.near(home.x, home.z, REACH)
          .map((p) => p.id),
      ).toEqual(arches.map((p) => p.id));
    });
  }
});
