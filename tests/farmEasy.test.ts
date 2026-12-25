import { describe, expect, it } from 'vitest';

import { METAL_MAX_PRICE, shopPrice } from '@/game/city';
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
import {
  farmDinoSpots,
  farmLink,
  growByStars,
  growFarm,
  moveTargets,
  penAlerts,
  refreshFarm,
} from '@/game/farm/farm';
import {
  cellsOf,
  gridSize,
  isInside,
  movedTogether,
  worldRect,
  type FarmBuilding,
  type Rot,
} from '@/game/farm/layout';
import { farmPlot, farmPlotOf, gameReducer } from '@/game/game';
import { nextGoal } from '@/game/guide';
import { encodeSave, decodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import { MEALS_TO_GROW } from '@/game/species';
import type { Dino, GameState, Species } from '@/game/types';
import { FAR_METAL_DISTANCE } from '@/game/world3d/chunk';
import { FARM_GROW_MAX } from '@/game/world3d/landmarks';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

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

/** A farm with every star already (so no star message hides the one under test). */
const starred = () => {
  const state = rich();
  return { ...state, farm: { ...state.farm, stars: 6 } };
};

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

/** Two plant-eaters' pens: a triceratops and a stegosaurus in the first, none in the second. */
function twoPens(): GameState {
  let state = built(starred(), 'penPlants', 1, 1);
  state = built(state, 'penPlants', 12, 1);
  const [a, b] = state.farm.buildings;
  return {
    ...state,
    dinos: [
      dino(100, 'triceratops', { pen: a!.id }),
      dino(101, 'stegosaurus', { pen: a!.id }),
      dino(102, 'triceratops', { pen: b!.id }),
    ],
  };
}

describe('moving dinosaurs', () => {
  it('a dinosaur moves to another pen of its kind and stays there', () => {
    let state = twoPens();
    const [, b] = state.farm.buildings;
    state = gameReducer(state, { type: 'moveDino', id: 100, pen: b!.id });
    expect(state.dinos.find((d) => d.id === 100)?.pen).toBe(b!.id);
    expect(ru(state.message)).toContain('№2');
    // The farm keeps it there on the next tick.
    state = gameReducer(state, { type: 'farmTick', seconds: 2 });
    expect(state.dinos.find((d) => d.id === 100)?.pen).toBe(b!.id);
  });

  it('only to a pen of its own kind, with a free place, and babies leave a place free', () => {
    let state = twoPens();
    state = built(state, 'penMeat', 1, 12);
    const [a, b, meat] = state.farm.buildings;
    const tri = state.dinos.find((d) => d.id === 100)!;
    expect(moveTargets(state, tri).map((p) => p.id)).toEqual([b!.id]);
    const wrong = gameReducer(state, { type: 'moveDino', id: 100, pen: meat!.id });
    expect(wrong.dinos.find((d) => d.id === 100)?.pen).toBe(a!.id);
    expect(ru(wrong.message)).toContain('нет места');
    // A full pen takes nobody.
    const full = {
      ...state,
      dinos: [
        ...state.dinos,
        dino(103, 'iguanodon', { pen: b!.id }),
        dino(104, 'iguanodon', { pen: b!.id }),
      ],
    };
    expect(moveTargets(full, tri)).toEqual([]);
    // Two babies already: a third baby may not come in, a grown-up may.
    const babies = {
      ...state,
      dinos: [
        ...state.dinos.filter((d) => d.id !== 102),
        dino(105, 'iguanodon', { pen: b!.id, meals: 0 }),
        dino(106, 'iguanodon', { pen: b!.id, meals: 0 }),
        dino(107, 'triceratops', { pen: a!.id, meals: 0 }),
      ],
    };
    expect(
      moveTargets(
        babies,
        babies.dinos.find((d) => d.id === 107)!,
      ),
    ).toEqual([]);
    expect(moveTargets(babies, tri).map((p) => p.id)).toEqual([b!.id]);
  });
});

describe('the farm board and dinosaur cards', () => {
  it('the board stands outside the farm and opens with E; a dinosaur opens its card', () => {
    const state = twoPens();
    const board = farmLink(state, plot).spots.find((f) => f.use === 'board')!;
    const p = { x: board.area.minX, z: board.area.minZ };
    const r = plot.rect;
    expect(p.x < r.minX || p.x > r.maxX || p.z < r.minZ || p.z > r.maxZ).toBe(true);
    const open = gameReducer(state, actionFor({ type: 'farmUse', id: 0, use: 'board' }));
    expect(open.farmMenu).toEqual({ kind: 'board' });
    const spots = farmDinoSpots(state, new Map([[100, { x: 1, z: 2 }]]));
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ id: 100, use: 'dino' });
    const card = gameReducer(state, actionFor({ type: 'farmUse', id: 100, use: 'dino' }));
    expect(card.farmMenu).toEqual({ kind: 'dino', id: 100 });
    expect(gameReducer(card, { type: 'farmMenu', menu: null }).farmMenu).toBeNull();
    // Only farm dinosaurs have a card.
    const stranger = gameReducer(state, { type: 'farmMenu', menu: { kind: 'dino', id: 999 } });
    expect(stranger.farmMenu).toBeNull();
  });

  it('rides the dinosaur of the card', () => {
    let state = built(starred(), 'penMeat', 1, 1);
    const pen = state.farm.buildings[0]!;
    state = {
      ...state,
      dinos: [dino(200, 'raptor', { pen: pen.id }), dino(201, 'raptor', { pen: pen.id })],
    };
    state = gameReducer(state, { type: 'ride', id: 201 });
    expect(state.riding).toBe(201);
    state = gameReducer(state, { type: 'ride', id: 200 });
    expect(state.riding).toBe(200);
    state = gameReducer(state, { type: 'ride', id: 200 });
    expect(state.riding).toBeNull();
  });

  it('an old save gets a closed farm menu', () => {
    const game = twoPens();
    const old: Partial<GameState> = { ...game };
    delete old.farmMenu;
    const text = encodeSave(old as GameState, createSim(createWorld(SEED)), 0);
    expect(decodeSave(text)?.game.farmMenu).toBeNull();
  });
});

