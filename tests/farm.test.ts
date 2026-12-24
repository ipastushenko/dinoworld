import { describe, expect, it } from 'vitest';

import { openBuild, previewBuild } from '@/game/farm/buildMode';
import { ITEM, PEN_CAPACITY } from '@/game/farm/catalog';
import {
  assignPens,
  EAT_BELOW,
  farmLink,
  farmStats,
  GARDEN_MAX,
  GARDEN_SECONDS,
  happiness,
  HUNGER_SECONDS,
  moodEmoji,
  nextStarGoals,
  starsFor,
  tickFarm,
} from '@/game/farm/farm';
import {
  CELL,
  centerOf,
  gateCells,
  gatePoint,
  gridSize,
  placementProblem,
  sizeOf,
  solidRects,
  spotAhead,
  type FarmBuilding,
  type Rot,
} from '@/game/farm/layout';
import { farmPlot, gameReducer } from '@/game/game';
import { MEALS_TO_GROW } from '@/game/species';
import type { Dino, GameState, Species } from '@/game/types';
import { dist } from '@/game/world3d/geometry';
import {
  createSim,
  nearestInteraction,
  NO_INPUT,
  stepSim,
  type SimEvent,
} from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { openForest } from './helpers';
import { ru } from './text';

const SEED = 42;
const world = createWorld(SEED);
const plot = farmPlot(SEED);
const rng = { next: () => 0.5, seed: 1 };

const rich = (overrides: Partial<GameState> = {}) =>
  openForest({ coins: 500, planks: 500, metal: 500, ...overrides });

function built(state: GameState, kind: FarmBuilding['kind'], i: number, j: number, rot: Rot = 0) {
  return gameReducer(state, { type: 'build', kind, i, j, rot });
}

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

describe('the farm plot', () => {
  it('lies next to home on flat open ground, away from roads', () => {
    expect(world.landmarks.farm).toEqual(plot);
    const home = world.landmarks.home;
    expect(dist(plot, home)).toBeLessThan(60);
    const level = world.height(plot.x, plot.z);
    for (let x = plot.rect.minX; x <= plot.rect.maxX; x += 4)
      for (let z = plot.rect.minZ; z <= plot.rect.maxZ; z += 4) {
        expect(Math.abs(world.height(x, z) - level)).toBeLessThan(0.3);
        expect(world.roadDistance({ x, z })).toBeGreaterThan(4);
      }
    const inside = (p: { x: number; z: number }) =>
      p.x > plot.rect.minX && p.x < plot.rect.maxX && p.z > plot.rect.minZ && p.z < plot.rect.maxZ;
    for (const c of world.chunksNear(plot, plot.half + 10)) {
      expect(c.trees.filter(inside)).toEqual([]);
      expect(c.buildings.filter(inside)).toEqual([]);
      expect(c.dinoSpots.filter(inside)).toEqual([]);
    }
    expect(gridSize(plot)).toBe((plot.half * 2) / CELL);
  });
});

