import { hash2 } from '@/components/jungle/noise';
import { CHUNK_SIZE, type ChunkData } from '@/game/world3d/chunk';
import { dist, type Circle } from '@/game/world3d/geometry';
import { FARM_HALF_MAX } from '@/game/world3d/landmarks';
import { toLocal, underHill } from '@/game/world3d/mines';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { PLANS, thickness, type CoverSpec, type Pick, type PlantGround } from './plantPlan';

/**
 * The plants of one chunk of the game's land, laid out in the land worker (see plantPlan.ts):
 * numbers per plant x, y, z, turn, size, in one array per kind. `cover` is the thick ground
 * cover, asked for only near the hero; the rest (trees, rocks, bushes, biome marks) farther.
 */
export const STRIDE = 5;

export interface PlantData {
  key: string;
  cx: number;
  cz: number;
  cover: boolean;
  sets: Record<string, Float32Array>;
  minY: number;
  maxY: number;
}

/** Half the width of a road's trodden earth, metres (as the ground's). */
export const ROAD_HALF = 2.4;

/** How far from trodden earth (roads, the towns, the poachers' camps): 0 on it. */
export function pathDistance(world: World, x: number, z: number): number {
  const p = { x, z };
  let d = Math.max(0, world.roadDistance(p) - ROAD_HALF + 1.4);
  const { home, dark, camps } = world.landmarks;
  for (const city of [home, dark]) d = Math.min(d, Math.max(0, dist(city, p) - city.half * 1.7));
  for (const camp of camps) d = Math.min(d, Math.max(0, dist(camp, p) - 9));
  return Math.min(20, d);
}

/** A number 0..1 from a position (stable: the same plant every time). */
const rand = (x: number, z: number, salt: number) =>
  hash2(Math.floor(x * 8.31), Math.floor(z * 7.77), salt);

class Sets {
  readonly lists = new Map<string, number[]>();
  minY = Infinity;
  maxY = -Infinity;

  add(name: string, x: number, y: number, z: number, rot: number, size: number): void {
    let l = this.lists.get(name);
    if (!l) {
      l = [];
      this.lists.set(name, l);
    }
    l.push(x, y, z, rot, size);
    if (y < this.minY) this.minY = y;
    if (y > this.maxY) this.maxY = y;
  }

  pick(p: Pick, x: number, y: number, z: number, roll: number, scale = 1): void {
    const size = (p.size[0] + (p.size[1] - p.size[0]) * roll) * scale;
    this.add(p.name, x, y, z, rand(x, z, 3) * Math.PI * 2, size);
  }

  done(key: string, cx: number, cz: number, cover: boolean): PlantData {
    const sets: Record<string, Float32Array> = {};
    for (const [k, l] of this.lists) sets[k] = new Float32Array(l);
    const minY = Number.isFinite(this.minY) ? this.minY : 0;
    const maxY = Number.isFinite(this.maxY) ? this.maxY : 0;
    return { key, cx, cz, cover, sets, minY, maxY };
  }
}

export const plantKey = (cx: number, cz: number, cover: boolean) =>
  `${cover ? 'c' : 'p'}${cx},${cz}`;

/** The chunk's trees, rocks, bushes and biome marks in the new kinds. */
export function buildPlants(world: World, cx: number, cz: number): PlantData {
  const chunk = world.chunk(cx, cz);
  const out = new Sets();
  for (const t of chunk.trees) {
    const plan = PLANS[t.biome].trees;
    const list = plan[t.kind] ?? plan.leafy;
    const p = list[Math.floor(rand(t.x, t.z, 1) * list.length)] ?? plan.leafy[0];
    if (!p) continue;
    // A bigger tree of the rules (a wider trunk) is a little bigger here too.
    out.pick(p, t.x, t.y - 0.1, t.z, rand(t.x, t.z, 2), 0.85 + 0.15 * Math.min(2, t.scale));
  }
  for (const r of chunk.rocks) {
    // The rock's circle in the rules is about the stone's own half-width.
    out.add(PLANS[r.biome].rock.name, r.x, r.y - 0.15, r.z, rand(r.x, r.z, 3) * 6.283, r.r * 1.25);
  }
  for (const b of chunk.bushes) {
    const h = world.height(b.x, b.z);
    if (h < WATER_LEVEL + 0.2) continue;
    const p = PLANS[world.biome(b.x, b.z, h)].bush;
    if (rand(b.x, b.z, 5) > (p.keep ?? 1)) continue;
    out.pick(p, b.x, h - 0.05, b.z, rand(b.x, b.z, 4));
  }
  for (const d of chunk.decor) {
    const h = world.height(d.x, d.z);
    const p = PLANS[world.biome(d.x, d.z, h)].decor[d.kind];
    if (!p) continue;
    out.add(p.name, d.x, h - 0.05, d.z, d.rot, ((p.size[0] + p.size[1]) / 2) * d.s);
  }
  return out.done(plantKey(cx, cz, false), cx, cz, false);
}

