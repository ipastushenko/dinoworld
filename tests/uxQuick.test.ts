import { describe, expect, it } from 'vitest';

import { openBuild, pickItem, previewBuild } from '@/game/farm/buildMode';
import { farmLink } from '@/game/farm/farm';
import {
  gridSize,
  hasRoomFor,
  placementProblem,
  spotAhead,
  type FarmBuilding,
} from '@/game/farm/layout';
import { farmPlotOf, gameReducer, noRideReason } from '@/game/game';
import { nextGoal } from '@/game/guide';
import { raidArrived } from '@/game/poachers';
import { decodeSave, encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import { MEALS_TO_GROW } from '@/game/species';
import type { Dino, GameState, Species } from '@/game/types';
import { FARM_GROW_MAX } from '@/game/world3d/landmarks';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { openForest } from './helpers';
import { ru } from './text';

const rich = (overrides: Partial<GameState> = {}) =>
  openForest({ coins: 900, planks: 900, metal: 900, ...overrides });

const dino = (id: number, species: Species, extra: Partial<Dino> = {}): Dino => ({
  id,
  species,
  meals: MEALS_TO_GROW,
  color: 'normal',
  pen: null,
  fullness: 1,
  work: 0,
  made: 0,
  ...extra,
});

const pen: FarmBuilding = { id: 1, kind: 'penPlants', i: 0, j: 0, rot: 0, stock: 3, timer: 0 };

/** One pen in the corner, fountains on every other cell: nothing big fits any more. */
function fullFarm(state: GameState): GameState {
  const n = gridSize(farmPlotOf(state));
  const buildings: FarmBuilding[] = [pen];
  let id = 10;
  for (let i = 0; i + 2 <= n; i += 2) {
    for (let j = 0; j + 2 <= n; j += 2) {
      if (i < 6 && j < 6) continue;
      buildings.push({ id: id++, kind: 'fountain', i, j, rot: 0, stock: 0, timer: 0 });
    }
  }
  return { ...state, farm: { ...state.farm, buildings, stars: 6 } };
}

describe('the building held in front of the hero', () => {
  it('never lands on the hero, whichever way the hero looks', () => {
    const state = rich();
    const plot = farmPlotOf(state);
    const middle = {
      x: (plot.rect.minX + plot.rect.maxX) / 2,
      z: (plot.rect.minZ + plot.rect.maxZ) / 2,
    };
    for (const kind of ['penPlants', 'kassa', 'lab', 'pond', 'trough'] as const) {
      for (let a = 0; a < 16; a++) {
        const hero = { ...middle, angle: (a * Math.PI) / 8 };
        const spot = spotAhead(plot, kind, 0, hero);
        expect(placementProblem(plot, [], spot, hero), `${kind} at ${a}`).not.toBe('hero');
      }
    }
  });
});

describe('no room on the farm', () => {
  it('an empty farm has room; a full one has none for a pen', () => {
    const state = rich();
    const plot = farmPlotOf(state);
    expect(hasRoomFor(plot, [], 'penPlants')).toBe(true);
    const full = fullFarm(state);
    expect(hasRoomFor(plot, full.farm.buildings, 'penPlants')).toBe(false);
  });

  it('build mode says to buy land, or to move things when the farm is biggest', () => {
    const full = fullFarm(rich());
    const plot = farmPlotOf(full);
    const hero = { x: plot.rect.minX + 30, z: plot.rect.minZ + 30, angle: 0 };
    const mode = pickItem(openBuild(), 'penPlants');
    const small = previewBuild(full, plot, mode, hero);
    expect(small.ok).toBe(false);
    expect(ru(small.text)).toContain('Купи землю');
    const biggest = { ...full, farm: { ...full.farm, grow: FARM_GROW_MAX } };
    // Same buildings, a bigger plot: pretend it is still full by checking the text only.
    const text = previewBuild(biggest, plot, mode, hero).text;
    expect(ru(text)).toContain('передвинь');
  });

  it('the guide sends the child to the shop for land when a homeless dinosaur has no room', () => {
    const base = fullFarm(rich());
    const full = { ...base, farm: { ...base.farm, stars: 2 }, dinos: [dino(300, 'trex')] };
    expect(ru(nextGoal(full))).toContain('Купи землю');
  });
});

describe('riding', () => {
  it('says why a dinosaur cannot carry the hero', () => {
    expect(noRideReason(dino(1, 'trex', { pen: 1 }))).toBe('species');
    expect(noRideReason(dino(1, 'raptor', { pen: 1, meals: 0 }))).toBe('young');
    expect(noRideReason(dino(1, 'raptor'))).toBe('pen');
    expect(noRideReason(dino(1, 'raptor', { pen: 1 }))).toBeNull();
  });
});

describe('a stolen dinosaur', () => {
  it('waits in a camp cage, and the guide and the compass lead there', () => {
    let state: GameState = {
      ...rich(),
      farm: { ...rich().farm, buildings: [pen], stars: 2 },
      dinos: [dino(5, 'triceratops', { pen: 1, fullness: 0 })],
    };
    state = {
      ...state,
      poachers: { ...state.poachers, raid: { id: 1, species: 'raptor', camp: 0 } },
    };
    const after = raidArrived(state, 1);
    expect(after.poachers.camps[0]?.captives.some((c) => c.stolen)).toBe(true);
    expect(ru(nextGoal(after))).toContain('Браконьеры увели');
  });
});

describe('the research camp and the lab', () => {
  it('a tent opens its own tab; the lab opens at the farm; old saves leave the farm tab', () => {
    const tent = gameReducer(rich(), { type: 'enterCity', tab: 'shop' });
    expect(tent.screen).toBe('city');
    expect(tent.cityTab).toBe('shop');
    expect(gameReducer(rich(), { type: 'enterCity' }).cityTab).toBe('quests');
    expect(actionFor({ type: 'farmUse', id: 3, use: 'lab' })).toEqual({
      type: 'enterCity',
      tab: 'lab',
    });
    const lab: FarmBuilding = { id: 3, kind: 'lab', i: 10, j: 10, rot: 0, stock: 0, timer: 0 };
    const state = { ...rich(), farm: { ...rich().farm, buildings: [lab], stars: 3 } };
    expect(farmLink(state, farmPlotOf(state)).spots).toContainEqual(
      expect.objectContaining({ id: 3, use: 'lab' }),
    );
    const save = encodeSave({ ...state, cityTab: 'farm' as never }, createSim(createWorld(42)), 0);
    expect(decodeSave(save)?.game.cityTab).toBe('quests');
  });
});
