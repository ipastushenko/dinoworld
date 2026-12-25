import { describe, expect, it } from 'vitest';

import type { Biome } from '@/game/world3d/noise';
import { skyAround } from '@/game/world3d/skyAround';

describe('skyAround', () => {
  it('sees nothing special in a plain meadow', () => {
    const s = skyAround(() => 'meadow', 0, 0);
    expect(s.volcano).toBe(0);
    expect(s.snow).toBe(0);
    expect(s.volcanoDir).toEqual([0, 0]);
    expect(s.jungle).toBe(false);
    expect(s.desert).toBe(false);
  });

  it('points to a volcano to the east and glows more the closer it is', () => {
    const east =
      (from: number) =>
      (x: number): Biome =>
        x > from ? 'volcano' : 'meadow';
    const near = skyAround(east(30), 0, 0);
    const far = skyAround(east(250), 0, 0);
    expect(near.volcanoDir[0]).toBeGreaterThan(0.9);
    expect(Math.abs(near.volcanoDir[1])).toBeLessThan(0.2);
    expect(near.volcano).toBeGreaterThan(far.volcano);
    expect(far.volcano).toBeGreaterThan(0);
  });

  it('is full of snow and volcano inside them', () => {
    expect(skyAround(() => 'snow', 0, 0).snow).toBe(1);
    expect(skyAround(() => 'volcano', 0, 0).volcano).toBe(1);
    expect(skyAround(() => 'jungle', 0, 0).jungle).toBe(true);
    expect(skyAround(() => 'desert', 0, 0).desert).toBe(true);
  });

  it('shows the snow sky only weakly from a meadow next to the snow', () => {
    const edge = skyAround((x) => (x > 150 ? 'snow' : 'meadow'), 0, 0);
    expect(edge.snow).toBeGreaterThan(0);
    expect(edge.snow).toBeLessThan(0.5);
  });
});
