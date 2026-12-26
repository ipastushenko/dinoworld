import { describe, expect, it } from 'vitest';

import { COLLECTIONS, isComplete } from '@/game/collections';
import { groupOf, ITEM, itemsIn } from '@/game/farm/catalog';
import { BEAUTY_MAX, BEAUTY_MAX_GRAND, happiness } from '@/game/farm/farm';
import { gameReducer } from '@/game/game';
import { createOutfit, HATS, JACKETS, PACKS } from '@/game/outfit';
import { decodeSave, encodeSave } from '@/game/save';
import { ALL_SPECIES, DINO_COLORS, SPECIES } from '@/game/species';
import type { Dino, Dinopedia, GameState, Species } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';
import { EN_TEXT as en } from '@/i18n/en';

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

describe('the wardrobe: hats and backpacks', () => {
  const inCamp = (coins: number): GameState =>
    gameReducer(openForest({ coins }), { type: 'enterCity', tab: 'shop' });

  it('starts with the safari hat and the leather backpack', () => {
    expect(openForest().outfit).toEqual(createOutfit());
  });

  it('buys a hat once, then wearing it again is free', () => {
    let s = inCamp(500);
    s = gameReducer(s, { type: 'wear', part: 'hat', id: 'crown' });
    expect(s.coins).toBe(200);
    expect(s.outfit.hat).toBe('crown');
    s = gameReducer(s, { type: 'wear', part: 'hat', id: 'safari' });
    expect(s.outfit.hat).toBe('safari');
    expect(s.coins).toBe(200);
    s = gameReducer(s, { type: 'wear', part: 'hat', id: 'crown' });
    expect(s.coins).toBe(200);
    expect(s.outfit.hat).toBe('crown');
  });

  it('without enough coins nothing changes but the message', () => {
    const s = gameReducer(inCamp(10), { type: 'wear', part: 'pack', id: 'rocket' });
    expect(s.outfit.pack).toBe('leather');
    expect(s.coins).toBe(10);
    expect(s.message?.key).toBe('msg.shop.noCoins');
  });

  it('every hat and backpack has a name in every language', () => {
    for (const h of HATS) expect(en[`ui.outfit.hat.${h.id}` as keyof typeof en]).toBeTruthy();
    for (const p of PACKS) expect(en[`ui.outfit.pack.${p.id}` as keyof typeof en]).toBeTruthy();
  });

  it('an old save without a wardrobe loads with the plain outfit; a bad one is cleaned', () => {
    const game = openForest();
    const sim = createSim(createWorld(42));
    const old = JSON.parse(encodeSave(game, sim, 1)) as { game: Record<string, unknown> };
    delete old.game.outfit;
    expect(decodeSave(JSON.stringify(old))?.game.outfit).toEqual(createOutfit());
    old.game.outfit = { hat: 'banana', pack: 'rocket', owned: ['pack:rocket', 7] };
    expect(decodeSave(JSON.stringify(old))?.game.outfit).toEqual({
      hat: 'safari',
      pack: 'rocket',
      kind: 'boy',
      jacket: JACKETS[0],
      owned: ['pack:rocket'],
    });
  });

  it('boy or girl and the jacket colour are free and can be changed anywhere', () => {
    let s = openForest({ coins: 0 });
    s = gameReducer(s, { type: 'look', kind: 'girl' });
    s = gameReducer(s, { type: 'look', jacket: JACKETS[3] });
    expect(s.outfit).toMatchObject({ kind: 'girl', jacket: JACKETS[3] });
    expect(s.coins).toBe(0);
    // A colour that is not in the list is ignored.
    s = gameReducer(s, { type: 'look', jacket: '#000000' as (typeof JACKETS)[number] });
    expect(s.outfit.jacket).toBe(JACKETS[3]);
    const sim = createSim(createWorld(42));
    expect(decodeSave(encodeSave(s, sim, 1))?.game.outfit).toMatchObject({ kind: 'girl' });
  });
});

describe('collections in the Dinopedia', () => {
  const catchAll = (state: GameState, list: readonly Species[]) =>
    list.reduce(
      (s, species) => gameReducer(s, { type: 'caught', species, color: 'normal', baby: false }),
      state,
    );

  it('all flyers: the reward comes once, at the last catch', () => {
    const flyers = ALL_SPECIES.filter((s) => SPECIES[s].flies);
    expect(flyers.length).toBeGreaterThan(1);
    let s = catchAll(openForest({ coins: 0 }), flyers.slice(0, -1));
    expect(s.collections).not.toContain('flyers');
    const coins = s.coins;
    s = catchAll(s, flyers.slice(-1));
    expect(s.collections).toContain('flyers');
    expect(s.coins).toBe(coins + 60);
    expect(JSON.stringify(s.message)).toContain('msg.collection');
    // Catching one again gives nothing more.
    const again = catchAll(s, flyers.slice(0, 1));
    expect(again.coins).toBe(s.coins);
  });

  it('a rainbow (all six colours of one kind) gives a rare egg', () => {
    let s = openForest();
    const eggs = s.eggs.length;
    for (const color of DINO_COLORS)
      s = gameReducer(s, { type: 'caught', species: 'trex', color, baby: false });
    expect(s.collections).toContain('rainbow');
    expect(s.eggs.length).toBe(eggs + 1);
  });

  it('every collection can be finished, and the whole Dinopedia finishes them all', () => {
    const all: Dinopedia = Object.fromEntries(ALL_SPECIES.map((s) => [s, [...DINO_COLORS]]));
    for (const c of COLLECTIONS) expect(isComplete(c, all)).toBe(true);
    expect(isComplete(COLLECTIONS[0]!, {})).toBe(false);
  });

  it('an old save has no collections; unknown ones are dropped', () => {
    const sim = createSim(createWorld(42));
    const old = JSON.parse(encodeSave(openForest(), sim, 1)) as { game: Record<string, unknown> };
    delete old.game.collections;
    expect(decodeSave(JSON.stringify(old))?.game.collections).toEqual([]);
    old.game.collections = ['sea', 'nonsense', 3];
    expect(decodeSave(JSON.stringify(old))?.game.collections).toEqual(['sea']);
  });
});