describe('placing buildings', () => {
  const pen = { kind: 'penPlants' as const, i: 2, j: 2, rot: 0 as Rot };

  it('keeps buildings on the farm and apart', () => {
    const n = gridSize(plot);
    expect(placementProblem(plot, [], pen)).toBeNull();
    expect(placementProblem(plot, [], { ...pen, i: n - 2 })).toBe('outside');
    expect(placementProblem(plot, [], { ...pen, i: -1 })).toBe('outside');
    const b: FarmBuilding = { id: 1, ...pen, stock: 0, timer: 0 };
    expect(placementProblem(plot, [b], { ...pen, i: 4 })).toBe('blocked');
    expect(placementProblem(plot, [b], { ...pen, i: 7 })).toBeNull();
  });

  it('turning swaps the sides', () => {
    expect(sizeOf('garden', 0)).toEqual({ w: 3, d: 2 });
    expect(sizeOf('garden', 1)).toEqual({ w: 2, d: 3 });
  });

  it('water and toys go inside a pen, but not on its gate or feeder', () => {
    const b: FarmBuilding = { id: 1, ...pen, stock: 0, timer: 0 };
    const trough = { kind: 'trough' as const, rot: 0 as Rot };
    expect(placementProblem(plot, [b], { ...trough, i: 3, j: 3 })).toBeNull();
    // Half in, half out.
    expect(placementProblem(plot, [b], { ...trough, rot: 1, i: 1, j: 3 })).toBe('blocked');
    const g = gateCells(b);
    expect(placementProblem(plot, [b], { ...trough, i: g.inside.i0, j: g.inside.j0 - 1 })).toBe(
      'gate',
    );
    // A garden may not go inside a pen at all.
    expect(placementProblem(plot, [b], { kind: 'garden', rot: 0, i: 3, j: 3 })).toBe('blocked');
    // Nothing solid right outside the gate.
    expect(placementProblem(plot, [b], { kind: 'tree', rot: 0, ...cellOf(g.outside) })).toBe(
      'gate',
    );
  });

  it('the gate faces the way the pen is turned', () => {
    for (const rot of [0, 1, 2, 3] as Rot[]) {
      const b = { ...pen, rot };
      const c = centerOf(plot, b);
      const gate = gatePoint(plot, b);
      const dir = [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ][rot] as [number, number];
      expect(Math.sign(gate.x - c.x)).toBe(dir[0]);
      expect(Math.sign(gate.z - c.z)).toBe(dir[1]);
    }
  });

  it('puts the preview in front of the hero', () => {
    const hero = { x: plot.x, z: plot.z, angle: 0 };
    const spot = spotAhead(plot, 'trough', 0, hero);
    const c = centerOf(plot, spot);
    expect(c.z).toBeGreaterThan(hero.z + 1);
    expect(Math.abs(c.x - hero.x)).toBeLessThanOrEqual(CELL);
  });
});

const cellOf = (c: { i0: number; j0: number }) => ({ i: c.i0, j: c.j0 });

describe('building and taking away', () => {
  it('pays for buildings and gives everything back when one is removed', () => {
    let state = rich();
    state = built(state, 'penPlants', 2, 2);
    expect(state.farm.buildings).toHaveLength(1);
    expect(state.coins).toBe(500 - ITEM.penPlants.cost.coins);
    expect(state.planks).toBe(500 - ITEM.penPlants.cost.planks);
    const id = state.farm.buildings[0]!.id;
    state = gameReducer(state, { type: 'demolish', id });
    expect(state.farm.buildings).toEqual([]);
    expect(state).toMatchObject({ coins: 500, planks: 500 });
  });

  it('refuses without money, before the stars, or on a bad spot', () => {
    const poor = built(openForest(), 'penPlants', 2, 2);
    expect(poor.farm.buildings).toEqual([]);
    expect(ru(poor.message)).toContain('🪵8');
    const early = built(rich(), 'penMeat', 2, 2);
    expect(early.farm.buildings).toEqual([]);
    expect(ru(early.message)).toContain('1 ⭐');
    const outside = built(rich(), 'penPlants', 40, 2);
    expect(outside.farm.buildings).toEqual([]);
  });

  it('a new game has enough for the first pen', () => {
    const state = gameReducer(
      { ...rich(), coins: 10, planks: 8 },
      { type: 'build', kind: 'penPlants', i: 2, j: 2, rot: 0 },
    );
    expect(state.farm.buildings).toHaveLength(1);
  });

  it('shows in the build preview why a spot does not work', () => {
    const state = rich();
    const hero = { x: plot.x, z: plot.z, angle: 0 };
    expect(previewBuild(state, plot, { ...openBuild(), kind: 'penPlants' }, hero).ok).toBe(true);
    const far = { x: plot.x + 200, z: plot.z, angle: 0 };
    expect(
      ru(previewBuild(state, plot, { ...openBuild(), kind: 'penPlants' }, far).text),
    ).toContain('ферме');
    expect(previewBuild(state, plot, { ...openBuild(), kind: 'penMeat' }, hero).ok).toBe(false);
    expect(previewBuild(state, plot, { ...openBuild(), kind: 'remove' }, hero).ok).toBe(false);
  });
});

