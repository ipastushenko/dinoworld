import { describe, expect, it } from 'vitest';

import { HOME_PRICE_FACTOR, PUZZLE_REWARD, SHOP_ITEMS, shopPrice } from '@/game/city';
import { BABIES_PER_PEN, FARM_ITEMS, ITEM, PEN_CAPACITY, type FarmKind } from '@/game/farm/catalog';
import { refreshFarm } from '@/game/farm/farm';
import { MAX_EGGS } from '@/game/farm/jobs';
import { gameReducer, GOLD_DARTS, GOLD_NETS, type GameAction } from '@/game/game';
import { isAdult } from '@/game/nest';
import { FREE_COINS } from '@/game/poachers';
import { PUZZLE_INFO, type PuzzleKind } from '@/game/puzzles';
import type { Quest } from '@/game/quests';
import { createRng, randomInt, type Rng } from '@/game/rng';
import { ALL_SPECIES } from '@/game/species';
import type { Dino, GameState, Species } from '@/game/types';
import { CLOUD_DARTS } from '@/game/world3d/hunt';

import { openForest } from './helpers';

const RESOURCES = ['coins', 'darts', 'nets', 'planks', 'metal', 'food', 'veg', 'feasts'] as const;
type Resource = (typeof RESOURCES)[number];

const wallet = (s: GameState) =>
  Object.fromEntries(RESOURCES.map((r) => [r, s[r]])) as Record<Resource, number>;

/** What changed in the wallet (only the resources that moved). */
function delta(before: GameState, after: GameState): Partial<Record<Resource, number>> {
  const out: Partial<Record<Resource, number>> = {};
  for (const r of RESOURCES) if (after[r] !== before[r]) out[r] = after[r] - before[r];
  return out;
}

const rich = (extra: Partial<GameState> = {}) =>
  openForest({ coins: 500, planks: 200, metal: 200, food: 20, veg: 20, feasts: 3, ...extra });

const withStars = (s: GameState, stars: number) => ({ ...s, farm: { ...s.farm, stars } });

/** Builds at the first free spot it finds (the plot is big; most spots are free). */
function buildAnywhere(state: GameState, kind: FarmKind): GameState {
  for (let i = 1; i < 30; i += 2) {
    for (let j = 1; j < 30; j += 2) {
      const next = gameReducer(state, { type: 'build', kind, i, j, rot: 0 });
      if (next.farm.buildings.length > state.farm.buildings.length) return next;
    }
  }
  throw new Error(`no room for ${kind}`);
}

let nextId = 5000;
const dino = (species: Species, extra: Partial<Dino> = {}): Dino => ({
  id: nextId++,
  species,
  meals: 3,
  color: 'normal',
  pen: null,
  fullness: 1,
  work: 0,
  made: 0,
  ...extra,
});

