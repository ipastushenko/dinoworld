import type { Rect, Vec2 } from '@/game/world3d/geometry';
import { BLEND_RADIUS, WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

/** How much grass each biome has, from 0 (none) to 1 (every cell). */
export const GRASS_DENSITY: Record<Biome, number> = {
  meadow: 1,
  forest: 0.7,
  pine: 0.35,
  rocky: 0.12,
  lake: 0,
  desert: 0.03,
  swamp: 0.8,
  jungle: 1,
  snow: 0,
  volcano: 0,
};

/**
 * The grass around the hero: one even grid of tufts, equally thick everywhere in the
 * circle. Nothing fades or thins out, so walking never makes grass grow in front of you:
 * a tuft only comes or goes at the far edge, which the fog hides.
 */
export interface GrassField {
  /** Size of a grid cell in metres; each cell holds at most one tuft. */
  cell: number;
  /** The grass reaches this far from the centre. */
  radius: number;
  /** Closer than this the tufts are full tufts with wind; further, cheap flat ones. */
  near: number;
  /** The field is laid out again after the hero walks this far. */
  step: number;
  /** Size of the tufts (bigger tufts on a coarser grid look just as thick). */
  scale: number;
}

export interface Tuft {
  x: number;
  y: number;
  z: number;
  turn: number;
  size: number;
  height: number;
  /** A number in [0, 1) that picks the colour. */
  shade: number;
  /** Which greens: the meadow's, the jungle's dark ones, or dry yellow at the desert's edge. */
  look: GrassLook;
}

export type GrassLook = 'green' | 'jungle' | 'dry';

/** Grid rows of the field, from the first to the last (inclusive). */
export const fieldRows = (field: GrassField) => Math.ceil(field.radius / field.cell) + 1;

/** What the world puts in each cell: the same answer every time, so it can be kept. */
export type TuftCache = Map<number, Tuft | null>;

const cellKey = (gx: number, gz: number) => (gx + 32768) * 65536 + (gz + 32768);

/** The tuft of world cell (gx, gz), or null if the ground there has no grass. */
export function tuftAt(
  world: World,
  { cell, scale }: Pick<GrassField, 'cell' | 'scale'>,
  gx: number,
  gz: number,
): Tuft | null {
  const x = (gx + hash(gx, gz)) * cell;
  const z = (gz + hash(gz, gx)) * cell;
  const y = world.height(x, z);
  if (y < WATER_LEVEL + 0.9) return null;
  // Looked up a little to the side: at a border the two biomes' grass mixes in a band.
  const jx = x + (hash(gx * 0.7, gz * 1.3) - 0.5) * 2 * BLEND_RADIUS;
  const jz = z + (hash(gz * 1.9, gx * 0.3) - 0.5) * 2 * BLEND_RADIUS;
  const mixed = world.biome(jx, jz, y);
  if (hash(gx * 3.1, gz * 7.7) > GRASS_DENSITY[mixed]) return null;
  const here = world.biome(x, z, y);
  // Green grass does not walk into the desert: at its edge it dries to yellow.
  const look: GrassLook =
    here === 'desert' || mixed === 'desert' ? 'dry' : here === 'jungle' ? 'jungle' : 'green';
  if (world.roadDistance({ x, z }) < 2.3 || world.buildingAt({ x, z })) return null;
  const size = (0.45 + hash(gx, gz * 2.3) * 0.4) * scale;
  return {
    x,
    y,
    z,
    turn: hash(gx * 1.7, gz) * 6.3,
    size,
    height: size * (0.8 + hash(gz, gx * 5.1) * 0.6),
    shade: hash(gx * 9.3, gz * 1.1),
    look,
  };
}

/**
 * Calls `visit` for every tuft within the field's radius around `center`, in grid rows
 * `from`…`to`. `far` tells whether the tuft is beyond `field.near`. A world cell always
 * gets the same tuft, so the grass never moves when the field is laid out again.
 */
export function forEachTuft(
  world: World,
  field: GrassField,
  center: Vec2,
  bare: readonly Rect[],
  from: number,
  to: number,
  visit: (t: Tuft, far: boolean) => void,
  cache?: TuftCache,
) {
  const { cell, radius, near } = field;
  const rows = fieldRows(field);
  const ci = Math.round(center.x / cell);
  const cj = Math.round(center.z / cell);
  for (let i = Math.max(from, -rows); i <= Math.min(to, rows); i++) {
    // Only the cells of this row that can lie inside the circle.
    const edge = Math.max(0, Math.abs(i) - 1);
    const half = Math.min(rows, Math.ceil(Math.sqrt(Math.max(0, rows * rows - edge * edge))));
    for (let j = -half; j <= half; j++) {
      const gx = ci + i;
      const gz = cj + j;
      let t: Tuft | null | undefined;
      if (cache) {
        const key = cellKey(gx, gz);
        t = cache.get(key);
        if (t === undefined) {
          t = tuftAt(world, field, gx, gz);
          cache.set(key, t);
        }
      } else t = tuftAt(world, field, gx, gz);
      if (!t) continue;
      const d = Math.hypot(t.x - center.x, t.z - center.z);
      if (d > radius) continue;
      const { x, z } = t;
      if (bare.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)) continue;
      visit(t, d > near);
    }
  }
}

/** The most tufts one part of the field can hold (its area in cells), to size buffers. */
export function fieldCapacity(field: GrassField, part: 'near' | 'far'): number {
  const outer = (part === 'near' ? field.near : field.radius) + 2 * field.cell;
  const inner = part === 'near' ? 0 : Math.max(0, field.near - 2 * field.cell);
  return Math.ceil((Math.PI * (outer * outer - inner * inner)) / (field.cell * field.cell));
}