describe('dinosaurs move in', () => {
  it('a caught dinosaur moves into a pen for its food, and the farm gets a star', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    expect(state.farm.stars).toBe(0);
    state = gameReducer(state, {
      type: 'caught',
      species: 'triceratops',
      color: 'normal',
      baby: false,
    });
    const tri = state.dinos.at(-1)!;
    expect(tri.pen).toBe(state.farm.buildings[0]!.id);
    expect(state.farm.stars).toBe(1);
    expect(ru(state.message)).toContain('звезду');
    // A raptor eats meat: it waits for a predator pen.
    state = gameReducer(state, { type: 'caught', species: 'raptor', color: 'normal', baby: false });
    expect(state.dinos.at(-1)!.pen).toBeNull();
    expect(ru(state.message)).toContain('загон для хищников');
    state = built(state, 'penMeat', 10, 2);
    expect(state.dinos.at(-1)!.pen).toBe(state.farm.buildings[1]!.id);
  });

  it('a pen holds three, and friends of a kind live together', () => {
    const pens: FarmBuilding[] = [
      { id: 1, kind: 'penPlants', i: 0, j: 0, rot: 0, stock: 0, timer: 0 },
      { id: 2, kind: 'penPlants', i: 8, j: 0, rot: 0, stock: 0, timer: 0 },
    ];
    const dinos = [
      dino(1, 'longneck', { pen: 2 }),
      dino(2, 'triceratops'),
      dino(3, 'longneck'),
      dino(4, 'ankylo'),
      dino(5, 'ankylo'),
      dino(6, 'ankylo'),
      dino(7, 'ankylo'),
    ];
    const placed = assignPens(dinos, pens);
    expect(placed.find((d) => d.id === 3)!.pen).toBe(2);
    for (const p of pens)
      expect(placed.filter((d) => d.pen === p.id).length).toBeLessThanOrEqual(PEN_CAPACITY);
    expect(placed.filter((d) => d.pen === null)).toHaveLength(1);
  });

  it('dinosaurs leave a pen that is taken away', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    state = gameReducer(state, {
      type: 'caught',
      species: 'longneck',
      color: 'normal',
      baby: false,
    });
    state = gameReducer(state, { type: 'demolish', id: state.farm.buildings[0]!.id });
    expect(state.dinos[0]!.pen).toBeNull();
    // Stars stay: what was opened stays open.
    expect(state.farm.stars).toBe(1);
  });
});

