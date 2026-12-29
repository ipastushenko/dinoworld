import {
  CLEARING,
  distanceTo,
  forestAt,
  GIANT_TREE,
  heightAt,
  newGround,
  PATH,
  PATH_HALF,
  PLOT,
  POND,
  RIVER,
  RIVER_HALF,
  sample,
  STREAM,
  STREAM_HALF,
  TRAILS,
  WATER_Y,
  type Ground,
  type Polyline,
} from './jungleLayout';
import { fbm } from './noise';

/**
 * Where every plant grows, laid out once (in a worker) from the plot's description: trees
 * where the jungle is thick, palms along the water and round the clearing, and the undergrowth
 * in groups — big leaves near the trunks and the water, ferns round them, grass tufts by the
 * path and on the clearing. Large in the middle of a group, small at its edge; most of the
 * ground stays free. Deterministic: the same plants in the page and in the tests.
 */
export const KINDS = ['tree', 'palm', 'banana', 'ear', 'fern', 'treeFern', 'grass'] as const;
export type Kind = (typeof KINDS)[number];

/** Numbers per plant: x, y, z, turn (radians), size (1 = usual), height (trees, metres). */
export const STRIDE = 6;

export type PlantSet = Record<Kind, Float32Array>;

/** Tree sizes from height and size: trunk radius, crown width, crown middle above the foot. */
export const trunkRadius = (h: number, s: number): number => (0.26 + h * 0.012) * s;

/**
 * Three kinds of forest tree, told apart by the tree's own turn and height (so every part of
 * the scene agrees without storing it): 0 a round crown on a slightly bent trunk (half of the
 * big trees and all young ones), 1 a tall "umbrella" tree with a flat wide crown standing out
 * above the rest, 2 a tree on plank roots with a leaning trunk and a lopsided crown.
 */
export type TreeKind = 0 | 1 | 2;
export function treeKind(rot: number, h: number): TreeKind {
  if (h < 12.5) return 0;
  const k = (rot * 13.73) % 1;
  return k < 0.5 ? 0 : k < 0.75 ? 1 : 2;
}
const WIDTH: Record<TreeKind, number> = { 0: 1, 1: 1.45, 2: 1.12 };
const MID: Record<TreeKind, number> = { 0: 0.68, 1: 0.86, 2: 0.66 };
export const crownWidth = (h: number, s: number, kind: TreeKind = 0): number =>
  (6 + h * 0.4) * s * WIDTH[kind];
export const crownMid = (h: number, kind: TreeKind = 0): number => h * MID[kind];

