/**
 * Things scattered over the land for the eyes only: small ones close to the hero (mushrooms,
 * pebbles, fallen leaves, ammonites) and bigger ones seen from far (logs, standing stones,
 * bones, giant fungi, water lilies). Each cell of a grid holds at most one thing, always the
 * same one, so walking back finds everything where it was.
 */
import type { Vec2 } from '@/game/world3d/geometry';
import { FARM_GROW_MAX, grownPlot } from '@/game/world3d/landmarks';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { hash } from '../util';

import { FAMILY } from './catalog';

export type ScatterClass = 'small' | 'medium';

/** What grows in a biome: how likely a cell holds something, and which families how often. */
interface Mix {
  chance: number;
  families: [string, number][];
}

const SMALL: Record<Biome, Mix> = {
  meadow: {
    chance: 0.55,
    families: [
      ['clover', 4],
      ['leaves', 1],
      ['pebbles', 1.5],
      ['mushrooms', 1],
      ['fernSmall', 0.5],
    ],
  },
  forest: {
    chance: 0.8,
    families: [
      ['leaves', 3],
      ['mushrooms', 2],
      ['fernSmall', 2],
      ['moss', 1.5],
      ['pebbles', 1],
      ['amber', 0.15],
      ['cone', 0.4],
    ],
  },
  pine: {
    chance: 0.6,
    families: [
      ['cone', 3.5],
      ['moss', 3],
      ['mushrooms', 1.5],
      ['pebbles', 1.5],
    ],
  },
  jungle: {
    chance: 0.8,
    families: [
      ['fernSmall', 4],
      ['mushrooms', 2.5],
      ['leaves', 2],
      ['moss', 1],
    ],
  },
  swamp: {
    chance: 0.6,
    families: [
      ['moss', 3.5],
      ['fernSmall', 2.5],
      ['mushrooms', 2],
      ['leaves', 1],
    ],
  },
  rocky: {
    chance: 0.5,
    families: [
      ['pebbles', 5],
      ['moss', 3],
      ['ammonite', 0.5],
    ],
  },
  desert: {
    chance: 0.12,
    families: [
      ['pebbles', 6],
      ['ammonite', 2],
    ],
  },
  snow: { chance: 0.05, families: [['pebbles', 1]] },
  volcano: {
    chance: 0.35,
    families: [
      ['ashTuft', 6],
      ['pebbles', 4],
    ],
  },
  lake: {
    chance: 0.35,
    families: [
      ['pebbles', 6],
      ['ammonite', 1],
      ['moss', 2],
    ],
  },
};

const MEDIUM: Record<Biome, Mix> = {
  meadow: {
    chance: 0.1,
    families: [
      ['standingStone', 4],
      ['prototaxites', 5],
      ['log', 2],
    ],
  },
  forest: {
    chance: 0.27,
    families: [
      ['log', 12],
      ['stump', 10],
      ['prototaxites', 3],
      ['fossilRock', 2],
    ],
  },
  pine: {
    chance: 0.22,
    families: [
      ['log', 10],
      ['stump', 10],
      ['fossilRock', 2],
    ],
  },
  jungle: {
    chance: 0.13,
    families: [
      ['log', 8],
      ['stump', 5],
    ],
  },
  swamp: {
    chance: 0.4,
    families: [
      ['horsetail', 25],
      ['log', 10],
      ['stump', 5],
    ],
  },
  rocky: {
    chance: 0.14,
    families: [
      ['fossilRock', 8],
      ['standingStone', 4],
      ['bones', 2],
    ],
  },
  desert: {
    chance: 0.14,
    families: [
      ['bones', 8],
      ['fossilRock', 6],
    ],
  },
  snow: {
    chance: 0.15,
    families: [
      ['iceCrystals', 12],
      ['bones', 3],
    ],
  },
  volcano: {
    chance: 0.23,
    families: [
      ['lavaCrust', 20],
      ['bones', 3],
    ],
  },
  lake: {
    chance: 0.12,
    families: [
      ['horsetail', 10],
      ['fossilRock', 2],
    ],
  },
};

/** Grid cell size (m) of each class. */
export const SCATTER_CELL: Record<ScatterClass, number> = { small: 1, medium: 10 };

export interface Scattered {
  family: string;
  variant: number;
  x: number;
  y: number;
  z: number;
  turn: number;
  /** A little lean (radians) and its direction. */
  tilt: number;
  tiltTurn: number;
  size: number;
  /** A number in [0, 1): lower ones are kept when there should be fewer (weaker levels). */
  rank: number;
  /** A copy's own shade. */
  shade: number;
}

function pickFamily(mix: Mix, v: number): string {
  const total = mix.families.reduce((n, [, w]) => n + w, 0);
  let t = v * total;
  for (const [fam, w] of mix.families) {
    t -= w;
    if (t <= 0) return fam;
  }
  return mix.families[0]?.[0] ?? 'pebbles';
}

