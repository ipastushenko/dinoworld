import { describe, expect, it } from 'vitest';

import { addEgg, feastDino, feedDino, isAdult } from '@/game/nest';
import { createRng } from '@/game/rng';
import { MEALS_TO_GROW, SPECIES } from '@/game/species';

import { openForest } from './helpers';

describe('nest', () => {
  it('feeding needs food', () => {
    const state = openForest({
      dinos: [
        {
          id: 1,
          species: 'raptor',
          meals: 0,
          color: 'normal',
          pen: null,
          fullness: 1,
          work: 0,
          made: 0,
        },
      ],
    });
    expect(feedDino(state, 1).dinos[0]!.meals).toBe(0);
  });

  it('grows a baby into an adult after enough meals', () => {
    let state = openForest({
      food: 5,
      dinos: [
        {
          id: 1,
          species: 'raptor',
          meals: 0,
          color: 'normal',
          pen: null,
          fullness: 1,
          work: 0,
          made: 0,
        },
      ],
    });
    for (let i = 0; i < MEALS_TO_GROW; i++) state = feedDino(state, 1);
    expect(isAdult(state.dinos[0]!)).toBe(true);
    expect(state.food).toBe(5 - MEALS_TO_GROW);
    expect(feedDino(state, 1).food).toBe(state.food);
  });

  it('a big feast grows a baby at once', () => {
    const state = openForest({
      feasts: 1,
      dinos: [
        {
          id: 1,
          species: 'raptor',
          meals: 0,
          color: 'normal',
          pen: null,
          fullness: 1,
          work: 0,
          made: 0,
        },
      ],
    });
    const next = feastDino(state, 1);
    expect(isAdult(next.dinos[0]!)).toBe(true);
    expect(next.feasts).toBe(0);
  });

  it('rare eggs always hold a rare dinosaur', () => {
    const rng = createRng(3);
    let state = openForest();
    for (let i = 0; i < 20; i++) state = addEgg(state, rng, true);
    expect(state.eggs.every((e) => SPECIES[e.species].rare)).toBe(true);
  });
});
