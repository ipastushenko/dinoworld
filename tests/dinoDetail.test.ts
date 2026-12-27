import { describe, expect, it } from 'vitest';

import { dinoGeometry, skinOf } from '@/components/three/dinoShapes';
import { EVERY_SPECIES } from '@/game/species';

const count = (g: ReturnType<typeof dinoGeometry>) =>
  g.body.getAttribute('position').count +
  g.legs.reduce((n, l) => n + l.geometry.getAttribute('position').count, 0) +
  g.wings.reduce((n, w) => n + w.geometry.getAttribute('position').count, 0);

describe('detailed dinosaurs up close', () => {
  it('every species has a detailed model: finite, with the same legs and wings, not too heavy', () => {
    let slowest = 0;
    for (const s of EVERY_SPECIES) {
      const simple = dinoGeometry(s, 'normal');
      const t0 = performance.now();
      const fine = dinoGeometry(s, 'normal', undefined, true);
      slowest = Math.max(slowest, performance.now() - t0);
      expect(fine.legs.length, s).toBe(simple.legs.length);
      expect(fine.wings.length, s).toBe(simple.wings.length);
      const pos = fine.body.getAttribute('position').array;
      expect(pos.every((v) => Number.isFinite(v))).toBe(true);
      // Rounder and with small parts: more corners, but within a budget.
      expect(count(fine), s).toBeGreaterThan(count(simple));
      expect(count(fine), s).toBeLessThan(60_000);
    }
    console.log('slowest detailed build, ms', slowest.toFixed(1));
  }, 60_000);

  it('many species wear a pattern on the skin', () => {
    const patterned = EVERY_SPECIES.filter((s) => skinOf(s) !== 'plain');
    expect(patterned.length).toBeGreaterThan(EVERY_SPECIES.length / 2);
    expect(new Set(patterned.map(skinOf)).size).toBe(3);
  });

  it('meat-eaters show teeth up close (ivory corners in the head)', () => {
    const ivory = (g: ReturnType<typeof dinoGeometry>) => {
      const c = g.body.getAttribute('color');
      let n = 0;
      for (let i = 0; i < c.count; i++)
        if (c.getX(i) > 0.85 && c.getY(i) > 0.8 && c.getZ(i) > 0.65) n++;
      return n;
    };
    expect(ivory(dinoGeometry('trex', 'normal', undefined, true))).toBeGreaterThan(
      ivory(dinoGeometry('trex', 'normal')),
    );
  });
});
