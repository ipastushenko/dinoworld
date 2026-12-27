import { describe, expect, it } from 'vitest';

import { JOURNAL_TABS, stepTab, type JournalTab } from '@/game/journal';

describe('the journal', () => {
  it('turns its tabs both ways, round the ends', () => {
    expect(stepTab('bag', 1)).toBe('books');
    expect(stepTab('bag', -1)).toBe('trophies');
    expect(stepTab('trophies', 1)).toBe('bag');
    const around = JOURNAL_TABS.reduce<JournalTab>((tab) => stepTab(tab, 1), 'bag');
    expect(around).toBe('bag');
  });
});
