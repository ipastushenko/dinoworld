import { createNoise2D } from 'simplex-noise';

import { createRng } from '@/game/rng';
import { distToSegment } from '@/game/world3d/geometry';
import { createLandmarks, FARM_HALF_MAX } from '@/game/world3d/landmarks';
import {
  coneLift,
  createVolcanoFinder,
  VOLCANO_AWAY,
  VOLCANO_R,
  type Volcano,
} from '@/game/world3d/volcanoes';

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

/** How much bigger the warm, cold, wet and dry lands are than at first (4 = four times as wide). */
export const BIOME_SCALE = 4;
/** How much wider the mountains (rocks, snow, volcanoes) are than at first. */
export const MOUNTAIN_SCALE = 2;
/** How much wider the lakes are than at first. */
export const LAKE_SCALE = 3;
const ROCK_FREQ = 0.0028 / MOUNTAIN_SCALE;
const LAKE_FREQ = 0.0055 / LAKE_SCALE;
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
   * neighbour already shows. Borders become a band of about 36 m instead of a line.
   */
  biomeMix: (x: number, z: number, h: number) => BiomeMix;
  /** A river near the point: how far its middle is and its half width, or null. */
  river: (x: number, z: number) => RiverHere | null;
  /** The volcano mountain whose cone covers this point, or null. */
  volcano: (x: number, z: number) => Volcano | null;
  /** The volcano mountains in a square of half side `r` around a point. */
  volcanoes: (x: number, z: number, r: number) => Volcano[];
}

export interface RiverHere {
  /** Metres from the middle of the river. */
  d: number;
  /** Half the width of the bed (3 to 6 m; the water is a little wider). */
  half: number;
  /** 1 = a full river, less where it fades out (mountains, near home and camps). */
  k: number;
}

/** How long the river bends are: one wave of the river noise is about 800 m. */
const RIVER_FREQ = 0.00125;
/** Farther than this from a river's middle (in noise units) the ground is not touched. */
const RIVER_REACH = 0.16;
/** How steep the river banks are (metres up per metre out). */
const RIVER_BANK = 0.32;

export interface BiomeMix {
  biome: Biome;
  other: Biome;
  t: number;
}

/** Half the width of the band where two biomes mix. */
export const BLEND_RADIUS = 18;
/**
 * Where the mix looks around a point: two rings, near and far. The offsets are whole even
 * metres, so on the ground grid (2 m) neighbouring points look at the same places, and those
 * looks are remembered instead of worked out again for every point.
 */
