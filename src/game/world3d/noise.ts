import { createNoise2D } from 'simplex-noise';

import { createRng } from '@/game/rng';

export const WATER_LEVEL = 0;

export type Biome = 'forest' | 'pine' | 'meadow' | 'rocky' | 'lake';

/** A sign for each biome, for texts like "lives in 🌾 meadows". */
export const BIOME_INFO: Record<Biome, { emoji: string }> = {
  meadow: { emoji: '🌾' },
  forest: { emoji: '🌳' },
  pine: { emoji: '🌲' },
  rocky: { emoji: '⛰️' },
  lake: { emoji: '💧' },
};

export interface TerrainNoise {
  /** Natural ground height before roads and buildings flatten it. */
  base: (x: number, z: number) => number;
  /** Biome at a point with natural height `h`. */
  biome: (x: number, z: number, h: number) => Biome;
}

export function createTerrainNoise(seed: number): TerrainNoise {
  const rng = createRng(seed ^ 0x51ab);
  const next = () => rng.next();
  const hills = createNoise2D(next);
  const bumps = createNoise2D(next);
  const detail = createNoise2D(next);
  const temperature = createNoise2D(next);
  const moisture = createNoise2D(next);
  const rocks = createNoise2D(next);
  const lakes = createNoise2D(next);

  const base = (x: number, z: number) => {
    let h =
      5 +
      hills(x * 0.006, z * 0.006) * 8 +
      bumps(x * 0.022, z * 0.022) * 2.6 +
      detail(x * 0.09, z * 0.09) * 0.4;
    const r = rocks(x * 0.0028, z * 0.0028);
    if (r > 0.3) h += (r - 0.3) ** 1.3 * 60 * (0.75 + 0.25 * bumps(x * 0.05, z * 0.05));
    const l = lakes(x * 0.0055, z * 0.0055);
    if (l > 0.45) h -= (l - 0.45) * 55;
    return h;
  };

  const biome = (x: number, z: number, h: number): Biome => {
    if (h < WATER_LEVEL + 0.7) return 'lake';
    if (rocks(x * 0.0028, z * 0.0028) > 0.33) return 'rocky';
    if (temperature(x * 0.0019, z * 0.0019) < -0.22) return 'pine';
    if (moisture(x * 0.0023, z * 0.0023) < -0.12) return 'meadow';
    return 'forest';
  };

  return { base, biome };
}
