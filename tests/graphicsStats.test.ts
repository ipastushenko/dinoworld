import { beforeEach, describe, expect, it } from 'vitest';

import {
  fpsTone,
  getInfoShown,
  getStats,
  HISTORY_LENGTH,
  publishStats,
  pushReading,
  resetStats,
  toggleInfo,
} from '@/game/graphicsStats';

describe('graphics panel numbers', () => {
  beforeEach(() => {
    resetStats();
  });

  it('colours frames a second: green from 50, yellow from 24, red below', () => {
    expect(fpsTone(60)).toBe('good');
    expect(fpsTone(50)).toBe('good');
    expect(fpsTone(49.9)).toBe('ok');
    expect(fpsTone(24)).toBe('ok');
    expect(fpsTone(23.9)).toBe('bad');
  });

  it('keeps only the last half minute in the chart', () => {
    let h: number[] = [];
    for (let i = 0; i < HISTORY_LENGTH + 10; i++) h = pushReading(h, i);
    expect(h).toHaveLength(HISTORY_LENGTH);
    expect(h[0]).toBe(10);
    expect(h.at(-1)).toBe(HISTORY_LENGTH + 9);
  });

  it('adds a reading only when frames a second come', () => {
    publishStats({ fps: 58.6 });
    publishStats({ level: 'ultra' });
    expect(getStats().history).toEqual([59]);
    expect(getStats().level).toBe('ultra');
  });

  it('F1 shows and hides the panel and remembers it', () => {
    const before = getInfoShown();
    toggleInfo();
    expect(getInfoShown()).toBe(!before);
    expect(localStorage.getItem('dinoworld:graphicsInfo')).toBe(before ? '0' : '1');
    toggleInfo();
    expect(getInfoShown()).toBe(before);
  });
});
