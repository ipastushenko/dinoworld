import { describe, expect, it } from 'vitest';

import { CHUNK_SIZE } from '@/game/world3d/chunk';
import {
  distToChunk,
  sameSlots,
  streamStep,
  VIEW_DISTANCE,
  wantedChunks,
} from '@/game/world3d/streaming';

describe('chunk streaming', () => {
  it('wants every chunk within the view distance, nearest first, full detail only close by', () => {
    const hero = { x: 10, z: 20 };
    const wanted = wantedChunks(hero);
    expect(wanted[0]).toMatchObject({ cx: 0, cz: 0, lod: 0 });
    expect(wanted.filter((s) => s.lod === 0)).toHaveLength(9);
    expect(wanted.length).toBeGreaterThan(30);
    for (const s of wanted)
      expect(distToChunk(hero, s.cx, s.cz)).toBeLessThanOrEqual(VIEW_DISTANCE);
    const ds = wanted.map((s) => distToChunk(hero, s.cx, s.cz));
    expect(ds).toEqual([...ds].sort((a, b) => a - b));
  });

  it('loads a few chunks per step and unloads far ones at once', () => {
    const at = { x: 0, z: 0 };
    let loaded = streamStep([], wantedChunks(at), 2);
    expect(loaded).toHaveLength(2);
    while (!sameSlots(loaded, wantedChunks(at))) loaded = streamStep(loaded, wantedChunks(at), 2);
    // Walk 3 chunks east: chunks behind are dropped, a few new ones arrive.
    const there = { x: CHUNK_SIZE * 3, z: 0 };
    const next = streamStep(loaded, wantedChunks(there), 2);
    expect(next.every((s) => distToChunk(there, s.cx, s.cz) <= VIEW_DISTANCE)).toBe(true);
    const added = next.filter((s) => !loaded.some((l) => l.key === s.key));
    expect(added).toHaveLength(2);
  });

  it('a big jump still loads the nearest chunk first', () => {
    const next = streamStep(wantedChunks({ x: 0, z: 0 }), wantedChunks({ x: 5000, z: 5000 }), 1);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ cx: Math.floor(5000 / CHUNK_SIZE), lod: 0 });
  });
});
