import { describe, expect, it } from 'vitest';

import { habitatText, seekSpecies } from '@/game/guide';
import { ALL_SPECIES, SPECIES } from '@/game/species';
import { nearestSpotFor, speciesFrom } from '@/game/world3d/biomeMap';
import { habitat } from '@/game/world3d/chunk';
import { createTerrainNoise, WATER_LEVEL } from '@/game/world3d/noise';

import { openForest } from '../helpers';
import { ru } from '../text';

const SEEDS = [7919, 101, 2024];
const home = { x: 0, z: 0 };

describe('hints for far biomes', () => {
  it('a kind never starts nearer than its own distance', () => {
    for (const seed of SEEDS) {
      for (const s of ALL_SPECIES)
        expect(speciesFrom(seed, s)).toBeGreaterThanOrEqual(habitat(s).from);
    }
  });

  it('every kind has a place in each world, past its distance, in its own biome', () => {
    for (const seed of SEEDS) {
      const noise = createTerrainNoise(seed);
      for (const s of ALL_SPECIES) {
        const spot = nearestSpotFor(seed, s, home);
        expect(spot, `${s} in ${seed}`).not.toBeNull();
        if (!spot) continue;
        expect(Math.hypot(spot.x, spot.z)).toBeGreaterThanOrEqual(habitat(s).from);
        const h = noise.base(spot.x, spot.z);
        if (SPECIES[s].water) expect(h).toBeLessThan(WATER_LEVEL);
        else if (h >= WATER_LEVEL + 2)
          expect(habitat(s).biomes).toContain(noise.biome(spot.x, spot.z, h));
      }
    }
  });

  it('the far kinds say where their biome really begins', () => {
    // Protoceratops lives from 180 m, but deserts start much farther in big biomes.
    const text = ru(habitatText('protocera', 7919));
    expect(text).toContain(`${speciesFrom(7919, 'protocera')} м`);
    expect(speciesFrom(7919, 'protocera')).toBeGreaterThan(400);
  });

  it('the compass looks for a kind only when the goal asks for one', () => {
    expect(seekSpecies(openForest())).toBeNull();
  });
});
