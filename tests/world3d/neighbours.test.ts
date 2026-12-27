import { describe, expect, it } from 'vitest';

import type { Species } from '@/game/types';
import { createWorld } from '@/game/world3d/world';

import { chunksAround } from './helpers';

describe('neighbours of the dinosaurs in the wild', () => {
  it('each of them lives somewhere in a world', () => {
    const found = new Set<Species>();
    for (const seed of [7919, 101]) {
      const world = createWorld(seed);
      // The rare cold and far kinds live past the exotic edge (EXOTIC_FULL, 1280 m since v12).
      for (const c of chunksAround(world, 20)) for (const d of c.dinoSpots) found.add(d.species);
    }
    for (const s of [
      'deinosuchus',
      'archelon',
      'repenomamus',
      'koolasuchus',
      'beelzebufo',
      'estesia',
    ] as const) {
      expect(found.has(s), s).toBe(true);
    }
  }, 120_000);
});