describe('farm life', () => {
  function farmWith(...kinds: [FarmBuilding['kind'], number, number][]) {
    let state = rich();
    for (const [kind, i, j] of kinds)
      state = built({ ...state, farm: { ...state.farm, stars: 2 } }, kind, i, j);
    return state;
  }

  it('dinosaurs get hungry and eat from the feeder; babies grow', () => {
    let state = farmWith(['penPlants', 2, 2]);
    state = gameReducer(state, {
      type: 'caught',
      species: 'triceratops',
      color: 'normal',
      baby: true,
    });
    state = { ...state, veg: 4 };
    const pen = state.farm.buildings[0]!;
    state = gameReducer(state, { type: 'farmUse', id: pen.id });
    expect(state.farm.buildings[0]!.stock).toBe(4);
    expect(state.veg).toBe(0);
    for (let t = 0; t < HUNGER_SECONDS * 2; t += 2) state = tickFarm(state, 2, rng);
    const baby = state.dinos[0]!;
    expect(baby.meals).toBeGreaterThanOrEqual(1);
    expect(state.farm.buildings[0]!.stock).toBeLessThan(4);
    // With an empty feeder a dinosaur gets hungry, but nothing worse happens.
    state = {
      ...state,
      farm: { ...state.farm, buildings: state.farm.buildings.map((b) => ({ ...b, stock: 0 })) },
    };
    for (let t = 0; t < HUNGER_SECONDS * 2; t += 2) state = tickFarm(state, 2, rng);
    expect(state.dinos[0]!.fullness).toBe(0);
    expect(state.dinos).toHaveLength(1);
    const h = happiness(state.dinos[0]!, state.farm, state.dinos);
    expect(moodEmoji(h.score, h.fed)).toBe('😢');
    expect(EAT_BELOW).toBeGreaterThan(0);
  });

  it('carrots grow on a bed and fish in a pond', () => {
    let state = farmWith(['garden', 2, 2], ['pond', 8, 2]);
    for (let t = 0; t < GARDEN_SECONDS * (GARDEN_MAX + 2); t += 2) state = tickFarm(state, 2, rng);
    const [garden, pond] = state.farm.buildings;
    expect(garden!.stock).toBe(GARDEN_MAX);
    state = gameReducer(state, { type: 'farmUse', id: garden!.id });
    expect(state.veg).toBe(GARDEN_MAX);
    const food = state.food;
    state = gameReducer(state, { type: 'farmUse', id: pond!.id });
    expect(state.food).toBeGreaterThan(food);
  });

  it('an incubator hatches eggs without walking', () => {
    let state = farmWith(['incubator', 2, 2]);
    state = {
      ...state,
      eggs: [{ id: 99, species: 'raptor', stepsLeft: 3, rare: false, color: 'normal' }],
    };
    for (let t = 0; t < 30; t += 2) state = tickFarm(state, 2, rng);
    expect(state.eggs).toEqual([]);
    expect(state.dinos.map((d) => d.id)).toContain(99);
    expect(state.dinopedia.raptor).toEqual(['normal']);
  });

  it('water, toys, a friend and pretty things make dinosaurs happier', () => {
    let state = farmWith(['penPlants', 2, 2]);
    state = gameReducer(state, {
      type: 'caught',
      species: 'longneck',
      color: 'normal',
      baby: false,
    });
    const lonely = happiness(state.dinos[0]!, state.farm, state.dinos).score;
    state = farmWith(
      ['penPlants', 2, 2],
      ['trough', 3, 3],
      ['playground', 4, 4],
      ['flowers', 8, 3],
      ['tree', 8, 4],
    );
    state = gameReducer(state, {
      type: 'caught',
      species: 'longneck',
      color: 'normal',
      baby: false,
    });
    state = gameReducer(state, { type: 'caught', species: 'longneck', color: 'gold', baby: false });
    const h = happiness(state.dinos[0]!, state.farm, state.dinos);
    expect(h).toMatchObject({ water: true, play: true, friend: true, beauty: 2 });
    expect(h.score).toBe(100);
    expect(h.score).toBeGreaterThan(lonely);
  });
});