describe('spending takes exactly the price, never more, never below zero', () => {
  it('every building costs what the catalogue says, and removing it gives it all back', () => {
    for (const item of FARM_ITEMS) {
      const start = withStars(rich(), 5);
      const built = buildAnywhere(start, item.kind);
      expect(delta(start, built)).toEqual(
        Object.fromEntries(
          (['coins', 'planks', 'metal'] as const)
            .filter((r) => item.cost[r] > 0)
            .map((r) => [r, -item.cost[r]]),
        ),
      );
      const b = built.farm.buildings.at(-1);
      const back = gameReducer(built, { type: 'demolish', id: b?.id ?? -1 });
      expect(wallet(back)).toEqual(wallet(start));
    }
  });

  it('without enough, nothing is built and nothing is paid', () => {
    for (const item of FARM_ITEMS) {
      if (item.cost.coins + item.cost.planks + item.cost.metal === 0) continue;
      const poor = withStars(openForest({ coins: 0, planks: 0, metal: 0 }), 5);
      const after = gameReducer(poor, { type: 'build', kind: item.kind, i: 3, j: 3, rot: 0 });
      expect(after.farm.buildings).toHaveLength(0);
      expect(wallet(after)).toEqual(wallet(poor));
      expect(after.message?.key).toBe('msg.build.cost');
    }
  });

  it('a locked building costs nothing', () => {
    const locked = FARM_ITEMS.find((i) => i.stars > 0);
    if (!locked) return;
    const start = withStars(rich(), 0);
    const after = gameReducer(start, { type: 'build', kind: locked.kind, i: 3, j: 3, rot: 0 });
    expect(wallet(after)).toEqual(wallet(start));
  });

  it('the shop takes the price and gives what it sells; no coins, no sale', () => {
    const gives: Record<string, Partial<Record<Resource, number>>> = {
      meat: { food: 3 },
      veg: { veg: 3 },
      feast: { feasts: 1 },
      darts: { darts: 20 },
      metal: { metal: 3 },
      rareEgg: {},
      land: {},
      wideBrush: {},
      strongShovel: {},
    };
    for (const item of SHOP_ITEMS) {
      const start = rich();
      const city = {
        ...start,
        screen: 'city' as const,
        farm: { ...start.farm, stars: 2 },
        arch: { ...start.arch, tools: true },
      };
      const price = shopPrice(city, item.id, HOME_PRICE_FACTOR) ?? 0;
      const after = gameReducer(city, { type: 'buy', item: item.id });
      expect(delta(city, after)).toEqual({ coins: -price, ...gives[item.id] });
      if (item.id === 'rareEgg') expect(after.eggs).toHaveLength(city.eggs.length + 1);
      if (item.id === 'land') expect(after.farm.grow).toBe(city.farm.grow + 1);
      const broke = { ...city, coins: price - 1 };
      const none = gameReducer(broke, { type: 'buy', item: item.id });
      expect(wallet(none)).toEqual(wallet(broke));
      expect(none.eggs).toEqual(broke.eggs);
    }
  });

  it('a feeder takes only what fits and only what you have', () => {
    let s = buildAnywhere(rich({ veg: 2 }), 'penPlants');
    const pen = s.farm.buildings[0];
    if (!pen) return;
    s = gameReducer(s, { type: 'farmUse', id: pen.id });
    expect(s.veg).toBe(0);
    expect(s.farm.buildings[0]?.stock).toBe(2);
    const again = gameReducer(s, { type: 'farmUse', id: pen.id });
    expect(wallet(again)).toEqual(wallet(s));
    expect(again.message?.key).toBe('msg.feeder.noVeg');
  });

  it('feeding a baby takes one meal of its diet; a feast takes one feast', () => {
    const baby = dino('raptor', { meals: 0 });
    const city = { ...rich({ dinos: [baby], food: 1 }), screen: 'city' as const };
    const fed = gameReducer(city, { type: 'feed', dinoId: baby.id });
    expect(delta(city, fed)).toEqual({ food: -1 });
    const hungry = gameReducer(fed, { type: 'feed', dinoId: baby.id });
    expect(wallet(hungry)).toEqual(wallet(fed));
    const feast = gameReducer(fed, { type: 'feast', dinoId: baby.id });
    expect(delta(fed, feast)).toEqual({ feasts: -1 });
    // A grown-up needs neither.
    const grown = gameReducer(feast, { type: 'feed', dinoId: baby.id });
    expect(wallet(grown)).toEqual(wallet(feast));
  });

  it('darts, the cloud and nets never go below zero', () => {
    let s = openForest({ darts: 1, nets: 0 });
    s = gameReducer(s, { type: 'dartFired' });
    expect(s.darts).toBe(0);
    s = gameReducer(s, { type: 'dartFired' });
    expect(s.darts).toBe(0);
    s = gameReducer({ ...s, darts: CLOUD_DARTS + 1 }, { type: 'cloudThrown' });
    expect(s.darts).toBe(1);
    s = gameReducer(s, { type: 'cloudThrown' });
    expect(s.darts).toBe(0);
    s = gameReducer(s, { type: 'trapPlaced' });
    expect(s.nets).toBe(0);
  });
});

