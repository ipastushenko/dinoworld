import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';
import { actionFor } from '@/game/simActions';
import { createLandmarks } from '@/game/world3d/landmarks';
import { createTerrainNoise } from '@/game/world3d/noise';
import {
  coneLift,
  CRATER_R,
  ERUPT_EVERY,
  ERUPT_FOR,
  eruption,
  VOLCANO_AWAY,
  VOLCANO_R,
} from '@/game/world3d/volcanoes';

const SEEDS = [7919, 42, 101, 2024, 1, 2, 3, 4, 5, 6];
const MAP = 2200;

describe('volcano mountains', () => {
  it('every world has a volcano within the map, far from towns, the farm and camps', () => {
    for (const seed of SEEDS) {
      const noise = createTerrainNoise(seed);
      const lm = createLandmarks(seed);
      const all = noise.volcanoes(0, 0, MAP).filter((v) => Math.hypot(v.x, v.z) < MAP);
      expect(all.length, `seed ${seed}`).toBeGreaterThan(0);
      for (const v of all) {
        for (const p of [lm.home, lm.farm, lm.dark, ...lm.camps])
          expect(Math.hypot(v.x - p.x, v.z - p.z)).toBeGreaterThan(VOLCANO_AWAY);
        expect(noise.biome(v.x, v.z, noise.base(v.x, v.z))).toBe('volcano');
        for (const o of all)
          if (o !== v) expect(Math.hypot(o.x - v.x, o.z - v.z)).toBeGreaterThan(500);
      }
    }
  });

  it('the cone rises smoothly to a rim with a bowl inside', () => {
    expect(coneLift(VOLCANO_R)).toBe(0);
    expect(coneLift(VOLCANO_R + 50)).toBe(0);
    expect(coneLift(CRATER_R)).toBeGreaterThan(coneLift(0) + 10);
    expect(coneLift(CRATER_R)).toBeGreaterThan(coneLift(CRATER_R + 30));
    for (let d = 0; d < VOLCANO_R + 10; d += 0.5) {
      const step = Math.abs(coneLift(d + 0.5) - coneLift(d));
      expect(Number.isFinite(coneLift(d))).toBe(true);
      expect(step).toBeLessThan(1);
    }
  });

  it('the land around a volcano has no holes and stands above the water', () => {
    const noise = createTerrainNoise(7919);
    const [v] = noise.volcanoes(0, 0, MAP);
    expect(v).toBeDefined();
    if (!v) return;
    for (let a = 0; a < Math.PI * 2; a += 0.3)
      for (let d = 0; d < VOLCANO_R; d += 10) {
        const h = noise.base(v.x + Math.cos(a) * d, v.z + Math.sin(a) * d);
        expect(Number.isFinite(h)).toBe(true);
      }
    expect(noise.base(v.x + CRATER_R, v.z)).toBeGreaterThan(40);
  });

  it('eruptions follow the world clock and volcanoes do not all erupt at once', () => {
    const a = { id: 123, x: 0, z: 0 };
    const b = { id: 98765, x: 0, z: 0 };
    let on = 0;
    let both = 0;
    for (let t = 0; t < ERUPT_EVERY * 10; t += 1) {
      expect(eruption(a, t)).toBe(eruption(a, t + ERUPT_EVERY));
      if (eruption(a, t) > 0) on++;
      if (eruption(a, t) > 0 && eruption(b, t) > 0) both++;
    }
    expect(on).toBeGreaterThan(ERUPT_FOR * 9);
    expect(both).toBeLessThan(on);
  });

  it("the first eruption seen gives a message and Mira's note, only once", () => {
    const g0 = newGame(7919);
    const g1 = gameReducer(g0, actionFor({ type: 'volcano' }));
    expect(g1.volcanoSeen).toBe(true);
    expect(g1.message?.key).toBe('msg.volcano.awake');
    const g2 = gameReducer({ ...g1, message: null }, actionFor({ type: 'volcano' }));
    expect(g2.message).toBeNull();
  });
});
