import { describe, expect, it } from 'vitest';

import { FARM_SHARE, LAYERS, ambienceMix, fallOff, surfaceOf, type Scene } from '@/game/audio/mix';

const base: Scene = {
  biome: 'forest',
  daylight: 1,
  nearFarm: 0,
  nearWater: 0,
  flying: false,
  underRoof: false,
  weather: 'clear',
  nearFire: 0,
};
const total = (s: Scene) => {
  const m = ambienceMix(s);
  return LAYERS.reduce((sum, k) => sum + (k === 'breeze' ? 0 : m[k]), 0);
};

describe('sounds of the land', () => {
  it('leaves rustle in the woods, louder in a storm, not in the desert', () => {
    expect(ambienceMix(base).leaves).toBeGreaterThan(0.15);
    expect(ambienceMix({ ...base, weather: 'storm' }).leaves).toBeGreaterThan(
      ambienceMix(base).leaves,
    );
    expect(ambienceMix({ ...base, biome: 'desert' }).leaves).toBe(0);
  });

  it('a fire is heard only near it', () => {
    expect(ambienceMix(base).crackle).toBe(0);
    expect(ambienceMix({ ...base, nearFire: 1 }).crackle).toBeGreaterThan(0.5);
    expect(ambienceMix({ ...base, nearFire: 0.5 }).fire).toBeLessThan(
      ambienceMix({ ...base, nearFire: 1 }).fire,
    );
  });

  it('drops echo inside ruins; gusts blow in the mountains and the snow', () => {
    expect(ambienceMix(base).echo).toBe(0);
    expect(ambienceMix({ ...base, underRoof: true }).echo).toBeGreaterThan(0.3);
    expect(ambienceMix({ ...base, biome: 'rocky' }).gusts).toBeGreaterThan(0.3);
    expect(ambienceMix({ ...base, biome: 'snow' }).gusts).toBeGreaterThan(0.3);
    expect(ambienceMix(base).gusts).toBe(0);
  });

  it('every layer stays between 0 and 1', () => {
    for (const biome of ['forest', 'jungle', 'snow', 'rocky', 'volcano', 'swamp'] as const) {
      for (const weather of ['clear', 'rain', 'storm'] as const) {
        const m = ambienceMix({ ...base, biome, weather, nearFire: 1, underRoof: true });
        for (const k of LAYERS) {
          expect(m[k]).toBeGreaterThanOrEqual(0);
          expect(m[k]).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('the farm is quiet: the wild plays at a quarter, and no music at all', () => {
    const wild = total(base);
    const farm = total({ ...base, nearFarm: 1 });
    expect(farm).toBeCloseTo(wild * FARM_SHARE, 5);
    expect(ambienceMix({ ...base, nearFarm: 1 }).breeze).toBeGreaterThan(0);
    expect(ambienceMix({ ...base, nearFarm: 1 }).breeze).toBeLessThan(0.2);
    expect(ambienceMix(base).breeze).toBe(0);
  });

  it('birds sing by day, crickets at night', () => {
    const day = ambienceMix(base);
    const night = ambienceMix({ ...base, daylight: 0 });
    expect(day.birds).toBeGreaterThan(0.2);
    expect(day.crickets).toBe(0);
    expect(night.birds).toBe(0);
    expect(night.crickets).toBeGreaterThan(0.2);
  });

  it('every biome has a sound of its own', () => {
    expect(ambienceMix({ ...base, biome: 'swamp', daylight: 0 }).frogs).toBeGreaterThan(0.4);
    expect(ambienceMix({ ...base, biome: 'jungle' }).drips).toBeGreaterThan(0.2);
    expect(ambienceMix({ ...base, biome: 'snow' }).howl).toBeGreaterThan(0.3);
    expect(ambienceMix({ ...base, biome: 'volcano' }).lava).toBeGreaterThan(0.3);
    expect(ambienceMix({ ...base, nearWater: 1 }).lap).toBeGreaterThan(0.25);
    expect(ambienceMix(base).lava).toBe(0);
  });

  it('high in the sky the wind is loud and the ground is far away', () => {
    const sky = ambienceMix({ ...base, flying: true });
    expect(sky.wind).toBeGreaterThan(ambienceMix(base).wind);
    expect(sky.birds).toBeLessThan(ambienceMix(base).birds);
  });

  it('rain is heard in the rain and quiets the birds', () => {
    const rain = ambienceMix({ ...base, weather: 'rain' });
    expect(rain.rain).toBeGreaterThan(0.4);
    expect(rain.birds).toBeLessThan(ambienceMix(base).birds);
    expect(ambienceMix(base).rain).toBe(0);
  });

  it('steps sound like the ground, and far sounds are soft', () => {
    expect(surfaceOf('desert')).toBe('sand');
    expect(surfaceOf('snow')).toBe('snow');
    expect(surfaceOf('forest')).toBe('grass');
    expect(fallOff(0, 80)).toBe(1);
    expect(fallOff(40, 80)).toBeLessThan(0.5);
    expect(fallOff(90, 80)).toBe(0);
  });
});
