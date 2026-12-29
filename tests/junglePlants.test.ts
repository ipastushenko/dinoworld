import { describe, expect, it } from 'vitest';

import {
  distanceTo,
  heightAt,
  PATH,
  PATH_HALF,
  TRAILS,
  WATER_Y,
} from '@/components/jungle/jungleLayout';
import { FOOTPRINT, KINDS, placePlants, STRIDE } from '@/components/jungle/placement';

describe('jungle plants', { timeout: 20_000 }, () => {
  const t0 = performance.now();
  const plants = placePlants();
  const ms = performance.now() - t0;

  it('are laid out quickly, in sensible numbers', () => {
    const counts = Object.fromEntries(KINDS.map((k) => [k, plants[k].length / STRIDE]));
    console.log('plants', JSON.stringify(counts), `${ms.toFixed(0)} ms`);
    expect(counts.tree).toBeGreaterThan(2000);
    expect(counts.tree).toBeLessThan(32000);
    expect(counts.palm).toBeGreaterThan(60);
    expect(counts.grass).toBeGreaterThan(100);
  });

  it('never stand in the water or on the path', () => {
    for (const k of KINDS) {
      const a = plants[k];
      for (let i = 0; i < a.length; i += STRIDE) {
        const x = a[i]!;
        const z = a[i + 2]!;
        expect(heightAt(x, z)).toBeGreaterThan(WATER_Y + 0.2);
        expect(distanceTo(PATH, x, z, 10)).toBeGreaterThan(PATH_HALF);
      }
    }
  });

  it("leave the dinosaurs' trails open", () => {
    for (const k of KINDS) {
      const a = plants[k];
      for (let i = 0; i < a.length; i += STRIDE) {
        for (const t of TRAILS) {
          expect(distanceTo(t.line, a[i]!, a[i + 2]!, t.half + 1)).toBeGreaterThanOrEqual(t.half);
        }
      }
    }
  });

  it('leave at least 70% of the ground free (the centre, 120×120 m)', () => {
    const N = 240;
    const cell = 0.5;
    const taken = new Uint8Array(N * N);
    for (const k of KINDS) {
      const a = plants[k];
      for (let i = 0; i < a.length; i += STRIDE) {
        const rad = FOOTPRINT[k] * a[i + 4]!;
        const cx = (a[i]! + 60) / cell;
        const cz = (a[i + 2]! + 60) / cell;
        const rr = rad / cell;
        for (let z = Math.floor(cz - rr); z <= cz + rr; z++) {
          for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
            if (x < 0 || z < 0 || x >= N || z >= N) continue;
            if ((x - cx) ** 2 + (z - cz) ** 2 <= rr * rr) taken[z * N + x] = 1;
          }
        }
      }
    }
    const share = taken.reduce((s, v) => s + v, 0) / (N * N);
    console.log('ground taken', share.toFixed(3));
    expect(share).toBeLessThan(0.3);
  });
});
