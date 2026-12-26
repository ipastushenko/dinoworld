import { describe, expect, it } from 'vitest';

import { newDrop } from '@/components/screenDrops';

describe('raindrops on the screen', () => {
  it('sit only on the left and right edges, never over the middle', () => {
    for (let i = 0; i < 500; i++) {
      const d = newDrop(1280, 800);
      const fromEdge = Math.min(d.x, 1280 - d.x);
      expect(fromEdge).toBeLessThanOrEqual(1280 * 0.13);
      expect(d.r).toBeLessThanOrEqual(7);
      expect(d.wet).toBe(1);
      expect(d.slide).toBeGreaterThan(0);
    }
  });
});