describe('rewards give exactly what they promise', () => {
  it('crates and pickups', () => {
    const s = openForest();
    expect(delta(s, gameReducer(s, { type: 'pickupDarts', amount: 4 }))).toEqual({ darts: 4 });
    expect(delta(s, gameReducer(s, { type: 'pickupFood', kind: 'berry' }))).toEqual({ veg: 1 });
    expect(delta(s, gameReducer(s, { type: 'pickupFood', kind: 'meat' }))).toEqual({ food: 1 });
    expect(delta(s, gameReducer(s, { type: 'pickupMaterials', planks: 3, metal: 2 }))).toEqual({
      planks: 3,
      metal: 2,
    });
  });

  it('golden crates: three upgrades, then nets and darts', () => {
    let s = openForest();
    const deltas = [];
    for (let k = 0; k < 4; k++) {
      const next = gameReducer(s, { type: 'goldCrate' });
      deltas.push(delta(s, next));
      s = next;
    }
    expect(s.upgrades).toEqual({ range: true, cloud: true, net: true });
    expect(deltas[2]).toEqual({ nets: GOLD_NETS });
    expect(deltas[3]).toMatchObject({ darts: GOLD_DARTS });
  });

  it('a solved puzzle at work pays its reward once', () => {
    for (const kind of Object.keys(PUZZLE_INFO) as PuzzleKind[]) {
      let s: GameState = { ...openForest(), screen: 'city' };
      s = gameReducer(s, { type: 'startPuzzle', kind, difficulty: 'easy' });
      const before = s.coins;
      for (let k = 0; k < 3000 && !s.puzzle?.solved; k++) {
        const board = s.puzzle?.board;
        const index =
          board?.kind === 'lock' ? (board.lock.code[board.attempt.length] ?? 0) : k % 36;
        s = gameReducer(s, { type: 'puzzleMove', index });
      }
      if (!s.puzzle?.solved) continue; // a random walk does not solve every board
      const paid = s.coins - before;
      expect(paid).toBeGreaterThanOrEqual(PUZZLE_REWARD.easy);
      const again = gameReducer(s, { type: 'puzzleMove', index: 0 });
      expect(again.coins).toBe(s.coins);
    }
  });

  it('a delivery quest pays its reward and takes only the delivery', () => {
    const quest: Quest = {
      id: 77,
      kind: 'veg',
      from: 'masha',
      species: null,
      building: null,
      amount: 3,
      start: 0,
      reward: { coins: 11, planks: 2, metal: 1, darts: 4, egg: false },
    };
    const s: GameState = { ...openForest({ veg: 5 }), screen: 'city', quests: [quest] };
    const after = gameReducer(s, { type: 'claimQuest', id: 77 });
    expect(delta(s, after)).toEqual({ veg: -3, coins: 11, planks: 2, metal: 1, darts: 4 });
    // Not enough carrots: nothing changes hands.
    const short = { ...s, veg: 2 };
    expect(wallet(gameReducer(short, { type: 'claimQuest', id: 77 }))).toEqual(wallet(short));
  });

  it('freeing each camp pays its coins', () => {
    for (const camp of [0, 1, 2]) {
      const s = openForest();
      let open = gameReducer(s, { type: 'campVisit', camp, guards: 0 });
      const code =
        open.field?.puzzle.board.kind === 'lock' ? open.field.puzzle.board.lock.code : [];
      for (const sym of code) open = gameReducer(open, { type: 'fieldMove', index: sym });
      expect(open.coins - s.coins).toBe(FREE_COINS[camp]);
    }
  });
});

// --- Babies and pens --------------------------------------------------------------------