/** What the world puts in a cell: the same answer every time, so it can be kept. */
export type ScatterCache = Map<number, Scattered | null>;

const cellKey = (gx: number, gz: number) => (gx + 32768) * 65536 + (gz + 32768);

/** Places where nothing is scattered: the farm, home and the Dark Town (their own looks). */
export function keepOut(world: World): (x: number, z: number) => boolean {
  const lm = world.landmarks;
  const farm = grownPlot(lm.farm, FARM_GROW_MAX).rect;
  const towns = [lm.home, lm.dark];
  return (x, z) =>
    (x > farm.minX - 4 && x < farm.maxX + 4 && z > farm.minZ - 4 && z < farm.maxZ + 4) ||
    towns.some((t) => Math.abs(x - t.x) < t.half + 6 && Math.abs(z - t.z) < t.half + 6) ||
    lm.camps.some((c) => Math.hypot(x - c.x, z - c.z) < 12);
}

/** The thing of world cell (gx, gz) of a class, or null if the cell is empty. */
export function scatterAt(
  world: World,
  cls: ScatterClass,
  gx: number,
  gz: number,
  out: (x: number, z: number) => boolean,
): Scattered | null {
  const cell = SCATTER_CELL[cls];
  const salt = cls === 'small' ? 0 : 977;
  const x = (gx + hash(gx + salt, gz)) * cell;
  const z = (gz + hash(gz, gx + salt)) * cell;
  let y = world.height(x, z);
  const biome = world.biome(x, z, y);
  const table = cls === 'small' ? SMALL : MEDIUM;
  let mix = table[biome];
  // Water lilies on shallow water near the shore (the middle of a lake is too deep).
  const water = y < WATER_LEVEL;
  if (water) {
    if (cls !== 'medium' || y < WATER_LEVEL - 2.2) return null;
    mix = { chance: 0.3, families: [['lily', 1]] };
    y = WATER_LEVEL;
  } else if (y < WATER_LEVEL + 0.4) return null;
  if (hash(gx * 3.7 + salt, gz * 1.3) > mix.chance) return null;
  if (out(x, z) || world.roadDistance({ x, z }) < 3 || world.buildingAt({ x, z })) return null;
  const family = pickFamily(mix, hash(gx * 1.9, gz * 5.3 + salt));
  const variants = FAMILY[family]?.variants ?? 1;
  const big = cls === 'medium';
  return {
    family,
    variant: Math.floor(hash(gz * 2.9 + salt, gx * 0.7) * variants),
    x,
    y: y - (big && !water ? 0.05 : 0),
    z,
    turn: hash(gx * 0.3, gz * 8.1) * 6.3,
    tilt: water ? 0 : hash(gx * 4.1, gz * 0.9) * (big ? 0.08 : 0.25),
    tiltTurn: hash(gz * 6.7, gx * 2.2) * 6.3,
    size: (big ? 0.8 : 0.7) + hash(gx * 7.7, gz * 3.3) * 0.6,
    rank: hash(gx * 9.1 + salt, gz * 4.4),
    shade: hash(gx * 1.1, gz * 9.9),
  };
}

/**
 * Calls `visit` for every thing of a class within `radius` of `center` (rows `from`…`to` of
 * the grid), keeping only the `density` share (by rank).
 */
export function forEachScattered(
  world: World,
  cls: ScatterClass,
  center: Vec2,
  radius: number,
  density: number,
  from: number,
  to: number,
  visit: (s: Scattered) => void,
  cache: ScatterCache,
  out: (x: number, z: number) => boolean,
) {
  const cell = SCATTER_CELL[cls];
  const rows = Math.ceil(radius / cell) + 1;
  const ci = Math.round(center.x / cell);
  const cj = Math.round(center.z / cell);
  for (let i = Math.max(from, -rows); i <= Math.min(to, rows); i++) {
    const edge = Math.max(0, Math.abs(i) - 1);
    const half = Math.min(rows, Math.ceil(Math.sqrt(Math.max(0, rows * rows - edge * edge))));
    for (let j = -half; j <= half; j++) {
      const gx = ci + i;
      const gz = cj + j;
      const key = cellKey(gx, gz);
      let s = cache.get(key);
      if (s === undefined) {
        s = scatterAt(world, cls, gx, gz, out);
        cache.set(key, s);
      }
      if (!s || s.rank > density) continue;
      if (Math.hypot(s.x - center.x, s.z - center.z) > radius) continue;
      visit(s);
    }
  }
}

/** Grid rows of a field of this radius. */
export const scatterRows = (cls: ScatterClass, radius: number) =>
  Math.ceil(radius / SCATTER_CELL[cls]) + 1;