describe('pen alerts', () => {
  it('an empty feeder, no water and no room for a baby show over a pen', () => {
    const state = twoPens();
    const [a, b] = state.farm.buildings;
    expect(penAlerts(state, a!)).toEqual(expect.arrayContaining(['food', 'water']));
    const fed = { ...a!, stock: 8 };
    const watered = built(
      { ...state, farm: { ...state.farm, buildings: [fed, b!] } },
      'trough',
      2,
      2,
    );
    expect(penAlerts(watered, fed)).not.toContain('food');
    expect(penAlerts(watered, fed)).not.toContain('water');
    // An egg is coming, but the pen is full.
    const full = {
      ...watered,
      dinos: [...watered.dinos, dino(110, 'iguanodon', { pen: fed.id })],
    };
    expect(penAlerts(full, { ...fed, timer: 5 })).toContain('room');
    // A pen with nobody in it needs nothing.
    expect(penAlerts({ ...state, dinos: [] }, a!)).toEqual([]);
  });
});

describe('the farm grows', () => {
  it('more stars make it bigger; buildings stay where they stand in the world', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    state = built(state, 'garden', 10, 10);
    const before = state.farm.buildings.map((b) => worldRect(farmPlotOf(state), b));
    expect(growByStars(1)).toBe(0);
    expect(growByStars(2)).toBe(1);
    expect(growByStars(4)).toBe(2);
    const grown = growFarm(state, 2);
    expect(grown.farm.grow).toBe(2);
    expect(gridSize(farmPlotOf(grown))).toBe(gridSize(plot) + 4);
    expect(grown.farm.buildings.map((b) => worldRect(farmPlotOf(grown), b))).toEqual(before);
    // Never beyond the biggest farm, never smaller.
    expect(growFarm(grown, 99).farm.grow).toBe(FARM_GROW_MAX);
    expect(growFarm(grown, 1)).toBe(grown);
  });

  it('a star that grows the farm says so', () => {
    const state = { ...rich(), farm: { ...rich().farm, stars: 1 } };
    const next = refreshFarm({
      ...state,
      farm: { ...state.farm },
      dinos: [],
    });
    expect(next.farm.grow).toBe(0);
    const two = growFarm({ ...state, farm: { ...state.farm, stars: 2 } }, growByStars(2));
    expect(two.farm.grow).toBe(1);
  });

  it('the shop sells land from one star, dearer each time, until the farm is biggest', () => {
    const start = rich();
    let city: GameState = { ...start, screen: 'city', coins: 5000 };
    expect(shopPrice(city, 'land', 1)).toBeNull();
    city = { ...city, farm: { ...city.farm, stars: 1 } };
    const prices: number[] = [];
    for (let k = 0; k < FARM_GROW_MAX; k++) {
      prices.push(shopPrice(city, 'land', 1) ?? 0);
      city = gameReducer(city, { type: 'buy', item: 'land' });
    }
    expect(city.farm.grow).toBe(FARM_GROW_MAX);
    expect(prices[1]).toBeGreaterThan(prices[0]!);
    expect(shopPrice(city, 'land', 1)).toBeNull();
    const coins = city.coins;
    city = gameReducer(city, { type: 'buy', item: 'land' });
    expect(city.coins).toBe(coins);
    expect(ru(city.message)).toContain('самая большая');
  });

  it('a building can stand on the new land', () => {
    const state = growFarm(rich(), 2);
    const next = built(state, 'penPlants', 0, 0);
    expect(next.farm.buildings).toHaveLength(1);
    expect(built(rich(), 'penPlants', gridSize(plot), 0).farm.buildings).toHaveLength(0);
  });
});

