import { describe, expect, it } from 'vitest';

import { mistAt } from '../src/components/three/mist';

describe('morning mist', () => {
  it('lies thick at dawn and is gone by noon and at night', () => {
    expect(mistAt(6)).toBe(1);
    expect(mistAt(12)).toBe(0);
    // The game starts at eight: by then it is thin, and gone by nine.
    expect(mistAt(8)).toBeLessThanOrEqual(0.5);
    expect(mistAt(9)).toBe(0);
    expect(mistAt(23)).toBe(0);
    expect(mistAt(2)).toBe(0);
  });

  it('rises and melts smoothly', () => {
    for (let h = 0; h < 24; h += 0.05) {
      const step = Math.abs(mistAt(h + 0.05) - mistAt(h));
      expect(step).toBeLessThan(0.05);
      expect(mistAt(h)).toBeGreaterThanOrEqual(0);
      expect(mistAt(h)).toBeLessThanOrEqual(1);
    }
  });
});
