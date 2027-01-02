import { DEPTH_RANGE } from '@/components/jungle/maskBuild';
import { NODE_VERTS } from '@/components/jungle/terrainBuild';
import { dist } from '@/game/world3d/geometry';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { GRID, landKey, landMinX, landMinZ, landSize, type LandId } from './landNodes';

/**
 * One piece of the game's land, built in the land worker from the game's own world (the same
 * heights the hero walks on): its vertices, and for the ground shader at every vertex the maps
 * the jungle keeps in textures — R path, G wet bank, B rock, A forest floor — and how much of
 * each biome is there (the colours of neighbouring biomes mix at their borders). Where the land
 * dips under the water, the piece's water too: the same grid at the water's level, with the
 * depth at each vertex.
 */

/** The biomes in the order of the weights (and of the palettes' rows). */
export const BIOME_ORDER: readonly Biome[] = [
  'forest',
  'pine',
  'meadow',
  'rocky',
  'lake',
  'desert',
  'swamp',
  'jungle',
  'snow',
  'volcano',
];
const BIOME_INDEX = new Map(BIOME_ORDER.map((b, i) => [b, i]));

/** How much leaf litter lies under the plants of each biome (the forest floor). */
const FOREST: Record<Biome, number> = {
  forest: 0.65,
  pine: 0.7,
  meadow: 0.08,
  rocky: 0.12,
  lake: 0.15,
  desert: 0,
  swamp: 0.45,
  jungle: 0.85,
  snow: 0.2,
  volcano: 0.15,
};

/** Half the width of a road's trodden earth, metres. */
const ROAD_HALF = 2.4;

export interface LandData {
  key: string;
  positions: Float32Array;
  normals: Float32Array;
  /** 4 bytes a vertex: path, bank, rock, forest. */
  mask: Uint8Array;
  /** 12 bytes a vertex: the biomes' weights, BIOME_ORDER (three vec4 attributes). */
  biome: Uint8Array;
  minY: number;
  maxY: number;
  /** The water over the dipped parts, if any. */
  water: { positions: Float32Array; depth: Uint8Array; index: Uint16Array } | null;
}

const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));

export function buildLand(world: World, n: LandId): LandData {
  const size = landSize(n.level);
  const step = size / GRID;
  const x0 = landMinX(n);
  const z0 = landMinZ(n);
  const W = GRID + 3;
  const hs = new Float64Array(W * W);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      hs[j * W + i] = world.height(x0 + (i - 1) * step, z0 + (j - 1) * step);
    }
  }
  const positions = new Float32Array(NODE_VERTS * 3);
  const normals = new Float32Array(NODE_VERTS * 3);
  const mask = new Uint8Array(NODE_VERTS * 4);
  const biome = new Uint8Array(NODE_VERTS * 12);
  const { home, dark, camps } = world.landmarks;
  let minY = Infinity;
  let maxY = -Infinity;
  let wet = false;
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
      if (h < minY) minY = h;
      if (h > maxY) maxY = h;
      if (h < WATER_LEVEL + 0.05) wet = true;

      // The biomes here (and the neighbour's share near a border).
      const mix = world.biomeMix(x, z, h);
      const a = BIOME_INDEX.get(mix.biome) ?? 0;
      const b = BIOME_INDEX.get(mix.other) ?? a;
      biome[v * 12 + a] = byte(1 - mix.t);
      biome[v * 12 + b] = (biome[v * 12 + b] ?? 0) + byte(mix.t);

      // The path: roads, and the trodden ground of the towns and the poachers' camps.
      const p = { x, z };
      let path = 1 - world.roadDistance(p) / (ROAD_HALF * 2);
      for (const city of [home, dark]) {
        const d = dist(city, p);
        if (d < city.half * 1.7)
          path = Math.max(path, 0.55 * Math.min(1, (city.half * 1.7 - d) / 6));
      }
      for (const camp of camps) {
        const d = dist(camp, p);
        if (d < 9) path = Math.max(path, 0.62 * Math.min(1, (9 - d) / 4));
      }
      // The bank: how near the water's edge (the land rises about a metre in three).
      const shore = Math.max(0, (h - WATER_LEVEL) * 3);
      const bank = 1 - shore / 5;
      const volcano = mix.biome === 'volcano' ? 1 - mix.t : mix.other === 'volcano' ? mix.t : 0;
      const forest = FOREST[mix.biome] * (1 - mix.t) + FOREST[mix.other] * mix.t;
      mask[v * 4] = byte(path);
      mask[v * 4 + 1] = byte(bank);
      mask[v * 4 + 2] = byte(volcano * 0.7);
      mask[v * 4 + 3] = byte(forest);
    }
  }
  // The skirt: the edge vertices again, dropped down (with their maps).
  const VERTS = (GRID + 1) * (GRID + 1);
  const drop = step * 2 + 1;
  let s = VERTS;
  const edge = (i: number, j: number) => {
    const v = j * (GRID + 1) + i;
    positions.set(positions.subarray(v * 3, v * 3 + 3), s * 3);
    positions[s * 3 + 1] = (positions[s * 3 + 1] ?? 0) - drop;
    normals.set(normals.subarray(v * 3, v * 3 + 3), s * 3);
    mask.set(mask.subarray(v * 4, v * 4 + 4), s * 4);
    biome.set(biome.subarray(v * 12, v * 12 + 12), s * 12);
    s++;
  };
  for (let i = 0; i <= GRID; i++) edge(i, 0);
  for (let i = 0; i <= GRID; i++) edge(i, GRID);
  for (let j = 0; j <= GRID; j++) edge(0, j);
  for (let j = 0; j <= GRID; j++) edge(GRID, j);

  return {
    key: landKey(n),
    positions,
    normals,
    mask,
    biome,
    minY: minY - drop,
    maxY,
    water: wet ? buildWater(positions) : null,
  };
}

/** The water over the piece: cells with a corner under the water, at the water's level. */
function buildWater(land: Float32Array): LandData['water'] {
  const verts = (GRID + 1) * (GRID + 1);
  const positions = new Float32Array(verts * 3);
  const depth = new Uint8Array(verts);
  for (let v = 0; v < verts; v++) {
    positions[v * 3] = land[v * 3] ?? 0;
    positions[v * 3 + 1] = WATER_LEVEL;
    positions[v * 3 + 2] = land[v * 3 + 2] ?? 0;
    depth[v] = byte((WATER_LEVEL - (land[v * 3 + 1] ?? 0)) / DEPTH_RANGE);
  }
  const index: number[] = [];
  const at = (i: number, j: number) => j * (GRID + 1) + i;
  const under = (v: number) => (land[v * 3 + 1] ?? 0) < WATER_LEVEL + 0.05;
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i, j + 1);
      const d = at(i + 1, j + 1);
      if (!under(a) && !under(b) && !under(c) && !under(d)) continue;
      index.push(a, c, b, b, c, d);
    }
  }
  return { positions, depth, index: new Uint16Array(index) };
}