describe('metal', () => {
  it('the shop sells metal, a little dearer every three packs', () => {
    let city: GameState = { ...rich(), screen: 'city', coins: 5000, metal: 0 };
    const first = shopPrice(city, 'metal', 1)!;
    for (let k = 0; k < 3; k++) city = gameReducer(city, { type: 'buy', item: 'metal' });
    expect(city.metal).toBe(9);
    expect(shopPrice(city, 'metal', 1)).toBe(first + 2);
    for (let k = 0; k < 60; k++) city = gameReducer(city, { type: 'buy', item: 'metal' });
    expect(shopPrice(city, 'metal', 1)).toBe(METAL_MAX_PRICE);
  });

  // Builds many chunks: slow when the computer is busy with other work.
  it('ruins far from home have more metal', { timeout: 30_000 }, () => {
    const world = createWorld(SEED);
    const { home } = world.landmarks;
    const piles = (near: boolean) =>
      world
        .chunksNear(home, 900)
        .flatMap((c) => c.debris)
        .filter((d) => Math.hypot(d.x - home.x, d.z - home.z) > FAR_METAL_DISTANCE + 20 !== near);
    const avg = (list: { metal: number }[]) =>
      list.reduce((s, d) => s + d.metal, 0) / Math.max(1, list.length);
    const near = piles(true);
    const far = piles(false);
    expect(near.length).toBeGreaterThan(3);
    expect(far.length).toBeGreaterThan(3);
    expect(avg(far)).toBeGreaterThan(avg(near) + 0.5);
  });

  it('the guide says where homeless dinosaurs live and where to get metal', () => {
    let state = built(starred(), 'penPlants', 1, 1);
    state = { ...state, farm: { ...state.farm, stars: 2 }, dinos: [dino(300, 'trex')], metal: 0 };
    expect(ru(nextGoal(state))).toContain('металла');
    state = { ...state, metal: 50 };
    expect(ru(nextGoal(state))).toContain('без дома');
  });
});
