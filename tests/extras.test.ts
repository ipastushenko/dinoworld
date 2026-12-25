import { describe, expect, it } from 'vitest';

import { groupOf, ITEM, itemsIn } from '@/game/farm/catalog';
import { BEAUTY_MAX, BEAUTY_MAX_GRAND, happiness } from '@/game/farm/farm';
import type { Dino, GameState } from '@/game/types';

import { openForest } from './helpers';

type Built = GameState['farm']['buildings'][number];
const at = (id: number, kind: Built['kind'], i: number, j: number): Built => ({
  id,
  kind,
  i,
  j,
  rot: 0,
  stock: 0,
  timer: 0,
});

const dino: Dino = {
  id: 1,
  species: 'triceratops',
  meals: 3,
  color: 'normal',
  pen: 1,
  fullness: 1,
  work: 0,
  made: 0,
};

function beautyWith(...extra: Built[]): number {
  const state = openForest({});
  const farm = { ...state.farm, buildings: [at(1, 'penPlants', 2, 2), ...extra] };
  return happiness(dino, farm, [dino]).beauty;
}

describe('grand decorations', () => {
  it('cost a lot, open late and have their own tab', () => {
    for (const kind of ['statue', 'arch', 'dinoFountain'] as const) {
      expect(ITEM[kind].cost.coins).toBeGreaterThanOrEqual(90);
      expect(ITEM[kind].stars).toBeGreaterThanOrEqual(3);
      expect(groupOf(kind)).toBe('grand');
    }
    expect(itemsIn('grand').map((i) => i.kind)).toEqual(['statue', 'arch', 'dinoFountain']);
  });

  it('small decorations stop at 2, a grand one nearby lets beauty reach 4', () => {
    expect(beautyWith(at(2, 'fountain', 8, 2), at(3, 'fountain', 8, 5))).toBe(BEAUTY_MAX);
    expect(beautyWith(at(2, 'fountain', 8, 2), at(3, 'statue', 8, 5))).toBe(BEAUTY_MAX_GRAND);
    // Far away, a statue does nothing.
    expect(beautyWith(at(2, 'statue', 15, 15))).toBe(0);
  });

  it('a happier pen: a statue nearby adds to the score', () => {
    const state = openForest({});
    const plain = { ...state.farm, buildings: [at(1, 'penPlants', 2, 2), at(2, 'fountain', 8, 2)] };
    const grand = { ...plain, buildings: [...plain.buildings, at(3, 'dinoFountain', 8, 5)] };
    expect(happiness(dino, grand, [dino]).score).toBeGreaterThan(
      happiness(dino, plain, [dino]).score,
    );
  });
});
