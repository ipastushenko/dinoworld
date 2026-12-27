import { describe, expect, it } from 'vitest';

import { createRng } from '@/game/rng';
import { createTerrainNoise, type Biome } from '@/game/world3d/noise';

/**
 * How big the biomes are, measured the way a flight sees them: straight lines of 3 km in five
 * worlds, the ground looked at every 8 m; a run is a stretch of one biome along a line. A
 * river or a pond crossing a forest does not cut the forest in two (water is skipped for land
 * runs); lakes are counted on their own, only stretches of open water wider than a river
 * (40 m). Runs cut by a line's ends are not counted.
 */
function biomeRuns(seeds: readonly number[]): Record<string, number> {
  const sum = new Map<Biome, { metres: number; runs: number }>();
  const STEP = 8;
  const LENGTH = 3000;
  for (const seed of seeds) {
    const noise = createTerrainNoise(seed);
    const rng = createRng(seed ^ 0xb10e);
    for (let line = 0; line < 20; line++) {
      const r = 500 + rng.next() * 2500;
      const a = rng.next() * Math.PI * 2;
      const dir = rng.next() * Math.PI * 2;
      const x0 = Math.cos(a) * r;
      const z0 = Math.sin(a) * r;
      let current: Biome | null = null;
      let length = 0;
      let first = true;
      let water = 0;
      const lakeRuns: number[] = [];
      const add = (b: Biome, metres: number) => {
        const e = sum.get(b) ?? { metres: 0, runs: 0 };
        e.metres += metres;
        e.runs++;
        sum.set(b, e);
      };
      for (let s = 0; s <= LENGTH; s += STEP) {
        const x = x0 + Math.cos(dir) * s;
        const z = z0 + Math.sin(dir) * s;
        const b = noise.biome(x, z, noise.base(x, z));
        if (b === 'lake') {
          water += STEP;
          continue;
        }
        if (water > 0) {
          if (s - water > 0 && water >= 40) lakeRuns.push(water);
          water = 0;
        }
        if (b === current) {
          length += STEP;
          continue;
        }
        if (current && !first) add(current, length);
        if (current) first = false;
        current = b;
        length = STEP;
      }
      for (const w of lakeRuns) add('lake', w);
    }
  }
  const out: Record<string, number> = {};
  for (const [b, e] of sum) if (e.runs >= 5) out[b] = Math.round(e.metres / e.runs);
  return out;
}

/** Average stretch of each biome along a flight line before v12 (metres). */
const BEFORE: Record<string, number> = {
  pine: 105,
  rocky: 109,
  meadow: 86,
  desert: 123,
  volcano: 102,
  forest: 44,
  snow: 168,
  lake: 68,
  swamp: 43,
  jungle: 53,
};

describe('biome size', () => {
  it('measures how long one biome lasts along a flight', () => {
    const runs = biomeRuns([7919, 101, 2024, 5, 777]);
    console.log('biome runs (m):', JSON.stringify(runs));
    expect(Object.keys(runs).length).toBeGreaterThan(5);
    for (const [b, before] of Object.entries(BEFORE)) {
      const now = runs[b];
      if (now === undefined) continue;
      // Lakes: the big ones are three times as wide now, but small ponds in the dips of the
      // ground (as many as before) pull the average down.
      expect(now / before, b).toBeGreaterThan(b === 'lake' ? 1.4 : 1.6);
    }
  });
});
