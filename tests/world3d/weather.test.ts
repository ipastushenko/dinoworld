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

  it('is clear most of the time, with every kind of weather now and then', () => {
    const kinds = times.map((t) => weatherAt(2024, t).kind);
    const clear = kinds.filter((k) => k === 'clear').length / kinds.length;
    expect(clear).toBeGreaterThan(0.5);
    expect(clear).toBeLessThan(0.85);
    for (const k of ['cloudy', 'rain', 'storm', 'fog'] as const) expect(kinds).toContain(k);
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

  it('rain is rare and never comes back soon', () => {
    for (const seed of [1, 42, 7919]) {
      const kinds = Array.from(
        { length: 10000 },
        (_, i) => weatherAt(seed, (i + 0.5) * SPELL).kind,
      );
      const wet = kinds.map((k) => k === 'rain' || k === 'storm');
      const share = wet.filter(Boolean).length / kinds.length;
      expect(share).toBeGreaterThan(0.05);
      expect(share).toBeLessThan(0.1);
      wet.forEach((w, i) => {
        if (w) for (let j = i + 1; j <= i + 3 && j < wet.length; j++) expect(wet[j]).toBe(false);
      });
    }
  });

  it('a rainbow only comes after rain, while the sun is up', () => {
    const seen = times.filter((t) => weatherAt(1, t).rainbow > 0.5);
    expect(seen.length).toBeGreaterThan(0);
    for (const t of seen) {
      const before = weatherAt(1, (Math.floor(t / SPELL) - 0.5) * SPELL).kind;
      expect(['rain', 'storm']).toContain(before);
      const h = hourAt(t);
      expect(h).toBeGreaterThan(7);
      expect(h).toBeLessThan(19);
    }
  });

  it('no rain over the desert or the volcano', () => {
    const rain = { kind: 'rain' as const, strength: 1, rainbow: 0 };
    expect(localWeather(rain, 'desert').kind).toBe('cloudy');
    expect(localWeather(rain, 'volcano').kind).toBe('cloudy');
    expect(localWeather(rain, 'forest').kind).toBe('rain');
  });
});
