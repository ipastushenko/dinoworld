import { describe, expect, it } from 'vitest';

import { clockLabel, DAY_LENGTH, dayLight, hourAt, START_HOUR } from '@/game/world3d/dayNight';

describe('day and night', () => {
  it('starts in the morning and goes round in DAY_LENGTH seconds', () => {
    expect(hourAt(0)).toBe(START_HOUR);
    expect(hourAt(DAY_LENGTH)).toBeCloseTo(START_HOUR);
    expect(hourAt(DAY_LENGTH / 2)).toBeCloseTo((START_HOUR + 12) % 24);
  });

  it('is bright at noon and dark at midnight', () => {
    const at = (hour: number) => ((hour - START_HOUR + 24) % 24) * (DAY_LENGTH / 24);
    expect(dayLight(at(13)).daylight).toBeGreaterThan(0.9);
    expect(dayLight(at(13)).isNight).toBe(false);
    expect(dayLight(at(1)).isNight).toBe(true);
    expect(dayLight(at(1)).sun[1]).toBeGreaterThan(0);
  });

  it('formats the clock', () => {
    expect(clockLabel(8.5)).toBe('08:30');
    expect(clockLabel(23.99)).toBe('23:59');
  });
});
