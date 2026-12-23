import { chunkKey, chunkOf, CHUNK_SIZE } from '@/game/world3d/chunk';
import type { Vec2 } from '@/game/world3d/geometry';

/** How far (in metres) chunks are shown. */
export const VIEW_DISTANCE = 210;
/** Chunks this many chunks away (or closer) get full detail: grass, flowers, pickups. */
export const NEAR_RING = 1;

export interface ChunkSlot {
  key: string;
  cx: number;
  cz: number;
  /** 0 = full detail, 1 = far (no small things). */
  lod: 0 | 1;
}

/** Distance from a point to the nearest point of a chunk's square. */
export function distToChunk(p: Vec2, cx: number, cz: number): number {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const dx = Math.max(x0 - p.x, 0, p.x - (x0 + CHUNK_SIZE));
  const dz = Math.max(z0 - p.z, 0, p.z - (z0 + CHUNK_SIZE));
  return Math.hypot(dx, dz);
}

/** All chunks that should be shown around the hero, nearest first. */
export function wantedChunks(p: Vec2, viewDistance = VIEW_DISTANCE): ChunkSlot[] {
  const hx = chunkOf(p.x);
  const hz = chunkOf(p.z);
  const reach = Math.ceil(viewDistance / CHUNK_SIZE);
  const out: (ChunkSlot & { d: number })[] = [];
  for (let cx = hx - reach; cx <= hx + reach; cx++) {
    for (let cz = hz - reach; cz <= hz + reach; cz++) {
      const d = distToChunk(p, cx, cz);
      if (d > viewDistance) continue;
      const ring = Math.max(Math.abs(cx - hx), Math.abs(cz - hz));
      out.push({ key: chunkKey(cx, cz), cx, cz, lod: ring <= NEAR_RING ? 0 : 1, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.map(({ key, cx, cz, lod }) => ({ key, cx, cz, lod }));
}

/**
 * Moves the loaded set towards the wanted set: unloads at once what is not wanted any more,
 * changes detail levels, and loads at most `budget` new chunks (nearest first), so a frame
 * never has to build too much.
 */
export function streamStep(
  loaded: readonly ChunkSlot[],
  wanted: readonly ChunkSlot[],
  budget: number,
): ChunkSlot[] {
  const have = new Map(loaded.map((s) => [s.key, s]));
  const out: ChunkSlot[] = [];
  let added = 0;
  for (const w of wanted) {
    if (have.has(w.key)) out.push(w);
    else if (added < budget) {
      out.push(w);
      added++;
    }
  }
  return out;
}

export const sameSlots = (a: readonly ChunkSlot[], b: readonly ChunkSlot[]) =>
  a.length === b.length && a.every((s, i) => b[i]?.key === s.key && b[i].lod === s.lod);