describe('stars', () => {
  it('follow the goals one after another', () => {
    const none = { dinos: 0, species: 0, buildings: 0, happy: 0, rare: 0, visitors: 0 };
    expect(starsFor(none)).toBe(0);
    expect(starsFor({ ...none, dinos: 1, species: 1, buildings: 1 })).toBe(1);
    // Lots of dinosaurs but sad ones: still one star.
    expect(
      starsFor({ dinos: 20, species: 12, buildings: 30, happy: 10, rare: 5, visitors: 99 }),
    ).toBe(1);
    expect(
      starsFor({ dinos: 20, species: 12, buildings: 30, happy: 90, rare: 5, visitors: 99 }),
    ).toBe(5);
    const goals = nextStarGoals({ ...none, dinos: 1, species: 1, buildings: 1 }, 1);
    expect(goals.map((g) => g.done)).toEqual([false, false, false, false]);
    // The sixth star waits for the Dark Town.
    const best = { dinos: 30, species: 30, buildings: 30, happy: 95, rare: 9, visitors: 99 };
    expect(starsFor(best)).toBe(5);
    expect(starsFor(best, true)).toBe(6);
    expect(nextStarGoals(none, 5).map((g) => g.text.key)).toEqual(['goal.dark']);
    expect(nextStarGoals(none, 5, true).length).toBeGreaterThan(3);
    expect(nextStarGoals(none, 6, true)).toEqual([]);
  });

  it('counts only dinosaurs that live in pens', () => {
    let state = built(rich(), 'penPlants', 2, 2);
    state = gameReducer(state, { type: 'caught', species: 'raptor', color: 'gold', baby: false });
    expect(farmStats(state)).toMatchObject({ dinos: 0, rare: 0, buildings: 1 });
  });
});

describe('the farm in the 3D world', () => {
  function walkTo(
    state: GameState,
    from: { x: number; z: number },
    angle: number,
    seconds: number,
  ) {
    const link = farmLink(state, plot);
    let sim = { ...createSim(world), hero: { ...from, angle, moving: false, running: false } };
    const events: SimEvent[] = [];
    for (let t = 0; t < seconds; t += 0.05) {
      const r = stepSim(world, sim, { ...NO_INPUT, forward: 1 }, 0.05, rng, undefined, link);
      sim = r.sim;
      events.push(...r.events);
    }
    return { sim, events, link };
  }

  it('fences stop the hero, the gate lets the hero in', () => {
    const state = built(rich(), 'penPlants', 6, 6);
    const pen = state.farm.buildings[0]!;
    const c = centerOf(plot, pen);
    const gate = gatePoint(plot, pen);
    // From the back side towards the middle: the fence is in the way.
    const back = { x: c.x, z: c.z - 8 };
    const blocked = walkTo(state, back, 0, 2).sim.hero;
    expect(blocked.z).toBeLessThan(c.z - 4.5);
    // Through the gate it is easy.
    const front = { x: gate.x, z: gate.z + 4 };
    const inside = walkTo(state, front, Math.PI, 1.2).sim.hero;
    expect(inside.z).toBeLessThan(gate.z - 1);
    expect(solidRects(plot, pen).length).toBe(5);
  });

  it('E at the gate fills the feeder; the farm ticks every two seconds', () => {
    let state = built(rich({ veg: 3 }), 'penPlants', 6, 6);
    const pen = state.farm.buildings[0]!;
    const gate = gatePoint(plot, pen);
    const link = farmLink(state, plot);
    const sim = {
      ...createSim(world),
      hero: { ...gate, z: gate.z + 1, angle: Math.PI, moving: false, running: false },
    };
    const near = nearestInteraction(world, sim, link);
    expect(near).toMatchObject({ kind: 'farm', id: pen.id });
    const r = stepSim(world, sim, { ...NO_INPUT, interact: true }, 0.05, rng, undefined, link);
    const use = r.events.find((e) => e.type === 'farmUse');
    expect(use).toEqual({ type: 'farmUse', id: pen.id, use: 'building' });
    state = gameReducer(state, { type: 'farmUse', id: pen.id });
    expect(state.farm.buildings[0]!.stock).toBe(3);
    const ticks = walkTo(state, { x: plot.x, z: plot.z }, 0, 4.1).events.filter(
      (e) => e.type === 'farmTick',
    );
    expect(ticks).toHaveLength(2);
  });
});

it('the farm is a green meadow', () => {
  for (const w of [world, createWorld(7919), createWorld(5)]) {
    const p = w.landmarks.farm;
    expect(w.biome(p.x, p.z)).toBe('meadow');
    expect(w.biome(p.rect.minX + 1, p.rect.maxZ - 1)).toBe('meadow');
  }
});