describe('babies leave room in a pen for grown-ups', () => {
  const babiesIn = (s: GameState, pen: number) =>
    s.dinos.filter((d) => d.pen === pen && !isAdult(d)).length;

  it('three babies: two move in, the third waits; a caught grown-up still fits', () => {
    const s = buildAnywhere(rich(), 'penPlants');
    const pen = s.farm.buildings[0]?.id ?? -1;
    const babies = [0, 1, 2].map(() => dino('longneck', { meals: 0 }));
    const moved = refreshFarm({ ...s, dinos: babies });
    expect(babiesIn(moved, pen)).toBe(BABIES_PER_PEN);
    expect(moved.dinos.filter((d) => d.pen === null)).toHaveLength(1);
    const caught = gameReducer(moved, {
      type: 'caught',
      species: 'triceratops',
      color: 'normal',
      baby: false,
    });
    expect(caught.dinos.at(-1)?.pen).toBe(pen);
    // When a baby grows up, the one waiting moves in.
    const grown = refreshFarm({
      ...caught,
      dinos: caught.dinos.map((d) => (d.id === babies[0]?.id ? { ...d, meals: 3 } : d)),
    });
    expect(grown.dinos.find((d) => d.id === babies[2]?.id)?.pen).toBe(null);
    expect(grown.dinos.filter((d) => d.pen === pen)).toHaveLength(PEN_CAPACITY);
  });

  it('an old save with three babies in one pen keeps only two of them there', () => {
    const s = buildAnywhere(rich(), 'penPlants');
    const pen = s.farm.buildings[0]?.id ?? -1;
    const babies = [0, 1, 2].map(() => dino('longneck', { meals: 0, pen }));
    const fixed = refreshFarm({ ...s, dinos: babies });
    expect(babiesIn(fixed, pen)).toBe(BABIES_PER_PEN);
  });

  it('a happy pair lays no egg while their pen has no room for the baby', () => {
    // A pen with water and toys inside (as in the farm-life tests).
    let s = withStars(rich(), 5);
    for (const [kind, i, j] of [
      ['penPlants', 2, 2],
      ['trough', 3, 3],
      ['playground', 4, 4],
    ] as const)
      s = gameReducer(s, { type: 'build', kind, i, j, rot: 0 });
    expect(s.farm.buildings).toHaveLength(3);
    const pen = s.farm.buildings[0]?.id ?? -1;
    s = refreshFarm({
      ...s,
      dinos: [dino('longneck', { pen }), dino('longneck', { pen })],
    });
    const parents = new Set(s.dinos.map((d) => d.id));
    // Keep the feeder full and the eggs hatching, for a long time.
    let most = 0;
    for (let t = 0; t < 4000; t += 10) {
      s = {
        ...s,
        farm: {
          ...s.farm,
          buildings: s.farm.buildings.map((b) => (b.id === pen ? { ...b, stock: 10 } : b)),
        },
      };
      s = gameReducer(s, { type: 'farmTick', seconds: 10 });
      s = gameReducer(s, { type: 'walk', steps: 20 });
      // The babies stay little (nobody grows up), so only the limit makes room.
      s = { ...s, dinos: s.dinos.map((d) => (parents.has(d.id) ? d : { ...d, meals: 0 })) };
      expect(babiesIn(s, pen)).toBeLessThanOrEqual(BABIES_PER_PEN);
      most = Math.max(most, babiesIn(s, pen));
      expect(s.dinos.filter((d) => d.pen === pen).length).toBeLessThanOrEqual(PEN_CAPACITY);
    }
    // Two parents and one baby fill the pen; no more babies pile up outside it.
    expect(most).toBe(1);
    expect(s.dinos.filter((d) => d.pen === null)).toHaveLength(0);
  });
});

// --- A random game ------------------------------------------------------------------------

const KINDS = FARM_ITEMS.map((i) => i.kind);

