import { BufferAttribute, BufferGeometry, Color } from 'three';

import { CHUNK_SIZE, type ChunkData } from '@/game/world3d/chunk';
import { dist } from '@/game/world3d/geometry';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

export const TERRAIN_SEGMENTS = 32;

const BIOME_GRASS: Record<Biome, Color> = {
  forest: new Color('#5f9e3c'),
  pine: new Color('#4d7d38'),
  meadow: new Color('#8fc34e'),
  rocky: new Color('#8d8f7e'),
  lake: new Color('#c8b47c'),
  desert: new Color('#e0c080'),
  swamp: new Color('#5d6e3a'),
  jungle: new Color('#3f9a34'),
  snow: new Color('#eef3f6'),
  volcano: new Color('#4a403a'),
};
/** Glowing lava cracks on volcano ground (only to look at). */
const LAVA = new Color('#ff6a1a');
const DRY = new Color('#b4b45a');
const ROCK = new Color('#8b8a84');
const SAND = new Color('#d8c48a');
const MUD = new Color('#7d6b4a');
const ROAD = new Color('#c4a068');
const DIRT = new Color('#9b7b55');

function groundColor(world: World, x: number, z: number, y: number, slope: number): Color {
  // Near a border the neighbouring biome's colour shows through, more and more.
  const { biome, other, t } = world.biomeMix(x, z, y);
  const c = BIOME_GRASS[biome].clone().lerp(BIOME_GRASS[other], t);
  const patch = hash(Math.floor(x / 5), Math.floor(z / 5));
  if (biome === 'volcano') {
    // Glowing cracks, fewer towards the edge of the volcano land.
    if (patch > 0.84 + t * 0.3) c.lerp(LAVA, 0.85);
  } else if (biome !== 'snow' && biome !== 'desert') c.lerp(DRY, patch * 0.18);
  c.multiplyScalar(0.92 + hash(Math.floor(x), Math.floor(z)) * 0.1);
  if (slope > 0.55) c.lerp(ROCK, Math.min(1, (slope - 0.55) * 2.2));
  if (y < WATER_LEVEL + 1.2) c.lerp(SAND, Math.min(1, (WATER_LEVEL + 1.2 - y) / 0.8));
  if (y < WATER_LEVEL - 0.5) c.lerp(MUD, Math.min(1, (WATER_LEVEL - 0.5 - y) / 1.5));
  const road = world.roadDistance({ x, z });
  if (road < 2.6) c.lerp(ROAD, Math.min(1, (2.6 - road) / 1.2) * 0.9);
  const { home, dark } = world.landmarks;
  for (const city of [home, dark]) {
    const d = dist(city, { x, z });
    if (d < city.half * 1.7) c.lerp(DIRT, Math.min(0.55, (city.half * 1.7 - d) / 5));
  }
  for (const camp of world.landmarks.camps) {
    const d = dist(camp, { x, z });
    if (d < 8) c.lerp(DIRT, Math.min(0.7, (8 - d) / 4));
  }
  return c;
}

/**
 * Ground mesh of one chunk. Heights come from the world's height function on a grid that is
 * aligned for all chunks, and normals are computed from that same grid (one extra row on
 * every side), so neighbouring chunks meet without seams or lighting steps.
 */
export function terrainGeometry(world: World, chunk: ChunkData): BufferGeometry {
  const n = TERRAIN_SEGMENTS;
  const step = CHUNK_SIZE / n;
  const x0 = chunk.cx * CHUNK_SIZE;
  const z0 = chunk.cz * CHUNK_SIZE;
  const side = n + 3;
  const heights = new Float32Array(side * side);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      heights[j * side + i] = world.height(x0 + (i - 1) * step, z0 + (j - 1) * step);
    }
  }
  const h = (i: number, j: number) => heights[(j + 1) * side + (i + 1)] ?? 0;

  const verts = (n + 1) * (n + 1);
  const positions = new Float32Array(verts * 3);
  const normals = new Float32Array(verts * 3);
  const colors = new Float32Array(verts * 3);
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const k = (j * (n + 1) + i) * 3;
      const x = x0 + i * step;
      const z = z0 + j * step;
      const y = h(i, j);
      positions[k] = x;
      positions[k + 1] = y;
      positions[k + 2] = z;
      const dx = (h(i + 1, j) - h(i - 1, j)) / (2 * step);
      const dz = (h(i, j + 1) - h(i, j - 1)) / (2 * step);
      const len = Math.hypot(dx, 1, dz);
      normals[k] = -dx / len;
      normals[k + 1] = 1 / len;
      normals[k + 2] = -dz / len;
      const c = groundColor(world, x, z, y, Math.hypot(dx, dz));
      colors[k] = c.r;
      colors[k + 1] = c.g;
      colors[k + 2] = c.b;
    }
  }
  const indices = new Uint16Array(n * n * 6);
  let p = 0;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      const b = a + 1;
      const c = a + n + 1;
      const d = c + 1;
      indices.set([a, c, b, b, c, d], p);
      p += 6;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.setIndex(new BufferAttribute(indices, 1));
  g.computeBoundingSphere();
  return g;
}
