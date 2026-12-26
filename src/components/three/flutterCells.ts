import type { Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

/**
 * Homes of the little flying things (butterflies by day, fireflies at night): one even
 * grid over the world, like the grass. Each cell may hold one home, always the same one,
 * so the insects stay in their places and do not follow the hero around in a ring.
 */
export interface FlutterKind {
  /** Picks this kind's own pattern of homes on the grid. */
  seed: number;
  /** Chance that a cell where this kind can live holds a home. */
  chance: number;
  /** Whether this kind lives in the biome. */
  lives: (biome: Biome) => boolean;
}

/** Size of a grid cell in metres. */
export const FLUTTER_CELL = 10;
/** The insects reach this far from the hero (the fog hides the edge). */
export const FLUTTER_RADIUS = 80;
/** The homes are listed again after the hero walks this far. */
export const FLUTTER_STEP = 5;

export interface FlutterHome {
  x: number;
  z: number;
  /** Ground height at the home. */
  y: number;
  /** A number in [0, 1) for the colour, height and the phase of the flight. */
  shade: number;
}

export const BUTTERFLY_BIOMES: readonly Biome[] = ['meadow', 'forest', 'jungle', 'swamp'];

export const butterflyKind = (chance: number): FlutterKind => ({
  seed: 11,
  chance,
  lives: (b) => BUTTERFLY_BIOMES.includes(b),
});

export const fireflyKind = (chance: number): FlutterKind => ({
  seed: 29,
  chance,
  lives: (b) => b !== 'snow' && b !== 'lake',
});

export type FlutterCache = Map<number, FlutterHome | null>;

const cellKey = (gx: number, gz: number) => (gx + 32768) * 65536 + (gz + 32768);

/** The home in world cell (gx, gz), or null if none lives there. */
export function homeAt(
  world: World,
  kind: FlutterKind,
  gx: number,
  gz: number,
): FlutterHome | null {
  const s = kind.seed;
  if (hash(gx * 1.3 + s, gz * 0.7 - s) >= kind.chance) return null;
  const x = (gx + hash(gx + s * 2, gz)) * FLUTTER_CELL;
  const z = (gz + hash(gz - s, gx + s)) * FLUTTER_CELL;
  const y = world.height(x, z);
  if (y < WATER_LEVEL + 0.4) return null;
  if (!kind.lives(world.biome(x, z, y))) return null;
  return { x, y, z, shade: hash(gx * 3.7 + s, gz * 5.3) };
}

/** All homes within the radius around `center`; `cache` keeps the answers of the cells. */
export function homesAround(
  world: World,
  kind: FlutterKind,
  center: Vec2,
  cache: FlutterCache,
  out: FlutterHome[] = [],
): FlutterHome[] {
  out.length = 0;
  const rows = Math.ceil(FLUTTER_RADIUS / FLUTTER_CELL) + 1;
  const ci = Math.floor(center.x / FLUTTER_CELL);
  const cj = Math.floor(center.z / FLUTTER_CELL);
  for (let i = -rows; i <= rows; i++) {
    for (let j = -rows; j <= rows; j++) {
      const gx = ci + i;
      const gz = cj + j;
      const key = cellKey(gx, gz);
      let h = cache.get(key);
      if (h === undefined) {
        h = homeAt(world, kind, gx, gz);
        cache.set(key, h);
      }
      if (!h) continue;
      if (Math.hypot(h.x - center.x, h.z - center.z) > FLUTTER_RADIUS) continue;
      out.push(h);
    }
  }
  // The cache only needs the cells near the hero; drop it when it grows big.
  if (cache.size > 20000) cache.clear();
  return out;
}

/** The most homes the circle can hold, to size buffers. */
export const flutterCapacity = () =>
  Math.ceil((Math.PI * (FLUTTER_RADIUS + 2 * FLUTTER_CELL) ** 2) / FLUTTER_CELL ** 2);
