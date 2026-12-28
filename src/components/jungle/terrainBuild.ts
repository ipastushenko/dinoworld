import { LAND, newGround, sample, WATER_Y, type Ground } from './jungleLayout';
import { smoothstep } from './noise';

/**
 * The land is drawn in square pieces ("nodes") of a quadtree: big and coarse far away, small and
 * fine near the eye. Every node has the same grid of GRID×GRID cells, so all nodes share one
 * index buffer, and a "skirt" hanging down along the edges hides cracks between neighbours of
 * different detail.
 */
export const GRID = 64;
/** The biggest node; the land is ROOTS×ROOTS of them. */
export const ROOT_SIZE = 512;
export const ROOTS = (LAND * 2) / ROOT_SIZE;
/** The smallest node (1 m cells). */
export const LEAF_SIZE = 64;

export interface NodeId {
  /** 0 = root (512 m), 3 = leaf (64 m). */
  level: number;
  ix: number;
  iz: number;
}

export const nodeSize = (level: number): number => ROOT_SIZE / 2 ** level;
export const nodeKey = (n: NodeId): string => `${n.level}:${n.ix}:${n.iz}`;
export const nodeMinX = (n: NodeId): number => -LAND + n.ix * nodeSize(n.level);
export const nodeMinZ = (n: NodeId): number => -LAND + n.iz * nodeSize(n.level);

/** What the worker sends back for a node; the arrays go over as transferables. */
export interface NodeData {
  key: string;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  minY: number;
  maxY: number;
}

const VERTS = (GRID + 1) * (GRID + 1);
const SKIRT = 4 * (GRID + 1);
export const NODE_VERTS = VERTS + SKIRT;

// Colours of the first look (stage 2 replaces them with baked ground textures).
type RGB = readonly [number, number, number];
const GRASS_A: RGB = [0.27, 0.46, 0.13];
const GRASS_B: RGB = [0.36, 0.52, 0.16];
const PATH_C: RGB = [0.5, 0.38, 0.24];
const WET: RGB = [0.24, 0.22, 0.14];
const SAND: RGB = [0.66, 0.6, 0.44];
const ROCK: RGB = [0.42, 0.36, 0.33];
const BED: RGB = [0.3, 0.32, 0.22];

function groundColor(g: Ground, slope: number, x: number, z: number, out: Float32Array, o: number) {
  const patch = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 2) * Math.cos(z * 0.06);
  let r = GRASS_A[0] + (GRASS_B[0] - GRASS_A[0]) * patch;
  let gg = GRASS_A[1] + (GRASS_B[1] - GRASS_A[1]) * patch;
  let b = GRASS_A[2] + (GRASS_B[2] - GRASS_A[2]) * patch;
  const mix = (c: RGB, t: number) => {
    r += (c[0] - r) * t;
    gg += (c[1] - gg) * t;
    b += (c[2] - b) * t;
  };
  mix(ROCK, Math.max(g.volcano, smoothstep(0.55, 0.9, slope)));
  mix(PATH_C, 1 - smoothstep(0.8, 1.9, g.path));
  mix(WET, (1 - smoothstep(0, 3, g.water)) * 0.85);
  mix(SAND, (1 - smoothstep(0.2, 0.6, g.h - WATER_Y)) * (1 - smoothstep(0, 1.5, g.water)) * 0.6);
  mix(BED, 1 - smoothstep(WATER_Y - 0.4, WATER_Y + 0.1, g.h));
  out[o] = r;
  out[o + 1] = gg;
  out[o + 2] = b;
}

