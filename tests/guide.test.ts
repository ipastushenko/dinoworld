import { describe, expect, it } from 'vitest';

import { DARK_STARS } from '@/game/farm/farm';
import type { FarmBuilding } from '@/game/farm/layout';
import { habitatText, missingSpecies, nextGoal } from '@/game/guide';
import { ALL_SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import { speciesFrom } from '@/game/world3d/biomeMap';
import { habitat } from '@/game/world3d/chunk';

import { adult, openForest } from './helpers';
import { ru } from './text';

const pen = (id: number, kind: FarmBuilding['kind'] = 'penPlants'): FarmBuilding => ({
  id,
  kind,
  i: 2 + id * 6,
  j: 2,
  rot: 0,
  stock: 3,
  timer: 0,
});

const withFarm = (state: GameState, buildings: FarmBuilding[]): GameState => ({
  ...state,
  farm: { ...state.farm, buildings },
});

describe('the next goal', () => {
  it('starts with a pen (planks first, if short), then a dinosaur', () => {
    const start = { ...openForest(), planks: 20 };
    expect(nextGoal(start).key).toBe('guide.pen');
    expect(nextGoal({ ...start, planks: 2 }).key).toBe('guide.planks');
    const built = withFarm(start, [pen(1)]);
    expect(nextGoal(built).key).toBe('guide.catch');
  });

  it('asks for a missing kind and says where it lives', () => {
    const state = {
      ...withFarm(openForest(), [pen(1)]),
      dinos: [{ ...adult(1, 'longneck'), pen: 1 }],
      farm: { ...openForest().farm, buildings: [pen(1)], stars: 1 },
    };
    const goal = nextGoal(state);
    expect(goal.key).toBe('guide.species');
    const text = ru(goal);
    expect(text).toContain('Найди новый вид');
    expect(text).toMatch(/живёт .* от \d+ м от дома|прямо у дома/);
  });

  it('points to the Dark Town at five stars, and to the Dinopedia after the win', () => {
    const five = { ...openForest(), farm: { ...openForest().farm, stars: DARK_STARS } };
    expect(nextGoal(five).key).toBe('guide.dark');
    const yard = { ...five, poachers: { ...five.poachers, dark: 'yard' as const } };
    expect(nextGoal(yard).key).toBe('guide.dark.yard');
    const tower = { ...five, poachers: { ...five.poachers, dark: 'tower' as const } };
    expect(nextGoal(tower).key).toBe('guide.dark.tower');
    // After the win the sixth star is the goal; with it, the Dinopedia.
    const won = { ...five, poachers: { ...five.poachers, won: true } };
    expect(nextGoal(won).key).not.toMatch(/^guide\.dark/);
    const six = { ...won, farm: { ...won.farm, stars: 6 } };
    expect(nextGoal(six).key).toBe('guide.done');
  });
});

describe('habitats', () => {
  it('every kind lives somewhere', () => {
    for (const s of ALL_SPECIES) expect(habitat(s).biomes.length).toBeGreaterThan(0);
  });

  it('the longneck lives right next to home, the spinosaurus far away by lakes', () => {
    expect(ru(habitatText('longneck'))).toContain('прямо у дома');
    const spino = ru(habitatText('spino'));
    expect(spino).toContain('у озёр');
    expect(spino).toContain('300 м');
  });

  it('missing kinds come nearest first', () => {
    const list = missingSpecies(openForest());
    expect(list).toHaveLength(ALL_SPECIES.length);
    expect(list[0]).toBe('longneck');
    const seed = openForest().worldSeed;
    const from = list.map((s) => speciesFrom(seed, s));
    expect(from).toEqual([...from].sort((a, b) => a - b));
  });
});