/** How much ground a plant covers (radius, metres at size 1), for the "free ground" rule. */
export const FOOTPRINT: Record<Kind, number> = {
  tree: 0.6,
  palm: 0.35,
  banana: 1.5,
  ear: 1.1,
  fern: 0.8,
  treeFern: 1.1,
  grass: 0.3,
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const g = newGround();

/** Steepness at a point (0 flat, 1 a wall). */
function slope(x: number, z: number): number {
  const dx = heightAt(x + 1, z) - heightAt(x - 1, z);
  const dz = heightAt(x, z + 1) - heightAt(x, z - 1);
  const n = 1 / Math.sqrt(dx * dx + dz * dz + 4);
  return 1 - 2 * n;
}

/** Can a plant stand here? Dry, off the path, not too steep, inside the plot. */
export function canGrow(x: number, z: number, out: Ground, pathGap = 0.6, waterGap = 0.4): boolean {
  if (Math.abs(x) > PLOT || Math.abs(z) > PLOT) return false;
  sample(x, z, out);
  if (out.h < WATER_Y + 0.3 || out.water < waterGap) return false;
  if (out.path < PATH_HALF + pathGap) return false;
  const gx = x - GIANT_TREE.x;
  const gz = z - GIANT_TREE.z;
  if (gx * gx + gz * gz < 7 * 7) return false;
  for (const t of TRAILS) if (distanceTo(t.line, x, z, t.half) < t.half) return false;
  return slope(x, z) < 0.45;
}

class Out {
  private readonly lists: Record<Kind, number[]> = {
    tree: [],
    palm: [],
    banana: [],
    ear: [],
    fern: [],
    treeFern: [],
    grass: [],
  };

  add(kind: Kind, x: number, z: number, yaw: number, size: number, height = 0): void {
    this.lists[kind].push(x, heightAt(x, z) - 0.05, z, yaw, size, height);
  }

  done(): PlantSet {
    const out = {} as PlantSet;
    for (const k of KINDS) out[k] = new Float32Array(this.lists[k]);
    return out;
  }
}

/** A group of undergrowth round a point: big leaves near, ferns round them, some grass. */
function group(
  out: Out,
  r: () => number,
  cx: number,
  cz: number,
  near: number,
  wet: boolean,
  rich: number,
) {
  const big = 1 + Math.floor(r() * 2.5 * rich);
  for (let i = 0; i < big; i++) {
    const a = r() * Math.PI * 2;
    const d = near + r() * 1.6;
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (!canGrow(x, z, g, 1.4, 0.6)) continue;
    const kind: Kind = wet || r() < 0.4 ? 'ear' : 'banana';
    out.add(kind, x, z, r() * 6.28, 0.8 + r() * 0.5);
  }
  const ferns = 1 + Math.floor(r() * 4 * rich);
  for (let i = 0; i < ferns; i++) {
    const a = r() * Math.PI * 2;
    const d = near + 1.8 + r() * 2.2;
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (!canGrow(x, z, g, 0.8)) continue;
    out.add('fern', x, z, r() * 6.28, 0.7 + r() * 0.6);
  }
  if (r() < 0.25 * rich) {
    const a = r() * Math.PI * 2;
    const d = near + 3 + r() * 2.5;
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (canGrow(x, z, g, 2)) out.add('treeFern', x, z, r() * 6.28, 0.8 + r() * 0.5);
  }
}

/** Points along a line, on both sides, `side` metres off it, about every `step` metres. */
function alongLine(
  line: Polyline,
  step: number,
  f: (x: number, z: number, nx: number, nz: number) => void,
) {
  let carry = 0;
  for (let i = 0; i < line.xs.length - 1; i++) {
    const ax = line.xs[i] ?? 0;
    const az = line.zs[i] ?? 0;
    const bx = (line.xs[i + 1] ?? 0) - ax;
    const bz = (line.zs[i + 1] ?? 0) - az;
    const len = Math.sqrt(bx * bx + bz * bz);
    if (!len) continue;
    carry += len;
    if (carry < step) continue;
    carry = 0;
    f(ax, az, -bz / len, bx / len);
  }
}

/** A canopy tree: the umbrella kind stands a third taller than the rest. */
function bigTree(out: Out, x: number, z: number, rot: number, size: number, h: number) {
  out.add('tree', x, z, rot, size, treeKind(rot, h) === 1 ? h * 1.3 : h);
}

export function placePlants(seed = 7): PlantSet {
  const out = new Out();
  const r = rng(seed);

  // Trees on a jittered grid, kept where the jungle is thick; undergrowth round many of them.
  const STEP = 8.5;
  for (let gz = -PLOT; gz < PLOT; gz += STEP) {
    for (let gx = -PLOT; gx < PLOT; gx += STEP) {
      const x = gx + (r() - 0.5) * STEP * 0.85;
      const z = gz + (r() - 0.5) * STEP * 0.85;
      if (!canGrow(x, z, g, 2.5, 2)) continue;
      const f = forestAt(x, z, g);
      // Not an even park: thickets and thinner glades, a few tens of metres across.
      const clump = 1 + 0.55 * fbm(x / 55, z / 55, 2, 77);
      if (r() > (f * 1.1 - 0.08) * clump) continue;
      // A third are young trees of the lower layer; the rest make the canopy.
      if (r() < 0.3) {
        out.add('tree', x, z, r() * 6.28, 0.55 + r() * 0.25, 8 + r() * 4);
      } else {
        bigTree(out, x, z, r() * 6.28, 0.8 + r() * 0.35 + f * 0.2, 13 + f * 6 + r() * 5);
      }
      // Thicker undergrowth near the middle, where one walks; thinner farther out.
      const middle = 1 - Math.min(1, Math.sqrt(x * x + z * z) / 380);
      if (r() < 0.45 + f * 0.25 + middle * 0.4) {
        group(out, r, x, z, 1.6, false, 0.8 + f * 0.5 + middle * 0.9);
      }
    }
  }

  // A lower layer of crowns between the big trees, where the jungle is thick: it closes the
  // gaps above one's head (the green gloom under the canopy).
  for (let gz = -PLOT + STEP / 2; gz < PLOT; gz += STEP) {
    for (let gx = -PLOT + STEP / 2; gx < PLOT; gx += STEP) {
      const x = gx + (r() - 0.5) * STEP * 0.7;
      const z = gz + (r() - 0.5) * STEP * 0.7;
      if (!canGrow(x, z, g, 2.5, 2)) continue;
      const f = forestAt(x, z, g);
      if (r() > f * 1.1 - 0.25) continue;
      out.add('tree', x, z, r() * 6.28, 0.62 + r() * 0.25, 9 + r() * 4);
    }
  }

  // Beyond the plot, to the land's edge: a sparser forest, seen only from afar (silhouettes in
  // the haze, so the world has no visible end).
  const OUTER = 13;
  for (let gz = -880; gz < 880; gz += OUTER) {
    for (let gx = -880; gx < 880; gx += OUTER) {
      if (Math.abs(gx) < PLOT - OUTER && Math.abs(gz) < PLOT - OUTER) continue;
      const x = gx + (r() - 0.5) * OUTER * 0.8;
      const z = gz + (r() - 0.5) * OUTER * 0.8;
      if (Math.abs(x) <= PLOT && Math.abs(z) <= PLOT) continue;
      sample(x, z, g);
      if (g.h < WATER_Y + 0.5 || g.water < 3) continue;
      const f = forestAt(x, z, g);
      if (r() > f * 1.15) continue;
      bigTree(out, x, z, r() * 6.28, 1 + r() * 0.4 + f * 0.2, 14 + f * 6 + r() * 5);
    }
  }

  // Palms along the river and the stream, round the pond and the clearing.
  alongLine(RIVER, 16, (x, z, nx, nz) => {
    for (const s of [-1, 1]) {
      if (r() > 0.55) continue;
      const d = RIVER_HALF + 3 + r() * 6;
      const px = x + nx * d * s;
      const pz = z + nz * d * s;
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const qx = px + (r() - 0.5) * 5;
        const qz = pz + (r() - 0.5) * 5;
        if (canGrow(qx, qz, g, 2, 1)) out.add('palm', qx, qz, r() * 6.28, 0.8 + r() * 0.45);
      }
      if (r() < 0.5) group(out, r, px, pz, 2, true, 0.8);
    }
  });
  alongLine(STREAM, 7, (x, z, nx, nz) => {
    for (const s of [-1, 1]) {
      const d = STREAM_HALF + 1.8 + r() * 2;
      const px = x + nx * d * s;
      const pz = z + nz * d * s;
      if (r() < 0.3 && canGrow(px, pz, g, 2, 1)) {
        out.add('palm', px, pz, r() * 6.28, 0.75 + r() * 0.4);
      } else if (r() < 0.75) {
        group(out, r, px, pz, 0.5, true, 0.9);
      }
    }
  });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4;
    const d = POND.r + 4 + r() * 3;
    const x = POND.x + Math.cos(a) * d;
    const z = POND.z + Math.sin(a) * d;
    if (i % 3 === 0 && canGrow(x, z, g, 2, 1)) out.add('palm', x, z, r() * 6.28, 0.9 + r() * 0.3);
    else group(out, r, x, z, 0.5, true, 1);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + r() * 0.3;
    const d = CLEARING.r + 1.5 + r() * 3;
    const x = CLEARING.x + Math.cos(a) * d;
    const z = CLEARING.z + Math.sin(a) * d;
    if (i % 2 === 0 && canGrow(x, z, g, 2, 1)) out.add('palm', x, z, r() * 6.28, 0.85 + r() * 0.35);
    group(out, r, x, z, 1.5, false, 1);
  }

  // Round the giant tree: big leaves and ferns between its roots.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + r() * 0.3;
    const d = 8 + r() * 3;
    group(out, r, GIANT_TREE.x + Math.cos(a) * d, GIANT_TREE.z + Math.sin(a) * d, 0.5, false, 1);
  }

  // By the path: ferns and grass tufts in small groups, now on one side, now on the other.
  alongLine(PATH, 4, (x, z, nx, nz) => {
    if (r() > 0.6) return;
    const s = r() < 0.5 ? -1 : 1;
    const d = PATH_HALF + 0.9 + r() * 1.2;
    const px = x + nx * d * s;
    const pz = z + nz * d * s;
    const tufts = 2 + Math.floor(r() * 3);
    for (let k = 0; k < tufts; k++) {
      const qx = px + (r() - 0.5) * 1.6;
      const qz = pz + (r() - 0.5) * 1.6;
      if (canGrow(qx, qz, g, 0.3)) out.add('grass', qx, qz, r() * 6.28, 0.7 + r() * 0.6);
    }
    if (r() < 0.4) {
      const qx = px + nx * s * 1.2;
      const qz = pz + nz * s * 1.2;
      if (canGrow(qx, qz, g, 1)) out.add('fern', qx, qz, r() * 6.28, 0.6 + r() * 0.4);
    }
  });

  // Grass tufts on the clearing, in little patches.
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * CLEARING.r * 0.95;
    const px = CLEARING.x + Math.cos(a) * d;
    const pz = CLEARING.z + Math.sin(a) * d;
    const tufts = 3 + Math.floor(r() * 4);
    for (let k = 0; k < tufts; k++) {
      const qx = px + (r() - 0.5) * 2;
      const qz = pz + (r() - 0.5) * 2;
      if (canGrow(qx, qz, g, 0.3)) out.add('grass', qx, qz, r() * 6.28, 0.7 + r() * 0.6);
    }
  }
  return out.done();
}