/** Builds the vertices of one node: heights, normals and colours. */
export function buildNode(n: NodeId): NodeData {
  const size = nodeSize(n.level);
  const step = size / GRID;
  const x0 = nodeMinX(n);
  const z0 = nodeMinZ(n);
  // The land with one extra cell around (for normals that match the neighbours), sampled once.
  const W = GRID + 3;
  const hs = new Float64Array(W * W);
  const water = new Float32Array(W * W);
  const path = new Float32Array(W * W);
  const volcano = new Float32Array(W * W);
  const g = newGround();
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const c = j * W + i;
      sample(x0 + (i - 1) * step, z0 + (j - 1) * step, g);
      hs[c] = g.h;
      water[c] = g.water;
      path[c] = g.path;
      volcano[c] = g.volcano;
    }
  }
  const positions = new Float32Array(NODE_VERTS * 3);
  const normals = new Float32Array(NODE_VERTS * 3);
  const colors = new Float32Array(NODE_VERTS * 3);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let j = 0; j <= GRID; j++) {
    for (let i = 0; i <= GRID; i++) {
      const v = j * (GRID + 1) + i;
      const x = x0 + i * step;
      const z = z0 + j * step;
      const c = (j + 1) * W + (i + 1);
      const h = hs[c] ?? 0;
      const nx = (hs[c - 1] ?? 0) - (hs[c + 1] ?? 0);
      const nz = (hs[c - W] ?? 0) - (hs[c + W] ?? 0);
      const ny = 2 * step;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      const o = v * 3;
      positions[o] = x;
      positions[o + 1] = h;
      positions[o + 2] = z;
      normals[o] = nx / len;
      normals[o + 1] = ny / len;
      normals[o + 2] = nz / len;
      g.h = h;
      g.water = water[c] ?? 40;
      g.path = path[c] ?? 20;
      g.volcano = volcano[c] ?? 0;
      groundColor(g, 1 - ny / len, x, z, colors, o);
      if (h < minY) minY = h;
      if (h > maxY) maxY = h;
    }
  }
  // The skirt: the edge vertices again, dropped down.
  const drop = step * 2 + 1;
  let s = VERTS;
  const edge = (i: number, j: number) => {
    const v = j * (GRID + 1) + i;
    positions.set(positions.subarray(v * 3, v * 3 + 3), s * 3);
    positions[s * 3 + 1] = (positions[s * 3 + 1] ?? 0) - drop;
    normals.set(normals.subarray(v * 3, v * 3 + 3), s * 3);
    colors.set(colors.subarray(v * 3, v * 3 + 3), s * 3);
    s++;
  };
  for (let i = 0; i <= GRID; i++) edge(i, 0);
  for (let i = 0; i <= GRID; i++) edge(i, GRID);
  for (let j = 0; j <= GRID; j++) edge(0, j);
  for (let j = 0; j <= GRID; j++) edge(GRID, j);
  return { key: nodeKey(n), positions, normals, colors, minY: minY - drop, maxY };
}

/** The triangles of every node (the same for all), the skirt included. */
export function nodeIndices(): Uint16Array {
  const out: number[] = [];
  const at = (i: number, j: number) => j * (GRID + 1) + i;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i, j + 1);
      const d = at(i + 1, j + 1);
      // Alternate the diagonal so slopes look the same in every direction.
      if ((i + j) % 2 === 0) out.push(a, c, b, b, c, d);
      else out.push(a, c, d, a, d, b);
    }
  }
  // Skirt strips: top edge vertex and its dropped copy. Both sides are drawn (seen from outside).
  const strip = (base: number, top: (k: number) => number) => {
    for (let k = 0; k < GRID; k++) {
      const t0 = top(k);
      const t1 = top(k + 1);
      const s0 = base + k;
      const s1 = base + k + 1;
      out.push(t0, s0, t1, t1, s0, s1, t0, t1, s0, t1, s1, s0);
    }
  };
  strip(VERTS, (k) => at(k, 0));
  strip(VERTS + (GRID + 1), (k) => at(k, GRID));
  strip(VERTS + 2 * (GRID + 1), (k) => at(0, k));
  strip(VERTS + 3 * (GRID + 1), (k) => at(GRID, k));
  return new Uint16Array(out);
}

/**
 * Which nodes to draw for an eye at (x, y, z): split a node while the eye is nearer than
 * `detail` times its size. A larger `detail` means more fine land (better quality).
 */
export function selectNodes(
  x: number,
  y: number,
  z: number,
  detail: number,
  out: NodeId[],
): NodeId[] {
  out.length = 0;
  const visit = (level: number, ix: number, iz: number) => {
    const n = { level, ix, iz };
    const size = nodeSize(level);
    const x0 = nodeMinX(n);
    const z0 = nodeMinZ(n);
    const dx = Math.max(x0 - x, 0, x - (x0 + size));
    const dz = Math.max(z0 - z, 0, z - (z0 + size));
    // Height above the ground counts too: high in the air, the land under you is far.
    const dist = Math.hypot(dx, dz, Math.max(0, y - 20) * 0.7);
    if (size > LEAF_SIZE && dist < size * detail) {
      for (let k = 0; k < 4; k++) visit(level + 1, ix * 2 + (k & 1), iz * 2 + (k >> 1));
    } else {
      out.push(n);
    }
  };
  for (let iz = 0; iz < ROOTS; iz++) for (let ix = 0; ix < ROOTS; ix++) visit(0, ix, iz);
  return out;
}