const BLEND_LOOK_AT: [number, number][] = [
  [8, 0],
  [-8, 0],
  [0, 8],
  [0, -8],
  [6, 6],
  [-6, -6],
  [6, -6],
  [-6, 6],
  [16, 0],
  [-16, 0],
  [0, 16],
  [0, -16],
  [12, 12],
  [-12, -12],
  [12, -12],
  [-12, 12],
];
const BLEND_LOOKS = BLEND_LOOK_AT.length;
/** How many remembered looks before the memory starts afresh. */
const LOOK_MEMORY = 400_000;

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
  // Rivers (made after the old noises, so the rest of an old world stays where it was).
  const riverNoise = createNoise2D(next);
  const riverBendX = createNoise2D(next);
  const riverBendZ = createNoise2D(next);
  const riverWidth = createNoise2D(next);
  // No rivers through home, the farm, the Dark Town and the poachers' camps: they fade out.
  const lm = createLandmarks(seed);
  const dry = [
    { x: lm.home.x, z: lm.home.z, r: lm.home.half * 1.6 + 30 },
    { x: lm.farm.x, z: lm.farm.z, r: FARM_HALF_MAX * 1.45 + 20 },
    { x: lm.dark.x, z: lm.dark.z, r: lm.dark.half * 1.6 + 20 },
    ...lm.camps.map((c) => ({ x: c.x, z: c.z, r: 25 })),
    { x: lm.museum.x, z: lm.museum.z, r: 40 },
  ];

  /**
   * A river is where a slow, bent noise crosses zero: a long winding line with no ends,
   * except where it fades out. Its distance in metres is the noise over its slope.
   */
  const river = (x: number, z: number, rock: number): RiverHere | null => {
    const fade = 1 - smooth(0.3, 0.45, rock);
    if (fade <= 0) return null;
    const bx = x + riverBendX(x * 0.004, z * 0.004) * 45;
    const bz = z + riverBendZ(x * 0.004, z * 0.004) * 45;
    const n = riverNoise(bx * RIVER_FREQ, bz * RIVER_FREQ);
    if (Math.abs(n) > RIVER_REACH) return null;
    const gx = riverNoise((bx + 1) * RIVER_FREQ, bz * RIVER_FREQ) - n;
    const gz = riverNoise(bx * RIVER_FREQ, (bz + 1) * RIVER_FREQ) - n;
    const d = Math.abs(n) / Math.max(Math.hypot(gx, gz), 1e-6);
    // The cut fades out before the river's reach ends: no wall where it stops (it cut the
    // ground down to its bank, then stopped at once, leaving a cliff of several metres).
    let k = fade * smooth(RIVER_REACH, RIVER_REACH * 0.7, Math.abs(n));
    for (const c of dry) {
      const far = Math.hypot(x - c.x, z - c.z);
      if (far < c.r + 60) k *= smooth(c.r, c.r + 60, far);
    }
    if (k <= 0) return null;
    return { d, half: 4.5 + riverWidth(x * 0.003, z * 0.003) * 1.5, k };
  };

  /**
   * Mountains sink to foothills near home, the farm, the Dark Town and the camps: the big
   * mountains (v12) must not wall a town in with cliffs. 1 far away, 0.15 at the place itself.
   */
  const foothills = (x: number, z: number) => {
    let k = 1;
    for (const c of dry) {
      const far = Math.hypot(x - c.x, z - c.z);
      if (far < c.r + 140) k *= 0.15 + 0.85 * smooth(c.r, c.r + 140, far);
    }
    return k;
  };

  /** The ground cut down by a river: a bed under the water and gentle banks. */
  const carve = (h: number, r: RiverHere | null) => {
    if (!r) return h;
    const bed =
      r.d < r.half
        ? WATER_LEVEL - 0.5 - 1.7 * (1 - (r.d / r.half) ** 2)
        : WATER_LEVEL - 0.5 + (r.d - r.half) * RIVER_BANK;
    return bed < h ? h + (bed - h) * r.k : h;
  };

  /** Volcano lands far from home: how good a place is for a volcano's middle (-1: none). */
  const exoticAt = (x: number, z: number) =>
    Math.min(1, Math.max(0, (Math.hypot(x, z) - EXOTIC_FROM) / (EXOTIC_FULL - EXOTIC_FROM)));
  const volcanoScore = (x: number, z: number) => {
    const r = rocks(x * ROCK_FREQ, z * ROCK_FREQ);
    if (r < 0.42) return -1;
    const t = temperature((x * 0.0019) / BIOME_SCALE, (z * 0.0019) / BIOME_SCALE);
    if (t < 0.36 + (1 - exoticAt(x, z)) * 2) return -1;
    if (lakes(x * LAKE_FREQ, z * LAKE_FREQ) > 0.3) return -1;
    for (const c of dry) if (Math.hypot(x - c.x, z - c.z) < c.r + VOLCANO_AWAY) return -1;
    const p = { x, z };
    for (const [a, b] of lm.segments) if (distToSegment(p, a, b) < VOLCANO_R + 40) return -1;
    return r;
  };
  const finder = createVolcanoFinder(volcanoScore);

  const base = (x: number, z: number) => {
    let h =
      5 +
      hills(x * 0.006, z * 0.006) * 8 +
      bumps(x * 0.022, z * 0.022) * 2.6 +
      detail(x * 0.09, z * 0.09) * 0.4;
    const r = rocks(x * ROCK_FREQ, z * ROCK_FREQ);
    if (r > 0.3)
      h += (r - 0.3) ** 1.3 * 60 * (0.75 + 0.25 * bumps(x * 0.05, z * 0.05)) * foothills(x, z);
    const l = lakes(x * LAKE_FREQ, z * LAKE_FREQ);
    if (l > 0.45) h -= (l - 0.45) * 55;
    h = carve(h, river(x, z, r));
    const v = finder.near(x, z);
    if (v) h += coneLift(Math.hypot(x - v.x, z - v.z));
    return h;
  };

  /**
   * Low, wet land for swamps: a slow wave over the land (the hills' noise, far stretched), not
   * the ground's own height, whose every bump would cut a swamp into spots.
   */
  const lowland = (x: number, z: number) => hills(x * 0.0012, z * 0.0012);

  const biome = (x: number, z: number, h: number): Biome => {
    if (h < WATER_LEVEL + 0.7) return 'lake';
    // The whole cone of a volcano mountain is volcano land.
    if (finder.near(x, z)) return 'volcano';
    const t = temperature((x * 0.0019) / BIOME_SCALE, (z * 0.0019) / BIOME_SCALE);
    const m = moisture((x * 0.0023) / BIOME_SCALE, (z * 0.0023) / BIOME_SCALE);
    // Near home the land is familiar; the new biomes grow in further away.
    const far = Math.hypot(x, z);
    const exotic = Math.min(1, Math.max(0, (far - EXOTIC_FROM) / (EXOTIC_FULL - EXOTIC_FROM)));
    // A biome needs a stronger "push" (hotter, wetter...) the less exotic the place is.
    const shift = (1 - exotic) * 2;
    if (rocks(x * ROCK_FREQ, z * ROCK_FREQ) > 0.33) {
      if (t > 0.32 + shift) return 'volcano';
      if (t < -0.3 - shift) return 'snow';
      return 'rocky';
    }
    if (t < -0.55 - shift) return 'snow';
    // Swamps fill whole wet lowlands (a slow wave), not spots between the bumps of the ground.
    if (m > 0.22 + shift && t > -0.15 && lowland(x, z) < 0.3) return 'swamp';
    if (t > 0.2 + shift && m < 0) return 'desert';
    if (t > 0.18 + shift && m > 0.05) return 'jungle';
    if (t < -0.22) return 'pine';
    if (m < -0.12) return 'meadow';
    return 'forest';
  };

  // A biome looked at from a neighbour depends on the height only through "low enough for a
  // swamp", so a look is remembered by its place and that one flag.
  const looks = new Map<number, Biome>();
  const lookAt = (px: number, pz: number, h: number): Biome => {
    if (!Number.isInteger(px) || !Number.isInteger(pz)) return biome(px, pz, h);
    const key = ((px + 50_000) * 100_000 + (pz + 50_000)) * 2 + (h < WATER_LEVEL + 6 ? 1 : 0);
    let b = looks.get(key);
    if (b === undefined) {
      if (looks.size > LOOK_MEMORY) looks.clear();
      b = biome(px, pz, h);
      looks.set(key, b);
    }
    return b;
  };

  const biomeMix = (x: number, z: number, h: number): BiomeMix => {
    const here = biome(x, z, h);
    // Water edges keep their sand; only land biomes mix.
    if (here === 'lake') return { biome: here, other: here, t: 0 };
    const counts = new Map<Biome, number>();
    const lookH = Math.max(h, WATER_LEVEL + 1);
    for (const [dx, dz] of BLEND_LOOK_AT) {
      const b = lookAt(x + dx, z + dz, lookH);
      if (b !== here && b !== 'lake') counts.set(b, (counts.get(b) ?? 0) + 1);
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

  return {
    base,
    biome,
    biomeMix,
    river: (x, z) => river(x, z, rocks(x * ROCK_FREQ, z * ROCK_FREQ)),
    volcano: finder.near,
    volcanoes: finder.around,
  };
}

function smooth(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
