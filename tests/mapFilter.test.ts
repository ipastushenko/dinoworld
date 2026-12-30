import { describe, expect, it } from 'vitest';

import {
  getHidden,
  loadHidden,
  MAP_GROUPS,
  minimapSigns,
  onHidden,
  ONLY_MAIN,
  saveHidden,
  setHidden,
  shown,
  toggleGroup,
  type MapGroup,
} from '@/game/mapFilter';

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

describe('the 🔍 lens of the minimap', () => {
  const sign = (group: MapGroup, d: number, far = true) => ({ group, d, far });

  it('always keeps the way home and the goal, even when switched off', () => {
    const list = [sign('home', 900), sign('goal', 700), sign('camp', 300)];
    expect(minimapSigns(list, ONLY_MAIN).map((s) => s.group)).toEqual(['home', 'goal']);
    expect(shown(ONLY_MAIN, 'home')).toBe(true);
    expect(shown(['home'], 'home')).toBe(true);
    expect(shown(['camp'], 'camp')).toBe(false);
  });

  it('keeps only the three nearest far signs of the open groups on the edge', () => {
    const list = [
      sign('camp', 500),
      sign('page', 100),
      sign('lab', 300),
      sign('dig', 200),
      sign('mark', 400),
      sign('camp', 50, false),
    ];
    const kept = minimapSigns(list, []);
    expect(kept.map((s) => s.d).sort((a, b) => a - b)).toEqual([50, 100, 200, 300]);
    // Pages off: the next nearest takes the place.
    expect(minimapSigns(list, ['page']).map((s) => s.d)).toEqual([300, 200, 400, 50]);
  });

  it('shares the choice between both maps and keeps it', () => {
    let calls = 0;
    const stop = onHidden(() => {
      calls++;
    });
    setHidden(['page', 'home']);
    expect(getHidden()).toEqual(['page']);
    expect(localStorage.getItem('dinoworld.mapHidden')).toBe('["page"]');
    setHidden([]);
    stop();
    setHidden(['camp']);
    expect(calls).toBe(2);
    setHidden([]);
  });
});
