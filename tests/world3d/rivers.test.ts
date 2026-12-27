import { describe, expect, it } from 'vitest';

import { FARM_HALF_MAX } from '@/game/world3d/landmarks';
import { createTerrainNoise, WATER_LEVEL } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const SEEDS = [7919, 101, 2024];
const STEP = 4;
const R = 600;

/** River water cells (4 m) around home, and the size of the biggest connected river. */
function riverCells(seed: number) {
  const world = createWorld(seed);
  const noise = createTerrainNoise(seed);
  const n = (2 * R) / STEP;
  const cells = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = -R + i * STEP;
      const z = -R + j * STEP;
      const r = noise.river(x, z);
      if (r && r.d < r.half && world.height(x, z) < WATER_LEVEL) cells[j * n + i] = 1;
    }
  // The longest river: the widest stretch of one connected group of river cells.
  let longest = 0;
  const seen = new Uint8Array(n * n);
  for (let start = 0; start < n * n; start++) {
    if (!cells[start] || seen[start]) continue;
    const stack = [start];
    seen[start] = 1;
    let minI = n;
    let maxI = 0;
    let minJ = n;
    let maxJ = 0;
    while (stack.length > 0) {
      const c = stack.pop() ?? 0;
      const i = c % n;
      const j = Math.floor(c / n);
      minI = Math.min(minI, i);
      maxI = Math.max(maxI, i);
      minJ = Math.min(minJ, j);
      maxJ = Math.max(maxJ, j);
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ] as const) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const k = nj * n + ni;
        if (cells[k] && !seen[k]) {
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    longest = Math.max(longest, Math.hypot(maxI - minI, maxJ - minJ) * STEP);
  }
  const count = cells.reduce((a, b) => a + b, 0);
  return { world, noise, count, longest };
}

describe('rivers', () => {
  for (const seed of SEEDS) {
    it(`world ${seed}: long winding rivers near home, dry home, farm, town and camps`, () => {
      const { world, noise, count, longest } = riverCells(seed);
      expect(count).toBeGreaterThan(400);
      expect(longest).toBeGreaterThan(300);
      const lm = world.landmarks;
      const dry = [
        { p: lm.home, r: lm.home.half * 1.6 + 8 },
        { p: lm.farm, r: FARM_HALF_MAX * 1.45 },
        { p: lm.dark, r: lm.dark.half * 1.6 + 4 },
        ...lm.camps.map((c) => ({ p: c, r: 9 })),
      ];
      for (const { p, r } of dry) {
        expect(world.height(p.x, p.z)).toBeGreaterThan(WATER_LEVEL + 1);
        for (let a = 0; a < 16; a++) {
          const x = p.x + Math.cos((a / 16) * Math.PI * 2) * r;
          const z = p.z + Math.sin((a / 16) * Math.PI * 2) * r;
          const river = noise.river(x, z);
          expect(river === null || river.k < 0.05).toBe(true);
        }
      }
    });

    it(`world ${seed}: roads keep above the water, with bridges over rivers`, () => {
      const world = createWorld(seed);
      for (const road of world.landmarks.roads) {
        for (let i = 1; i < road.length; i++) {
          const a = road[i - 1];
          const b = road[i];
          if (!a || !b) continue;
          for (let t = 0; t <= 1; t += 0.1) {
            const x = a.x + (b.x - a.x) * t;
            const z = a.z + (b.z - a.z) * t;
            expect(world.height(x, z)).toBeGreaterThan(WATER_LEVEL + 0.5);
          }
        }
      }
      const noise = createTerrainNoise(seed);
      for (const bridge of world.bridges()) {
        expect(bridge.length).toBeGreaterThan(1);
        expect(bridge.length).toBeLessThan(60);
        // A river runs under it.
        let wet = false;
        for (let d = -bridge.length / 2; d <= bridge.length / 2; d += 1) {
          const x = bridge.x + Math.sin(bridge.angle) * d;
          const z = bridge.z + Math.cos(bridge.angle) * d;
          if (noise.base(x, z) < WATER_LEVEL) wet = true;
        }
        expect(wet).toBe(true);
      }
    });
  }

  it('some roads cross rivers on a bridge', () => {
    const total = SEEDS.reduce((n, s) => n + createWorld(s).bridges().length, 0);
    expect(total).toBeGreaterThan(0);
  });

  it('reeds and stones grow along the river banks', () => {
    const world = createWorld(2024);
    const noise = createTerrainNoise(2024);
    let reeds = 0;
    let stones = 0;
    for (let cx = -6; cx <= 6; cx++)
      for (let cz = -6; cz <= 6; cz++)
        for (const d of world.chunk(cx, cz).decor) {
          const r = noise.river(d.x, d.z);
          if (!r) continue;
          if (d.kind === 'reed') reeds++;
          if (d.kind === 'boulders') stones++;
        }
    expect(reeds).toBeGreaterThan(30);
    expect(stones).toBeGreaterThan(5);
  }, 30_000);
});
