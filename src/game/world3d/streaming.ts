import { chunkKey, chunkOf, CHUNK_SIZE } from '@/game/world3d/chunk';
import type { Vec2 } from '@/game/world3d/geometry';

/** How far (in metres) chunks are shown. */
export const VIEW_DISTANCE = 210;
/** Small things (flowers, decor, pickups) come this far out when no level says otherwise. */
export const DETAIL_DISTANCE = 96;
/** Chunks are built ahead, hidden, this far beyond the view: walking on finds them ready. */
export const CACHE_AHEAD = CHUNK_SIZE;
/** A chunk left behind stays built (hidden) up to this far beyond the view. */
export const CACHE_KEEP = CHUNK_SIZE * 2;
/** Small things go away only this far beyond where they come (no flicker at the edge). */
export const DETAIL_KEEP = CHUNK_SIZE / 2;
/**
 * The tiniest things (footprint trails, food, flowers) only this close: past it they are a few pixels
 * and cost a draw call each. Kept a little farther once there (no flicker).
 */
export const CLOSE_DISTANCE = 56;
export const CLOSE_KEEP = CHUNK_SIZE / 2;
/** The most chunks kept at once: past it the farthest hidden ones go first. */
export const CACHE_LIMIT = 260;

/**
 * Where the fog hides 90% of a thing (fog exp2: what is left is e^-(d·density)²): small
 * things come and change only beyond it, so nothing is seen to appear.
 */
export const hiddenAt = (fogDensity: number) => Math.sqrt(Math.log(10)) / fogDensity;

export interface ChunkSlot {
  key: string;
  cx: number;
  cz: number;
  /** 0 = full detail, 1 = far (no small things). */
  lod: 0 | 1;
  /** Seen now; a hidden chunk is built ahead or kept for coming back. */
  shown: boolean;
  /** Distance from the hero to the chunk's nearest point. */
  d: number;
  /** Close enough to keep its small things once it has them. */
  keepDetail: boolean;
  /** Close enough for the tiniest things (see CLOSE_DISTANCE). */
  close: boolean;
}

/** Distance from a point to the nearest point of a chunk's square. */
export function distToChunk(p: Vec2, cx: number, cz: number): number {
  const x0 = cx * CHUNK_SIZE;
  const z0 = cz * CHUNK_SIZE;
  const dx = Math.max(x0 - p.x, 0, p.x - (x0 + CHUNK_SIZE));
  const dz = Math.max(z0 - p.z, 0, p.z - (z0 + CHUNK_SIZE));
  return Math.hypot(dx, dz);
}

/**
 * The chunks around the hero, nearest first: the ones in view (shown), then a ring beyond it
 * built ahead and hidden. Small things only within `detail`.
 */
export function wantedChunks(
  p: Vec2,
  viewDistance = VIEW_DISTANCE,
  detail = DETAIL_DISTANCE,
): ChunkSlot[] {
  const hx = chunkOf(p.x);
  const hz = chunkOf(p.z);
  const far = viewDistance + CACHE_AHEAD;
  const reach = Math.ceil(far / CHUNK_SIZE);
  const out: ChunkSlot[] = [];
  for (let cx = hx - reach; cx <= hx + reach; cx++) {
    for (let cz = hz - reach; cz <= hz + reach; cz++) {
      const d = distToChunk(p, cx, cz);
      if (d > far) continue;
      out.push({
        key: chunkKey(cx, cz),
        cx,
        cz,
        lod: d <= detail ? 0 : 1,
        shown: d <= viewDistance,
        d,
        keepDetail: d <= detail + DETAIL_KEEP,
        close: d <= CLOSE_DISTANCE,
      });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}

/**
 * Moves the loaded set towards the wanted set. At most `budget` chunks are built (or given
 * their small things) per step, nearest first, so a frame never has to build too much.
 * Chunks no longer wanted are hidden, not dropped, while they are near (`at`, `view`):
 * turning back finds them ready.
 */
export function streamStep(
  loaded: readonly ChunkSlot[],
  wanted: readonly ChunkSlot[],
  budget: number,
  at?: Vec2,
  view = VIEW_DISTANCE,
): ChunkSlot[] {
  const have = new Map(loaded.map((s) => [s.key, s]));
  const out: ChunkSlot[] = [];
  const wantedKeys = new Set<string>();
  let work = 0;
  for (const w of wanted) {
    wantedKeys.add(w.key);
    const had = have.get(w.key);
    if (had) {
      let lod = w.lod;
      // Small things stay a little beyond where they come; new ones count as work.
      if (had.lod === 0 && lod === 1 && w.keepDetail) lod = 0;
      if (had.lod === 1 && lod === 0) {
        if (work < budget) work++;
        else lod = 1;
      }
      const close = lod === 0 && (w.close || (had.close && w.d <= CLOSE_DISTANCE + CLOSE_KEEP));
      out.push(lod === w.lod && close === w.close ? w : { ...w, lod, close });
    } else if (work < budget) {
      out.push(w.lod === 0 ? w : { ...w, close: false });
      work++;
    }
  }
  if (at) {
    const kept: ChunkSlot[] = [];
    for (const l of loaded) {
      if (wantedKeys.has(l.key)) continue;
      const d = distToChunk(at, l.cx, l.cz);
      if (d <= view + CACHE_KEEP)
        kept.push({ ...l, shown: false, d, keepDetail: false, lod: 1, close: false });
    }
    kept.sort((a, b) => a.d - b.d);
    out.push(...kept.slice(0, Math.max(0, CACHE_LIMIT - out.length)));
  }
  return out;
}

/** Everything in view is built with the detail it should have. */
export function streamReady(loaded: readonly ChunkSlot[], wanted: readonly ChunkSlot[]): boolean {
  const have = new Map(loaded.map((s) => [s.key, s]));
  return wanted.every((w) => {
    const h = have.get(w.key);
    return !w.shown || (h !== undefined && h.shown && h.lod <= w.lod);
  });
}

export const sameSlots = (a: readonly ChunkSlot[], b: readonly ChunkSlot[]) =>
  a.length === b.length &&
  a.every(
    (s, i) =>
      b[i]?.key === s.key && b[i].lod === s.lod && b[i].shown === s.shown && b[i].close === s.close,
  );