function randomAction(s: GameState, rng: Rng): GameAction {
  const any = <T>(list: readonly T[]): T | undefined => list[randomInt(rng, list.length)];
  const dinoId = any(s.dinos)?.id ?? 0;
  const buildingId = any(s.farm.buildings)?.id ?? 0;
  const options: (() => GameAction)[] = [
    () => ({ type: 'walk', steps: 1 + randomInt(rng, 30) }),
    () => ({ type: 'pickupDarts', amount: 1 + randomInt(rng, 5) }),
    () => ({ type: 'pickupFood', kind: rng.next() < 0.5 ? 'berry' : 'meat' }),
    () => ({ type: 'pickupMaterials', planks: randomInt(rng, 4), metal: randomInt(rng, 3) }),
    () => ({ type: 'dartFired' }),
    () => ({ type: 'cloudThrown' }),
    () => ({ type: 'trapPlaced' }),
    () => ({
      type: 'caught',
      species: any(ALL_SPECIES) ?? 'raptor',
      color: 'normal',
      baby: rng.next() < 0.3,
    }),
    () => ({ type: 'goldCrate' }),
    () => ({
      type: 'build',
      kind: any(KINDS) ?? 'garden',
      i: randomInt(rng, 24),
      j: randomInt(rng, 24),
      rot: 0,
    }),
    () => ({ type: 'demolish', id: buildingId }),
    () => ({ type: 'farmUse', id: buildingId }),
    () => ({ type: 'farmTick', seconds: 5 + randomInt(rng, 60) }),
    () => ({ type: s.screen === 'city' ? 'leaveCity' : 'enterCity' }),
    () => ({ type: 'feed', dinoId }),
    () => ({ type: 'feast', dinoId }),
    () => ({ type: 'buy', item: any(SHOP_ITEMS)?.id ?? 'meat' }),
    () => ({ type: 'claimQuest', id: any(s.quests)?.id ?? 0 }),
    () => ({ type: 'campVisit', camp: randomInt(rng, 4), guards: randomInt(rng, 2) }),
    () => ({ type: 'fieldMove', index: randomInt(rng, 25) }),
    () => ({ type: 'closeField' }),
    () => ({ type: 'nightfall' }),
    () => ({ type: 'raidArrived', id: s.poachers.raid?.id ?? 0 }),
  ];
  return (any(options) ?? options[0])?.() ?? { type: 'walk', steps: 1 };
}

function checkRules(s: GameState, before: GameState) {
  for (const r of RESOURCES) {
    expect(Number.isInteger(s[r]), r).toBe(true);
    expect(s[r], r).toBeGreaterThanOrEqual(0);
  }
  const ids = [...s.dinos.map((d) => d.id), ...s.eggs.map((e) => e.id)];
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(s.farm.buildings.map((b) => b.id)).size).toBe(s.farm.buildings.length);
  for (const b of s.farm.buildings) {
    const inside = s.dinos.filter((d) => d.pen === b.id);
    expect(inside.length).toBeLessThanOrEqual(PEN_CAPACITY);
    expect(inside.filter((d) => !isAdult(d)).length).toBeLessThanOrEqual(BABIES_PER_PEN);
    expect(b.stock).toBeGreaterThanOrEqual(0);
  }
  expect(s.farm.stars).toBeGreaterThanOrEqual(before.farm.stars);
  // The farm itself never lays more than the nest holds (bought and found eggs come on top).
  if (s.eggs.length > before.eggs.length && before.eggs.length >= MAX_EGGS) {
    expect(s.eggs.length - before.eggs.length).toBeLessThanOrEqual(1);
  }
}

describe('a random game keeps the rules', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    it(`seed ${seed}`, () => {
      const rng = createRng(seed);
      let s = withStars(openForest({ coins: 60, planks: 40, metal: 10 }), 0);
      for (let step = 0; step < 600; step++) {
        const action = randomAction(s, rng);
        const next = gameReducer(s, action);
        checkRules(next, s);
        s = next;
      }
    });
  }
});

it('nothing in the catalogue is free and unlocked at the same time by mistake', () => {
  for (const item of FARM_ITEMS) {
    expect(ITEM[item.kind]).toBe(item);
    const total = item.cost.coins + item.cost.planks + item.cost.metal;
    expect(total).toBeGreaterThan(0);
  }
});
