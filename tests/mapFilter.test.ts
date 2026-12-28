import { describe, expect, it } from 'vitest';

import { loadHidden, MAP_GROUPS, saveHidden, toggleGroup } from '@/game/mapFilter';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      m.set(k, v);
    },
  };
};

describe('the big map filter', () => {
  it('switches groups on and off and keeps the choice', () => {
    const store = memory();
    expect(loadHidden(store)).toEqual([]);
    const hidden = toggleGroup(toggleGroup([], 'ruin'), 'camp');
    saveHidden(store, hidden);
    expect(loadHidden(store).sort()).toEqual(['camp', 'ruin']);
    expect(toggleGroup(hidden, 'ruin')).toEqual(['camp']);
  });

  it('ignores a broken or old choice', () => {
    const store = memory();
    store.setItem('dinoworld.mapHidden', '{oops');
    expect(loadHidden(store)).toEqual([]);
    store.setItem('dinoworld.mapHidden', JSON.stringify(['ruin', 'gone']));
    expect(loadHidden(store)).toEqual(['ruin']);
    expect(loadHidden(null)).toEqual([]);
    expect(MAP_GROUPS).toContain('mark');
  });
});
