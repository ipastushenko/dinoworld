import { describe, expect, it } from 'vitest';

import { SPECIES } from '@/game/species';
import { chunkOf, landmarkZones } from '@/game/world3d/chunk';
import { flaskKinds, LAB_MIN_DISTANCE, patchSpots } from '@/game/world3d/labs';
import { createLandmarks } from '@/game/world3d/landmarks';
import { createTerrainNoise, WATER_LEVEL } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const SEEDS = [7919, 101, 2024];

describe('lost labs', () => {
  it('every world has a few, far from home, on dry land, away from roads', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      const labs = world.labs();
      console.log(
        seed,
        labs.length,
        labs.map((l) => `${l.biome}@${Math.round(Math.hypot(l.x, l.z))}`).join(' '),
      );
      expect(labs.length, `labs in ${seed}`).toBeGreaterThanOrEqual(15);
      for (const lab of labs) {
        expect(Math.hypot(lab.x, lab.z)).toBeGreaterThanOrEqual(LAB_MIN_DISTANCE);
        expect(world.height(lab.x, lab.z)).toBeGreaterThan(WATER_LEVEL);
        expect(world.roadDistance(lab)).toBeGreaterThan(8);
      }
    }
  });

  it('about three of every four biome patches have one, standing in that biome', () => {
    for (const seed of SEEDS) {
      const world = createWorld(seed);
      const labs = world.labs();
      const landmarks = createLandmarks(seed);
      const spots = patchSpots(createTerrainNoise(seed), landmarks, landmarkZones(landmarks));
      const share = labs.length / spots.length;
      expect(share, `share in ${seed}`).toBeGreaterThan(0.6);
      expect(share, `share in ${seed}`).toBeLessThan(0.9);
      // Each lab stands on its patch's spot, so one patch never has two.
      const ids = new Set(spots.map((p) => `${Math.round(p.x)},${Math.round(p.z)}`));
      for (const lab of labs) expect(ids.has(lab.id)).toBe(true);
      expect(new Set(labs.map((l) => l.id)).size).toBe(labs.length);
      for (const lab of labs) expect(world.biome(lab.x, lab.z)).toBe(lab.biome);
    }
  });

  it('the building stands in its chunk with a crate, debris and a glowing flask', () => {
    const world = createWorld(7919);
    for (const lab of world.labs()) {
      const chunk = world.chunk(chunkOf(lab.x), chunkOf(lab.z));
      const b = chunk.buildings.find((x) => x.kind === 'lab');
      expect(b, `lab at ${lab.id}`).toBeDefined();
      if (!b) continue;
      expect(chunk.flasks.map((f) => f.id)).toEqual([`lab:${lab.id}/f`]);
      expect(chunk.boxes.some((x) => x.id.startsWith(`${b.id}/`))).toBe(true);
      expect(chunk.debris.some((x) => x.id.startsWith(`${b.id}/`))).toBe(true);
      // Its back wall has a hole: one more wall piece than a plain house.
      expect(b.walls).toHaveLength(6);
    }
  });

  it('flasks hold rare kinds that live on land', () => {
    for (const biome of ['forest', 'desert', 'snow', 'volcano', 'swamp'] as const) {
      const kinds = flaskKinds(biome);
      expect(kinds.length).toBeGreaterThan(0);
      for (const s of kinds) {
        expect(SPECIES[s].rare).toBe(true);
        expect(SPECIES[s].water).toBe(false);
      }
    }
  });
});
