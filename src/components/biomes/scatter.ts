import { newGround, type Ground } from '@/components/jungle/jungleLayout';
import { hash2 } from '@/components/jungle/noise';

import type { Land } from './landKit';

/**
 * Where a biome's plants grow, laid out once in the worker: each kind on a jittered grid of its
 * own spacing, kept where its `chance` says (thick where the land's plants are thick, by the
 * water, on the glade's edge...). Large plants in the middle of a group, small ones at its edge
 * come from the chance itself. Deterministic: the same plants every time.
 */
export interface Scatter {
  name: string;
  /** Grid step, metres: about the distance between two plants where they are thickest. */
  spacing: number;
  /** 0..1 for a point: how likely a plant is there. `f` is the land's plant thickness. */
  chance: (x: number, z: number, g: Ground, f: number) => number;
  /** Size range (1 = as the shape is built). */
  size: readonly [number, number];
  /** How far out from the middle it grows (default: a little past the plot). */
  reach?: number;
  /** Steepest ground it stands on (1 - normal.y); default 0.35. */
  steep?: number;
  /** Lowest ground above the water; default 0.25 m. Below 0 it grows in the water (reeds). */
  above?: number;
  /** Floats on the water (duckweed, lilies): stands at the water level where it is deeper. */
  float?: boolean;
  /** A trunk one can't walk through and a crown giving shade (per size 1), metres. */
  solid?: { r: number; top: number; spread: number };
}

/** Numbers per plant: x, y, z, turn, size. */
export const STRIDE = 5;

const g = newGround();

function slope(land: Land, x: number, z: number): number {
  const dx = land.heightAt(x + 1, z) - land.heightAt(x - 1, z);
  const dz = land.heightAt(x, z + 1) - land.heightAt(x, z - 1);
  return 1 - 2 / Math.sqrt(dx * dx + dz * dz + 4);
}

export function scatter(
  land: Land,
  kinds: readonly Scatter[],
  seed = 11,
): Record<string, Float32Array> {
  const out: Record<string, Float32Array> = {};
  kinds.forEach((k, ki) => {
    const reach = k.reach ?? land.plot * 1.35;
    const n = Math.ceil((reach * 2) / k.spacing);
    const list: number[] = [];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const s = seed + ki * 131;
        const x = -reach + (i + 0.15 + 0.7 * hash2(i, j, s)) * k.spacing;
        const z = -reach + (j + 0.15 + 0.7 * hash2(i, j, s + 1)) * k.spacing;
        land.sample(x, z, g);
        if (g.h < (k.above ?? 0.25)) continue;
        const f = land.forestAt(x, z, g);
        if (hash2(i, j, s + 2) >= k.chance(x, z, g, f)) continue;
        if (slope(land, x, z) > (k.steep ?? 0.35)) continue;
        const size = k.size[0] + (k.size[1] - k.size[0]) * hash2(i, j, s + 3);
        list.push(
          x,
          k.float ? Math.max(g.h, 0.02) : g.h,
          z,
          hash2(i, j, s + 4) * Math.PI * 2,
          size,
        );
      }
    }
    out[k.name] = new Float32Array(list);
  });
  return out;
}