function slope(world: World, x: number, z: number): number {
  const dx = world.height(x + 1, z) - world.height(x - 1, z);
  const dz = world.height(x, z + 1) - world.height(x, z - 1);
  return 1 - 2 / Math.sqrt(dx * dx + dz * dz + 4);
}

const g: PlantGround = { h: 0, path: 20, f: 0.5 };

/**
 * The chunk's ground cover: for every place that reaches into the chunk, each of its cover kinds
 * on a jittered grid of its own step, fixed to the world (so chunks meet without seams). Near a
 * border a point belongs to one place or the other by a stable roll against the mix.
 */
export function buildCover(world: World, cx: number, cz: number): PlantData {
  const chunk = world.chunk(cx, cz);
  const out = new Sets();
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const here = new Set<Biome>();
  for (let j = 0; j <= 4; j++) {
    for (let i = 0; i <= 4; i++) {
      const m = world.biomeMix(x0 + (i / 4) * CHUNK_SIZE, z0 + (j / 4) * CHUNK_SIZE);
      here.add(m.biome);
      if (m.t > 0) here.add(m.other);
    }
  }
  // The big forms' feet too (pillars, crags, the great oak's trunk).
  const solids = world
    .wonders(x0 + CHUNK_SIZE / 2, z0 + CHUNK_SIZE / 2, CHUNK_SIZE)
    .flatMap((w) => w.solids);
  for (const biome of here) {
    PLANS[biome].cover.forEach((spec, k) => {
      strew(world, chunk, solids, out, biome, spec, k, x0, z0);
    });
  }
  return out.done(plantKey(cx, cz, true), cx, cz, true);
}

function strew(
  world: World,
  chunk: ChunkData,
  solids: readonly Circle[],
  out: Sets,
  biome: Biome,
  spec: CoverSpec,
  k: number,
  x0: number,
  z0: number,
): void {
  const s = spec.spacing;
  const salt = 17 + k * 131 + biome.length * 7;
  const i0 = Math.ceil(x0 / s);
  const j0 = Math.ceil(z0 / s);
  const i1 = Math.ceil((x0 + CHUNK_SIZE) / s);
  const j1 = Math.ceil((z0 + CHUNK_SIZE) / s);
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const x = (i + 0.15 + 0.7 * hash2(i, j, salt)) * s;
      const z = (j + 0.15 + 0.7 * hash2(i, j, salt + 1)) * s;
      const roll = hash2(i, j, salt + 2);
      if (roll > 0.9) continue;
      const h = world.height(x, z);
      const m = world.biomeMix(x, z, h);
      const at = hash2(i, j, salt + 5) < m.t ? m.other : m.biome;
      if (at !== biome) continue;
      const over = h - WATER_LEVEL;
      if (over < (spec.above ?? 0.25)) continue;
      g.h = over;
      g.path = pathDistance(world, x, z);
      g.f = thickness(x, z);
      if (roll >= spec.chance(x, z, g)) continue;
      if (inside(chunk, x, z) || taken(world, x, z)) continue;
      if (solids.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r)) continue;
      if (slope(world, x, z) > (spec.steep ?? 0.35)) continue;
      const size = spec.size[0] + (spec.size[1] - spec.size[0]) * hash2(i, j, salt + 3);
      const y = spec.float ? Math.max(h, WATER_LEVEL + 0.02) : h;
      out.add(spec.name, x, y, z, hash2(i, j, salt + 4) * Math.PI * 2, size);
    }
  }
}

/** The farm (its pens and barns grow), the museum and the mines keep their own ground. */
function taken(world: World, x: number, z: number): boolean {
  const mine = world.mineAt({ x, z });
  if (mine) {
    const l = toLocal(mine, { x, z });
    // Under the hill (the tunnel's floor), and the rails out of its mouth.
    if (underHill(l, 1.5) || (l.z < 9.6 && l.z > -1 && Math.abs(l.x) < 2.4)) return true;
  }
  const { farm, museum } = world.landmarks;
  if (Math.abs(x - farm.x) < FARM_HALF_MAX + 2 && Math.abs(z - farm.z) < FARM_HALF_MAX + 2)
    return true;
  const r = museum.rect;
  return x > r.minX - 3 && x < r.maxX + 3 && z > r.minZ - 3 && z < r.maxZ + 3;
}

/** Under a building, a crate or any solid thing of the rules. */
function inside(chunk: ChunkData, x: number, z: number): boolean {
  for (const r of chunk.solidRects) {
    if (x > r.minX - 0.5 && x < r.maxX + 0.5 && z > r.minZ - 0.5 && z < r.maxZ + 0.5) return true;
  }
  for (const c of chunk.solidCircles) {
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < c.r * c.r) return true;
  }
  return false;
}
