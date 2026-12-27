import { describe, expect, it } from 'vitest';

import { CHUNK_SIZE } from '@/game/world3d/chunk';
import {
  CACHE_AHEAD,
  CACHE_KEEP,
  CLOSE_DISTANCE,
  CLOSE_KEEP,
  DETAIL_DISTANCE,
  distToChunk,
  hiddenAt,
  sameSlots,
  streamReady,
  streamStep,
  VIEW_DISTANCE,
  wantedChunks,
  type ChunkSlot,
} from '@/game/world3d/streaming';

/** Steps until everything wanted is built (and the hidden ring ahead too). */
function settle(loaded: ChunkSlot[], at: { x: number; z: number }, budget = 2) {
  let l = loaded;
  for (let i = 0; i < 500; i++) {
    const next = streamStep(l, wantedChunks(at), budget, at);
    if (sameSlots(next, l)) return next;
    l = next;
  }
  return l;
}

describe('chunk streaming', () => {
  it('wants the chunks in view (shown) and a ring beyond (hidden), nearest first', () => {
    const hero = { x: 10, z: 20 };
    const wanted = wantedChunks(hero);
    expect(wanted[0]).toMatchObject({ cx: 0, cz: 0, lod: 0, shown: true });
    expect(wanted.filter((s) => s.shown).length).toBeGreaterThan(30);
    for (const s of wanted) {
      const d = distToChunk(hero, s.cx, s.cz);
      expect(d).toBeLessThanOrEqual(VIEW_DISTANCE + CACHE_AHEAD);
      expect(s.shown).toBe(d <= VIEW_DISTANCE);
      expect(s.lod).toBe(d <= DETAIL_DISTANCE ? 0 : 1);
    }
    const ds = wanted.map((s) => s.d);
    expect(ds).toEqual([...ds].sort((a, b) => a - b));
  });

  it('small things come out to where the fog hides them', () => {
    // exp2 fog: at that distance a tenth of the thing is left.
    for (const density of [0.0065, 0.0085, 0.012]) {
      const d = hiddenAt(density);
      expect(Math.exp(-((d * density) ** 2))).toBeCloseTo(0.1, 5);
    }
    expect(hiddenAt(0.0065)).toBeGreaterThan(230);
    const wanted = wantedChunks({ x: 0, z: 0 }, 280, hiddenAt(0.0065));
    expect(wanted.filter((s) => s.lod === 0).length).toBeGreaterThan(30);
  });

  it('builds a few chunks per step; what is left behind is hidden, not dropped', () => {
    const at = { x: 0, z: 0 };
    expect(streamStep([], wantedChunks(at), 2, at)).toHaveLength(2);
    const loaded = settle([], at);
    expect(streamReady(loaded, wantedChunks(at))).toBe(true);
    // Walk a chunk east: every chunk now in view was built already (the ring ahead)...
    const there = { x: CHUNK_SIZE, z: 0 };
    const keys = new Set(loaded.map((s) => s.key));
    expect(wantedChunks(there).every((w) => !w.shown || keys.has(w.key))).toBe(true);
    // ...and the chunks behind are hidden, not dropped.
    const next = settle(loaded, there);
    const behind = next.filter((s) => !s.shown);
    expect(behind.some((s) => distToChunk(there, s.cx, s.cz) > VIEW_DISTANCE + CACHE_AHEAD)).toBe(
      true,
    );
    expect(next.every((s) => distToChunk(there, s.cx, s.cz) <= VIEW_DISTANCE + CACHE_KEEP)).toBe(
      true,
    );
    // Back home: everything is still there.
    const kept = new Set(next.map((s) => s.key));
    expect(wantedChunks(at).every((w) => !w.shown || kept.has(w.key))).toBe(true);
  });

  it('a big jump still loads the nearest chunk first, and drops the far ones', () => {
    const at = { x: 5000, z: 5000 };
    const next = streamStep(settle([], { x: 0, z: 0 }), wantedChunks(at), 1, at);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ cx: Math.floor(5000 / CHUNK_SIZE), lod: 0, shown: true });
  });

  it('small things stay a little past where they come (no flicker at the edge)', () => {
    const at = { x: 0, z: 0 };
    const loaded = settle([], at);
    const near = loaded.filter((s) => s.lod === 0);
    const step = { x: DETAIL_DISTANCE / 4, z: 0 };
    const next = streamStep(loaded, wantedChunks(step), 2, step);
    for (const s of near) {
      const n = next.find((x) => x.key === s.key);
      if (n && distToChunk(step, s.cx, s.cz) <= DETAIL_DISTANCE + 16) expect(n.lod).toBe(0);
    }
  });

  it('the tiniest things (trails, food, flowers) only close by, kept a little farther', () => {
    const at = { x: 0, z: 0 };
    const loaded = settle([], at);
    for (const s of loaded) {
      const d = distToChunk(at, s.cx, s.cz);
      expect(s.close).toBe(s.shown && d <= CLOSE_DISTANCE);
      if (s.close) expect(s.lod).toBe(0);
    }
    const step = { x: CLOSE_KEEP / 2, z: 0 };
    const next = streamStep(loaded, wantedChunks(step), 2, step);
    for (const s of loaded.filter((x) => x.close)) {
      const n = next.find((x) => x.key === s.key);
      if (n && distToChunk(step, s.cx, s.cz) <= CLOSE_DISTANCE + CLOSE_KEEP)
        expect(n.close).toBe(true);
    }
  });
});
