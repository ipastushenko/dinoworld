import { createNoise2D } from 'simplex-noise';

import { createRng } from '@/game/rng';

export const WATER_LEVEL = 0;

export type Biome =
  | 'forest'
  | 'pine'
  | 'meadow'
  | 'rocky'
  | 'lake'
  | 'desert'
  | 'swamp'
  | 'jungle'
  | 'snow'
  | 'volcano';

/** A sign for each biome, for texts like "lives in 🌾 meadows". */
export const BIOME_INFO: Record<Biome, { emoji: string }> = {
  meadow: { emoji: '🌾' },
  forest: { emoji: '🌳' },
  pine: { emoji: '🌲' },
  rocky: { emoji: '⛰️' },
  lake: { emoji: '💧' },
  desert: { emoji: '🏜️' },
  swamp: { emoji: '🐸' },
  jungle: { emoji: '🌴' },
  snow: { emoji: '🏔️' },
  volcano: { emoji: '🌋' },
};

/** How much bigger biomes are than at first (2 = twice as wide). */
export const BIOME_SCALE = 2;
/** New biomes start this far from home and are everywhere past `EXOTIC_FULL`. */
export const EXOTIC_FROM = 170 * BIOME_SCALE;
export const EXOTIC_FULL = 320 * BIOME_SCALE;

export interface TerrainNoise {
  /** Natural ground height before roads and buildings flatten it. */
  base: (x: number, z: number) => number;
  /** Biome at a point with natural height `h`. */
  biome: (x: number, z: number, h: number) => Biome;
  /**
   * For the eyes only: the biome here, the neighbouring one, and how far (0 to 0.5) the
   * neighbour already shows. Borders become a band of about 18 m instead of a line.
   */
  biomeMix: (x: number, z: number, h: number) => BiomeMix;
}

export interface BiomeMix {
  biome: Biome;
  other: Biome;
  t: number;
}

/** Half the width of the band where two biomes mix. */
export const BLEND_RADIUS = 9;
const BLEND_DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, -0.7],
  [0.7, -0.7],
  [-0.7, 0.7],
];

const BLEND_RINGS = [0.5, 1];
const BLEND_LOOKS = BLEND_DIRS.length * BLEND_RINGS.length;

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
    const t = temperature((x * 0.0019) / BIOME_SCALE, (z * 0.0019) / BIOME_SCALE);
    const m = moisture((x * 0.0023) / BIOME_SCALE, (z * 0.0023) / BIOME_SCALE);
    // Near home the land is familiar; the new biomes grow in further away.
    const far = Math.hypot(x, z);
    const exotic = Math.min(1, Math.max(0, (far - EXOTIC_FROM) / (EXOTIC_FULL - EXOTIC_FROM)));
    // A biome needs a stronger "push" (hotter, wetter...) the less exotic the place is.
    const shift = (1 - exotic) * 2;
    if (rocks(x * 0.0028, z * 0.0028) > 0.33) {
      if (t > 0.32 + shift) return 'volcano';
      if (t < -0.3 - shift) return 'snow';
      return 'rocky';
    }
    if (t < -0.55 - shift) return 'snow';
    if (m > 0.22 + shift && t > -0.15 && h < WATER_LEVEL + 6) return 'swamp';
    if (t > 0.2 + shift && m < 0) return 'desert';
    if (t > 0.18 + shift && m > 0.05) return 'jungle';
    if (t < -0.22) return 'pine';
    if (m < -0.12) return 'meadow';
    return 'forest';
  };

  const biomeMix = (x: number, z: number, h: number): BiomeMix => {
    const here = biome(x, z, h);
    // Water edges keep their sand; only land biomes mix.
    if (here === 'lake') return { biome: here, other: here, t: 0 };
    const counts = new Map<Biome, number>();
    // Two rings of looks (near and far), so the mix grows in small steps.
    for (const ring of BLEND_RINGS) {
      for (const [dx, dz] of BLEND_DIRS) {
        const px = x + dx * BLEND_RADIUS * ring;
        const pz = z + dz * BLEND_RADIUS * ring;
        const b = biome(px, pz, Math.max(h, WATER_LEVEL + 1));
        if (b !== here && b !== 'lake') counts.set(b, (counts.get(b) ?? 0) + 1);
      }
    }
    let other: Biome = here;
    let n = 0;
    for (const [b, c] of counts) {
      if (c > n) {
        other = b;
        n = c;
      }
    }
    return { biome: here, other, t: Math.min(0.5, (n / BLEND_LOOKS) * 0.8) };
  };

  return { base, biome, biomeMix };
}
