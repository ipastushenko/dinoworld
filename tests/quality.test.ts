import { describe, expect, it } from 'vitest';

import { autoStep, getQualityChoice, setQualityChoice } from '@/game/quality';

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
    expect(localStorage.getItem('dinoworld:quality')).toBe('ultra');
    setQualityChoice('auto');
  });
});
