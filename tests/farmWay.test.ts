import { describe, expect, it } from 'vitest';

import { ITEM } from '@/game/farm/catalog';
import {
  cellCenter,
  placementProblem,
  reachableCells,
  type FarmBuilding,
  type Spot,
} from '@/game/farm/layout';
import { farmPlot, newGame } from '@/game/game';
import { rescueHero } from '@/game/rescue';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const plot = farmPlot(7919);
let id = 1;
const b = (kind: Spot['kind'], i: number, j: number): FarmBuilding => ({
  id: id++,
  kind,
  i,
  j,
  rot: 0,
  stock: 0,
  timer: 0,
});

// Four pens in a cross: the gate of the first one looks into a yard closed on all sides.
const cross = [b('penMeat', 9, 6), b('penPlants', 9, 13), b('penPlants', 14, 10)];
const closing: Spot = { kind: 'penPlants', i: 4, j: 10, rot: 0 };

describe('the way out of the farm', () => {
  it('pens are 5 cells wide (the cross below relies on it)', () => {
    expect([ITEM.penMeat.w, ITEM.penMeat.d]).toEqual([5, 5]);
  });

  it('a pen that would close a yard around another pen’s gate cannot be built', () => {
    expect(placementProblem(plot, cross, closing)).toBe('way');
    // A little further away it is fine.
    expect(placementProblem(plot, cross, { ...closing, i: 2, j: 0 })).toBeNull();
  });

  it('a building may not shut the hero in either', () => {
    const yard = cellCenter(plot, { i0: 11, j0: 11, i1: 12, j1: 12 });
    const three = [...cross.slice(0, 2), b('penPlants', 14, 10)];
    expect(placementProblem(plot, three, closing, yard)).toBe('way');
  });

  it('cells in the open, inside a pen through its gate, and outside the grid are reached', () => {
    const reached = reachableCells(plot, cross);
    expect(reached(0, 0)).toBe(true);
    expect(reached(11, 8)).toBe(true); // inside the first pen
    expect(reached(-3, 50)).toBe(true);
    const closed = reachableCells(plot, [...cross, { ...closing, id: 99, stock: 0, timer: 0 }]);
    expect(closed(11, 11)).toBe(false);
  });

  it('an old save with the hero shut in puts the hero at the farm entrance', () => {
    const game = newGame(7919);
    const world = createWorld(7919);
    const shut = {
      ...game,
      farm: { ...game.farm, buildings: [...cross, { ...closing, id: 99, stock: 0, timer: 0 }] },
    };
    const yard = cellCenter(plot, { i0: 11, j0: 11, i1: 12, j1: 12 });
    const sim = createSim(world);
    const trapped = { ...sim, hero: { ...sim.hero, ...yard } };
    const out = rescueHero(shut, trapped);
    expect(Math.hypot(out.hero.x - plot.entrance.x, out.hero.z - plot.entrance.z)).toBeLessThan(5);
    // Somebody free stays where they are.
    expect(rescueHero(game, trapped)).toBe(trapped);
  });
});
