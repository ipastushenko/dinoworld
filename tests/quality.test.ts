import { describe, expect, it } from 'vitest';

import {
  QUALITY_KEY,
  autoStep,
  getQualityChoice,
  readStoredChoice,
  setQualityChoice,
} from '@/game/quality';

describe('graphics quality', () => {
  it('auto steps down when slow and up to "Beautiful" when very smooth', () => {
    expect(autoStep('high', 15)).toBe('low');
    expect(autoStep('high', 60)).toBe('ultra');
    expect(autoStep('high', 40)).toBeNull();
    expect(autoStep('ultra', 30)).toBe('high');
    expect(autoStep('ultra', 58)).toBeNull();
    expect(autoStep('low', 10)).toBeNull();
    expect(autoStep('low', 60)).toBeNull();
  });

  it('a choice is kept', () => {
    setQualityChoice('ultra');
    expect(getQualityChoice()).toBe('ultra');
    expect(localStorage.getItem(QUALITY_KEY)).toBe('ultra');
    expect(readStoredChoice()).toBe('ultra');
    setQualityChoice('auto');
  });

  it('a level kept before v12 is forgotten once: everybody starts on "Auto"', () => {
    localStorage.removeItem(QUALITY_KEY);
    localStorage.setItem('dinoworld:quality', 'ultra');
    expect(readStoredChoice()).toBe('auto');
    expect(localStorage.getItem('dinoworld:quality')).toBeNull();
    setQualityChoice('low');
    expect(readStoredChoice()).toBe('low');
    setQualityChoice('auto');
  });
});
