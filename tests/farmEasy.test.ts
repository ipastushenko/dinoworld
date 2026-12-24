import { describe, expect, it } from 'vitest';

import {
  openBuild,
  pickIndex,
  pickItem,
  pickTool,
  previewBuild,
  stepGroup,
  stepItem,
  turn,
} from '@/game/farm/buildMode';
import { FARM_GROUPS, FARM_ITEMS, groupOf, itemsIn } from '@/game/farm/catalog';
import { cellsOf, isInside, movedTogether, type FarmBuilding, type Rot } from '@/game/farm/layout';
import { farmPlot, gameReducer } from '@/game/game';
import type { GameState } from '@/game/types';

import { openForest } from './helpers';
import { ru } from './text';

const SEED = 42;
const plot = farmPlot(SEED);

const rich = (overrides: Partial<GameState> = {}) =>
  openForest({ coins: 500, planks: 500, metal: 500, ...overrides });

function built(state: GameState, kind: FarmBuilding['kind'], i: number, j: number, rot: Rot = 0) {
  return gameReducer(state, { type: 'build', kind, i, j, rot });
}

describe('build tabs', () => {
  it('every building is on exactly one tab, and no tab is too long for the screen', () => {
    const onTabs = FARM_GROUPS.flatMap(({ group }) => itemsIn(group).map((i) => i.kind));
    expect(onTabs.sort()).toEqual(FARM_ITEMS.map((i) => i.kind).sort());
    for (const { group } of FARM_GROUPS) {
      const items = itemsIn(group);
      expect(items.length).toBeGreaterThan(0);
      expect(items.length).toBeLessThanOrEqual(5);
      // The ones that open first come first.
      const stars = items.map((i) => i.stars);
      expect(stars).toEqual([...stars].sort((a, b) => a - b));
    }
  });

  it('keys pick on the open tab, flip within it and change tabs', () => {
    let mode = openBuild();
    expect(mode.group).toBe('pens');
    mode = pickIndex(mode, 1);
    expect(mode.kind).toBe(itemsIn('pens')[1]?.kind);
    mode = pickIndex(mode, 8); // no ninth pen: nothing changes
    expect(mode.kind).toBe(itemsIn('pens')[1]?.kind);
    mode = stepItem(mode, 1);
    expect(mode.kind).toBe(itemsIn('pens')[2]?.kind);
    mode = stepItem(mode, 1); // round to the first one
    expect(mode.kind).toBe(itemsIn('pens')[0]?.kind);
    mode = stepGroup(mode, 1);
    expect(mode.group).toBe('care');
    expect(mode.kind).toBe(itemsIn('care')[0]?.kind);
    mode = stepGroup(mode, -2);
    expect(mode.group).toBe(FARM_GROUPS.at(-1)?.group);
    mode = pickItem(mode, 'tree');
    expect(mode.group).toBe(groupOf('tree'));
    mode = pickTool(mode, 'move');
    expect(mode.kind).toBe('move');
    expect(mode.group).toBe('beauty');
    expect(stepItem(mode, 1).kind).toBe(itemsIn('beauty')[0]?.kind);
    expect(turn(turn(turn(turn(mode)))).rot).toBe(mode.rot);
  });
});

describe('moving buildings', () => {
  it('a pen moves with its dinosaurs, food and the water inside it, turned along', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    state = built(state, 'trough', 3, 3);
    state = gameReducer(state, {
      type: 'caught',
      species: 'triceratops',
      color: 'normal',
      baby: false,
    });
    const pen = state.farm.buildings.find((b) => b.kind === 'penPlants')!;
    state = {
      ...state,
      farm: {
        ...state.farm,
        buildings: state.farm.buildings.map((b) => (b.id === pen.id ? { ...b, stock: 7 } : b)),
      },
    };
    const coins = state.coins;
    const next = gameReducer(state, { type: 'relocate', id: pen.id, i: 12, j: 10, rot: 1 });
    const moved = next.farm.buildings.find((b) => b.id === pen.id)!;
    expect(moved).toMatchObject({ i: 12, j: 10, rot: 1, stock: 7 });
    const trough = next.farm.buildings.find((b) => b.kind === 'trough')!;
    expect(isInside(trough, moved)).toBe(true);
    expect(trough.rot).toBe(1);
    expect(next.dinos[0]?.pen).toBe(pen.id);
    expect(next.coins).toBe(coins);
    expect(ru(next.message)).toContain('Передвинул');
  });

  it('turning a pen four times brings everything inside back where it was', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    state = built(state, 'trough', 3, 3);
    state = built(state, 'playground', 4, 2);
    const pen = state.farm.buildings[0]!;
    let buildings = state.farm.buildings;
    for (let k = 1; k <= 4; k++) {
      const carry = buildings.find((b) => b.id === pen.id)!;
      const spot = { kind: carry.kind, i: 2, j: 2, rot: (k % 4) as Rot };
      const { moved, rest } = movedTogether(buildings, carry, spot);
      // Water and toys stay inside the pen at every turn.
      for (const b of moved.slice(1)) {
        const c = cellsOf(b);
        expect(c.i0).toBeGreaterThanOrEqual(2);
        expect(c.j0).toBeGreaterThanOrEqual(2);
        expect(c.i1).toBeLessThanOrEqual(7);
        expect(c.j1).toBeLessThanOrEqual(7);
      }
      buildings = [...rest, ...moved];
    }
    const sorted = (list: readonly FarmBuilding[]) => [...list].sort((a, b) => a.id - b.id);
    expect(sorted(buildings)).toEqual(sorted(state.farm.buildings));
  });

  it('cannot put a building onto another one or outside the farm', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    state = built(state, 'garden', 12, 12);
    const garden = state.farm.buildings.find((b) => b.kind === 'garden')!;
    const onPen = gameReducer(state, { type: 'relocate', id: garden.id, i: 3, j: 3, rot: 0 });
    expect(onPen.farm.buildings).toEqual(state.farm.buildings);
    const outside = gameReducer(state, { type: 'relocate', id: garden.id, i: -5, j: 3, rot: 0 });
    expect(outside.farm.buildings).toEqual(state.farm.buildings);
  });

  it('the move tool first picks a building up, then shows where it goes', () => {
    const state = built(rich(), 'garden', 10, 10);
    const garden = state.farm.buildings[0]!;
    const mode = pickTool(openBuild(), 'move');
    const c = { x: plot.rect.minX + 11 * 2 + 1, z: plot.rect.minZ + 10 * 2 - 1.5 };
    const pick = previewBuild(state, plot, mode, { ...c, angle: 0 });
    expect(pick.ok).toBe(true);
    expect(pick.target?.id).toBe(garden.id);
    const nothing = previewBuild(state, plot, mode, { x: plot.x + 300, z: plot.z, angle: 0 });
    expect(nothing.ok).toBe(false);
    const carrying = { ...mode, carry: garden.id };
    const put = previewBuild(state, plot, carrying, { x: plot.x, z: plot.z + 10, angle: 0 });
    expect(put.carry?.id).toBe(garden.id);
    expect(put.spot?.kind).toBe('garden');
    expect(put.ok).toBe(true);
  });
});
