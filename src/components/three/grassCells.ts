import type { Rect, Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

/** How much grass each biome has, from 0 (none) to 1 (every cell). */
export const GRASS_DENSITY = { meadow: 1, forest: 0.7, pine: 0.35, rocky: 0.12, lake: 0 } as const;

/**
 * One ring of grass around the hero. Near the hero the grass is dense and small; further
 * away a second ring has bigger tufts on a coarser grid, so the grass reaches far without
 * costing much. Where two rings meet, one thins out while the other thickens.
 */
export interface GrassRing {
  /** Size of a grid cell in metres; each cell holds at most one tuft. */
  cell: number;
  /** Tufts grow from 0 at `fadeIn[0]` to full at `fadeIn[1]` metres from the centre. */
  fadeIn: readonly [number, number];
  /** And thin out again from full at `fadeOut[0]` to none at `fadeOut[1]` (the radius). */
  fadeOut: readonly [number, number];
  /** Size of the tufts. */
  scale: number;
  /** The ring is laid out again after the hero walks this far. */
  step: number;
  /** Cheap tufts (flat blades, no wind) for the far ring. */
  simple?: boolean;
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
}

const ramp = (d: number, [a, b]: readonly [number, number]) =>
  b <= a ? (d >= b ? 1 : 0) : Math.min(1, Math.max(0, (d - a) / (b - a)));

/** How full of grass the ring is at `d` metres from its centre (0…1). */
export function ringWeight(ring: GrassRing, d: number): number {
  return ramp(d, ring.fadeIn) * (1 - ramp(d, ring.fadeOut));
}

/** Grid rows of a ring, from the first to the last (inclusive). */
export const ringRows = (ring: GrassRing) => Math.ceil(ring.fadeOut[1] / ring.cell);

/**
 * Calls `visit` for every tuft of the ring around `center` in grid rows `from`…`to`.
 * A world cell always gets the same tuft, so the grass does not jump when the ring moves.
 */
export function forEachTuft(
  world: World,
  ring: GrassRing,
  center: Vec2,
  bare: readonly Rect[],
  from: number,
  to: number,
  visit: (t: Tuft) => void,
) {
  const { cell } = ring;
  const cells = ringRows(ring);
  const ci = Math.round(center.x / cell);
  const cj = Math.round(center.z / cell);
  // Different rings must not share a pattern, or their tufts would line up.
  const salt = cell * 13.7;
  for (let i = Math.max(from, -cells); i <= Math.min(to, cells); i++) {
    for (let j = -cells; j <= cells; j++) {
      const gx = ci + i;
      const gz = cj + j;
      const x = (gx + hash(gx + salt, gz)) * cell;
      const z = (gz + hash(gz, gx + salt)) * cell;
      const weight = ringWeight(ring, Math.hypot(x - center.x, z - center.z));
      if (weight <= 0) continue;
      const y = world.height(x, z);
      if (y < WATER_LEVEL + 0.9) continue;
      if (hash(gx * 3.1 + salt, gz * 7.7) > GRASS_DENSITY[world.biome(x, z, y)] * weight) continue;
      if (world.roadDistance({ x, z }) < 2.3 || world.buildingAt({ x, z })) continue;
      if (bare.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)) continue;
      const size = (0.45 + hash(gx, gz * 2.3 + salt) * 0.4) * ring.scale;
      visit({
        x,
        y,
        z,
        turn: hash(gx * 1.7, gz + salt) * 6.3,
        size,
        height: size * (0.8 + hash(gz, gx * 5.1 + salt) * 0.6),
        shade: hash(gx * 9.3 + salt, gz * 1.1),
      });
    }
  }
}

/** The most tufts a ring can hold (its area in cells), to size the buffers. */
export function ringCapacity(ring: GrassRing): number {
  const outer = ring.fadeOut[1] + ring.cell;
  const inner = Math.max(0, ring.fadeIn[0] - ring.cell);
  return Math.ceil((Math.PI * (outer * outer - inner * inner)) / (ring.cell * ring.cell));
}
