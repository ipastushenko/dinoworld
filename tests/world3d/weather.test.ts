import { describe, expect, it } from 'vitest';

import { DAY_LENGTH, hourAt } from '@/game/world3d/dayNight';
import { localWeather, SPELL, weatherAt } from '@/game/world3d/weather';

const DAYS = 20;
const times = Array.from({ length: (DAYS * DAY_LENGTH) / 5 }, (_, i) => i * 5);

describe('weather', () => {
  it('is the same in one world at the same time', () => {
    for (const t of [0, 123, 4567, 9999]) {
      expect(weatherAt(7919, t)).toEqual(weatherAt(7919, t));
    }
    const a = times.map((t) => weatherAt(7919, t).kind).join();
    const b = times.map((t) => weatherAt(101, t).kind).join();
    expect(a).not.toBe(b);
  });

  it('is clear most of the time, with clouds and morning fog now and then', () => {
    const kinds = times.map((t) => weatherAt(2024, t).kind);
    const clear = kinds.filter((k) => k === 'clear').length / kinds.length;
    expect(clear).toBeGreaterThan(0.5);
    expect(clear).toBeLessThan(0.85);
    for (const k of ['cloudy', 'fog'] as const) expect(kinds).toContain(k);
  });

  it('fog lies only in the morning, and a spell comes and goes softly', () => {
    for (const t of times) {
      const w = weatherAt(7919, t);
      if (w.kind === 'fog') {
        const start = hourAt(Math.floor(t / SPELL) * SPELL);
        expect(start).toBeGreaterThanOrEqual(4);
        expect(start).toBeLessThan(8);
      }
      expect(w.strength).toBeGreaterThanOrEqual(0);
      expect(w.strength).toBeLessThanOrEqual(1);
    }
    // Right at the start of a spell nothing has come in yet.
    expect(weatherAt(7919, SPELL * 7).strength).toBeLessThan(0.05);
  });

  it('never rains, never storms, so no rainbow either (the family turned rain off)', () => {
    for (const seed of [1, 42, 7919]) {
      for (let i = 0; i < 10000; i++) {
        const w = weatherAt(seed, (i + 0.5) * SPELL);
        expect(w.kind === 'rain' || w.kind === 'storm').toBe(false);
        expect(w.rainbow).toBe(0);
      }
    }
  });

  it('no rain over the desert or the volcano', () => {
    const rain = { kind: 'rain' as const, strength: 1, rainbow: 0 };
    expect(localWeather(rain, 'desert').kind).toBe('cloudy');
    expect(localWeather(rain, 'volcano').kind).toBe('cloudy');
    expect(localWeather(rain, 'forest').kind).toBe('rain');
  });
});
