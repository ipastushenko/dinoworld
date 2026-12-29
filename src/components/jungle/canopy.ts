import { GIANT_TREE, heightAt } from './jungleLayout';
import { fbm, hash2 } from './noise';
import { crownMid, crownWidth, STRIDE, treeKind } from './placement';

/**
 * The crowns seen from above, baked once in the worker (1 m a texel over the middle ±512 m):
 * R — how much of the sky the leaves cover (with holes: sun flecks), G — the height of the
 * leaf layer (metres / CANOPY_SCALE). The shaders follow a ray to the sun through it: under
 * the crowns the sun is mostly blocked (green gloom), in the holes it falls in spots.
 * Also picks where light shafts come through (holes with crowns all round).
 */
export const CANOPY = { x0: -512, z0: -512, size: 1024, res: 1024 } as const;
export const CANOPY_SCALE = 96;

export interface CanopyData {
  data: Uint8Array;
  /** Per shaft: x, z, top (leaf layer), ground. */
  shafts: Float32Array;
}

export function buildCanopy(trees: Float32Array): CanopyData {
  const { x0, z0, size, res } = CANOPY;
  const cell = size / res;
  const cover = new Float32Array(res * res);
  const top = new Float32Array(res * res);
  // The leaf layer's height reaches well past each crown, so that a long (evening) shadow
  // lying next to a tree still knows how high the leaves above are.
  const disc = (x: number, z: number, r: number, layer: number) => {
    const reach = r * 1.8 + 4;
    const i0 = Math.max(0, Math.floor((x - reach - x0) / cell));
    const i1 = Math.min(res - 1, Math.floor((x + reach - x0) / cell));
    const j0 = Math.max(0, Math.floor((z - reach - z0) / cell));
    const j1 = Math.min(res - 1, Math.floor((z + reach - z0) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) * cell;
        const pz = z0 + (j + 0.5) * cell;
        const dist = Math.sqrt((px - x) ** 2 + (pz - z) ** 2);
        if (dist >= reach) continue;
        const k = j * res + i;
        if (layer > (top[k] ?? 0)) top[k] = layer;
        const d = dist / r;
        if (d >= 1) continue;
        const c = Math.min(1, (1 - d) * 4);
        if (c > (cover[k] ?? 0)) cover[k] = c;
      }
    }
  };
  for (let i = 0; i < trees.length; i += STRIDE) {
    const x = trees[i] ?? 0;
    const z = trees[i + 2] ?? 0;
    if (Math.abs(x - x0 - size / 2) > size / 2 + 15 || Math.abs(z - z0 - size / 2) > size / 2 + 15)
      continue;
    const h = trees[i + 5] ?? 20;
    const kind = treeKind(trees[i + 3] ?? 0, h);
    const w = crownWidth(h, trees[i + 4] ?? 1, kind);
    disc(x, z, w * 0.56, (trees[i + 1] ?? 0) + crownMid(h, kind));
  }
  disc(GIANT_TREE.x, GIANT_TREE.z, 22, heightAt(GIANT_TREE.x, GIANT_TREE.z) + 40);

  // Holes in the leaves: the sun comes through in spots.
  const data = new Uint8Array(res * res * 4);
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const k = j * res + i;
      const px = x0 + (i + 0.5) * cell;
      const pz = z0 + (j + 0.5) * cell;
      let c = cover[k] ?? 0;
      if (c > 0) {
        const n = fbm(px / 2.6, pz / 2.6, 3, 77);
        c *= 1 - smooth(0.64, 0.74, n);
      }
      cover[k] = c;
      data[k * 4] = Math.round(c * 255);
      data[k * 4 + 1] = Math.round(Math.min(1, (top[k] ?? 0) / CANOPY_SCALE) * 255);
      data[k * 4 + 3] = 255;
    }
  }

  // Shafts: holes under the canopy with leaves all round, near the middle.
  const shafts: number[] = [];
  const R = 6;
  for (let j = R; j < res - R; j += 3) {
    for (let i = R; i < res - R; i += 3) {
      const px = x0 + (i + 0.5) * cell;
      const pz = z0 + (j + 0.5) * cell;
      if (px * px + pz * pz > 170 * 170) continue;
      const k = j * res + i;
      if ((cover[k] ?? 1) > 0.2 || (top[k] ?? 0) <= 0) continue;
      let sum = 0;
      let n = 0;
      for (let dj = -R; dj <= R; dj += 2) {
        for (let di = -R; di <= R; di += 2) {
          sum += cover[(j + dj) * res + i + di] ?? 0;
          n++;
        }
      }
      if (sum / n < 0.6 || hash2(i, j, 5) > 0.5) continue;
      // Only under ordinary crowns: a shaft from high up shows against the open sky.
      const ground = heightAt(px, pz);
      if ((top[k] ?? 0) - ground > 24) continue;
      shafts.push(px, pz, top[k] ?? 0, ground);
    }
  }
  return { data, shafts: new Float32Array(shafts) };
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
