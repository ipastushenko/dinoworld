import { describe, expect, it } from 'vitest';

import { gameReducer, START_DARTS } from '@/game/game';
import { HATCH_STEPS } from '@/game/species';

import { openForest } from './helpers';
import { ru } from './text';

describe('events from the 3D world', () => {
  it('walking hatches eggs', () => {
    const state = openForest({
      eggs: [{ id: 5, species: 'trex', stepsLeft: 2, rare: false, color: 'normal' }],
    });
    const next = gameReducer(state, { type: 'walk', steps: 3 });
    expect(next.steps).toBe(3);
    expect(next.dinos).toEqual([
      {
        id: 5,
        species: 'trex',
        meals: 0,
        color: 'normal',
        pen: null,
        fullness: 1,
        work: 0,
        made: 0,
      },
    ]);
  });

  it('finding an egg, darts, food and materials fills the bag', () => {
    let state = openForest();
    expect(state.darts).toBe(START_DARTS);
    state = gameReducer(state, { type: 'foundEgg', rare: true });
    expect(state.eggs[0]).toMatchObject({ rare: true, stepsLeft: HATCH_STEPS });
    state = gameReducer(state, { type: 'pickupDarts', amount: 5 });
    expect(state.darts).toBe(START_DARTS + 5);
    state = gameReducer(state, { type: 'pickupFood', kind: 'meat' });
    expect(state.food).toBe(1);
    state = gameReducer(state, { type: 'pickupMaterials', planks: 3, metal: 1 });
    expect(state).toMatchObject({ planks: 3, metal: 1 });
    expect(ru(state.message)).toContain('🪵 3');
  });

  it('entering the home city opens it', () => {
    const state = openForest();
    expect(gameReducer(state, { type: 'enterCity' }).screen).toBe('city');
  });

  it('world events are ignored outside the forest', () => {
    const state = openForest({ screen: 'city' });
    expect(gameReducer(state, { type: 'walk', steps: 3 })).toBe(state);
    expect(gameReducer(state, { type: 'pickupDarts', amount: 5 })).toBe(state);
    expect(gameReducer(state, { type: 'pickupMaterials', planks: 1, metal: 0 })).toBe(state);
  });

  it('the shop sells darts', () => {
    const state = openForest({ screen: 'city', coins: 5 });
    expect(gameReducer(state, { type: 'buy', item: 'darts' }).darts).toBe(START_DARTS + 20);
  });
});

describe('hunting in the game state', () => {
  it('darts, clouds and nets are used up', () => {
    let state = openForest({ nets: 2 });
    state = gameReducer(state, { type: 'dartFired' });
    expect(state.darts).toBe(START_DARTS - 1);
    state = gameReducer(state, { type: 'cloudThrown' });
    expect(state.darts).toBe(START_DARTS - 4);
    expect(gameReducer(state, { type: 'trapPlaced' }).nets).toBe(1);
  });

  it('a caught dinosaur joins the nest and the Dinopedia', () => {
    let state = gameReducer(openForest(), {
      type: 'caught',
      species: 'raptor',
      color: 'gold',
      baby: false,
    });
    expect(state.dinos.at(-1)).toMatchObject({ species: 'raptor', color: 'gold', meals: 3 });
    expect(state.dinopedia.raptor).toEqual(['gold']);
    expect(ru(state.message)).toContain('золотой');
    state = gameReducer(state, { type: 'caught', species: 'raptor', color: 'normal', baby: true });
    expect(state.dinos.at(-1)).toMatchObject({ meals: 0 });
    expect(state.dinopedia.raptor).toEqual(['gold', 'normal']);
  });

  it('golden crates give the upgrades one by one, then supplies', () => {
    let state = openForest();
    state = gameReducer(state, { type: 'goldCrate' });
    expect(state.upgrades).toEqual({ range: true, cloud: false, net: false });
    state = gameReducer(state, { type: 'goldCrate' });
    expect(state.upgrades.cloud).toBe(true);
    state = gameReducer(state, { type: 'goldCrate' });
    expect(state.upgrades.net).toBe(true);
    expect(state.nets).toBe(3);
    state = gameReducer(state, { type: 'goldCrate' });
    expect(state.nets).toBe(6);
    expect(state.darts).toBe(START_DARTS + 10);
  });
});
