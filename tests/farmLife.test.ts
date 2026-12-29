import { describe, expect, it } from 'vitest';

import { isPen, penFor } from '@/game/farm/catalog';
import {
  farmStats,
  GARDEN_SECONDS,
  happiness,
  nextStarGoals,
  refreshFarm,
  starsFor,
  tickFarm,
} from '@/game/farm/farm';
import {
  BREED_SECONDS,
  DIG_COINS,
  GUARD_BONUS,
  JOBS,
  MAX_EGGS,
  MUSIC_BONUS,
  PTERO_COINS,
} from '@/game/farm/jobs';
import { worldRect, type Rot } from '@/game/farm/layout';
import { visitorRoute } from '@/game/farm/visitors';
import { farmPlot, gameReducer, mountOf } from '@/game/game';
import {
  claimQuest,
  newQuest,
  QUEST_COUNT,
  questDone,
  questProgress,
  questText,
  type Quest,
} from '@/game/quests';
import { createRng, type Rng } from '@/game/rng';
import { HATCH_STEPS } from '@/game/species';
import type { Dino, GameState, Species } from '@/game/types';
import { speedAt } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { openForest } from './helpers';
import { ru } from './text';

const fixed = (value: number): Rng => ({ next: () => value, seed: 1 });

function farm(...items: [GameState['farm']['buildings'][number]['kind'], number, number, Rot?][]) {
  let state = openForest({ coins: 900, planks: 900, metal: 900 });
  for (const [kind, i, j, rot = 0] of items) {
    state = gameReducer(
      { ...state, farm: { ...state.farm, stars: Math.max(2, state.farm.stars) } },
      { type: 'build', kind, i, j, rot },
    );
  }
  expect(state.farm.buildings).toHaveLength(items.length);
  return state;
}

let nextDino = 500;
const grownUp = (species: Species, extra: Partial<Dino> = {}): Dino => ({
  id: nextDino++,
  species,
  meals: 3,
  color: 'normal',
  pen: null,
  fullness: 1,
  work: 0,
  made: 0,
  ...extra,
});

/** Moves dinosaurs in and keeps every feeder full. */
function withDinos(state: GameState, ...dinos: Dino[]): GameState {
  const next = refreshFarm({ ...state, dinos: [...state.dinos, ...dinos] });
  return fill(next);
}

const fill = (state: GameState): GameState => ({
  ...state,
  farm: {
    ...state.farm,
    buildings: state.farm.buildings.map((b) => (isPen(b.kind) ? { ...b, stock: 10 } : b)),
  },
});

function live(state: GameState, seconds: number, rng: Rng = fixed(0.5)): GameState {
  let next = state;
  for (let t = 0; t < seconds; t += 2) next = fill(tickFarm(next, 2, rng));
  return next;
}

/** A pen with water and toys: dinosaurs in it are happy. */
const happyPen = (kind: 'penPlants' | 'penMeat' | 'penPool' = 'penPlants') =>
  farm([kind, 2, 2], ['trough', 3, 3], ['playground', 4, 4]);

describe('jobs of the new kinds', () => {
  it('sea reptiles live in a pool, others by what they eat', () => {
    expect(penFor('plesio')).toBe('penPool');
    expect(penFor('mosa')).toBe('penPool');
    expect(penFor('stegosaurus')).toBe('penPlants');
    expect(penFor('baryonyx')).toBe('penMeat');
    const pool = withDinos(happyPen('penPool'), grownUp('ichthyo'));
    expect(pool.dinos[0]?.pen).toBe(pool.farm.buildings[0]?.id);
  });

  it('a fisher brings fish 🍖, a digger finds coins 🪙', () => {
    const fisher = withDinos(happyPen('penPool'), grownUp('plesio'));
    const fished = live(fisher, JOBS.plesio.every ?? 0);
    expect(fished.food).toBeGreaterThanOrEqual(fisher.food + 1);
    const digger = withDinos(happyPen(), grownUp('pachy'));
    const dug = live(digger, JOBS.pachy.every ?? 0);
    expect(dug.coins).toBe(digger.coins + DIG_COINS);
  });

  it('a musician cheers everybody up 🎺', () => {
    const quiet = withDinos(happyPen(), grownUp('longneck'), grownUp('longneck'));
    const before = happiness(quiet.dinos[0]!, quiet.farm, quiet.dinos).score;
    const loud = withDinos(quiet, grownUp('paraso'));
    const h = happiness(loud.dinos[0]!, loud.farm, loud.dinos);
    expect(h.music).toBe(true);
    expect(h.score).toBe(Math.min(100, before + MUSIC_BONUS));
  });
});

describe('dinosaur jobs', () => {
  it('a happy longneck picks fruit 🥕, a hungry one does not', () => {
    const start = withDinos(happyPen(), grownUp('longneck'));
    const after = live(start, JOBS.longneck.every ?? 0);
    expect(after.veg).toBe(start.veg + 1);
    expect(after.dinos[0]!.made).toBe(1);

    // Hungry and sad (empty feeder): no work.
    let sad = withDinos(farm(['penPlants', 2, 2]), grownUp('longneck', { fullness: 0 }));
    sad = {
      ...sad,
      farm: { ...sad.farm, buildings: sad.farm.buildings.map((b) => ({ ...b, stock: 0 })) },
      dinos: sad.dinos.map((d) => ({ ...d, fullness: 0 })),
    };
    expect(happiness(sad.dinos[0]!, sad.farm, sad.dinos).score).toBeLessThan(50);
    for (let t = 0; t < 100; t += 2) sad = tickFarm(sad, 2, fixed(0.5));
    expect(sad.veg).toBe(0);
  });

  it('babies do not work, and dinosaurs without a pen do not either', () => {
    const baby = withDinos(happyPen(), grownUp('longneck', { meals: 0 }));
    expect(live(baby, 60).dinos[0]!.made).toBe(0);
    const homeless = withDinos(farm(['garden', 2, 2]), grownUp('longneck'));
    expect(live(homeless, 60).veg).toBe(0);
  });

  it('a pterodactyl brings coins 🪙', () => {
    const start = withDinos(happyPen('penMeat'), grownUp('ptero'));
    const after = live(start, JOBS.ptero.every ?? 0);
    expect(after.coins).toBe(start.coins + PTERO_COINS);
  });

  it('a raptor finds eggs, but the nest does not overflow', () => {
    const start = withDinos(happyPen('penMeat'), grownUp('raptor'));
    const after = live(start, JOBS.raptor.every ?? 0);
    expect(after.eggs).toHaveLength(1);
    expect(after.eggs[0]).toMatchObject({ stepsLeft: HATCH_STEPS, color: 'normal' });
    const full = {
      ...start,
      eggs: Array.from({ length: MAX_EGGS }, (_, i) => ({ ...after.eggs[0]!, id: 900 + i })),
    };
    expect(live(full, (JOBS.raptor.every ?? 0) * 2).eggs).toHaveLength(MAX_EGGS);
    // While that egg waits in the nest, the raptor finds no more.
    expect(live(after, (JOBS.raptor.every ?? 0) * 3).eggs).toHaveLength(1);
    // Nor while somebody on the farm has no pen.
    const homeless = withDinos(start, grownUp('ankylo'));
    expect(homeless.dinos.some((d) => d.pen === null)).toBe(true);
    expect(live(homeless, (JOBS.raptor.every ?? 0) * 2).eggs).toHaveLength(0);
  });

  it('a triceratops ploughs: carrots grow faster', () => {
    const plain = withDinos(
      farm(['penPlants', 2, 2], ['trough', 3, 3], ['garden', 10, 2]),
      grownUp('longneck'),
    );
    const ploughed = withDinos(
      farm(['penPlants', 2, 2], ['trough', 3, 3], ['garden', 10, 2]),
      grownUp('triceratops'),
    );
    const seconds = Math.ceil((GARDEN_SECONDS / 1.5 + 2) / 2) * 2;
    const garden = (s: GameState) => s.farm.buildings.find((b) => b.kind === 'garden')!.stock;
    expect(garden(live(plain, seconds))).toBe(0);
    expect(garden(live(ploughed, seconds))).toBe(1);
  });

  it('an ankylosaurus on guard makes everybody calmer', () => {
    const one = withDinos(farm(['penPlants', 2, 2]), grownUp('longneck'));
    const guarded = withDinos(one, grownUp('ankylo'));
    const before = happiness(one.dinos[0]!, one.farm, one.dinos);
    const after = happiness(guarded.dinos[0]!, guarded.farm, guarded.dinos);
    expect(after.safe).toBe(true);
    expect(after.score).toBe(before.score + GUARD_BONUS);
  });
});

describe('babies on the farm', () => {
  it('two happy grown-ups of one kind lay an egg', () => {
    const start = withDinos(happyPen(), grownUp('longneck'), grownUp('longneck'));
    expect(live(start, BREED_SECONDS - 10).eggs).toHaveLength(0);
    const after = live(start, BREED_SECONDS + 2);
    expect(after.eggs).toHaveLength(1);
    expect(after.eggs[0]!.species).toBe('longneck');
    expect(ru(after.message)).toContain('💕');
  });

  it('wait while an egg or a homeless one of their kind is around', () => {
    const start = withDinos(happyPen(), grownUp('longneck'), grownUp('longneck'));
    const laid = live(start, BREED_SECONDS + 2);
    expect(laid.eggs).toHaveLength(1);
    // The egg is still in the nest: no second one, however long they wait.
    expect(live(laid, BREED_SECONDS * 3).eggs).toHaveLength(1);
    // A homeless baby of their kind: still no egg.
    const baby: Dino = { ...grownUp('longneck'), meals: 0, pen: null };
    const homeless = { ...laid, eggs: [], dinos: [...laid.dinos, baby] };
    expect(live(homeless, BREED_SECONDS * 3).eggs).toHaveLength(0);
    // Another kind waiting does not stop them.
    const other = { ...laid, eggs: [{ ...laid.eggs[0]!, species: 'trex' as const }] };
    expect(live(other, BREED_SECONDS + 2).eggs).toHaveLength(2);
  });

  it('different kinds or one dinosaur alone do not', () => {
    const mixed = withDinos(happyPen(), grownUp('longneck'), grownUp('triceratops'));
    expect(live(mixed, BREED_SECONDS * 2).eggs).toHaveLength(0);
    const alone = withDinos(happyPen(), grownUp('longneck'));
    expect(live(alone, BREED_SECONDS * 2).eggs).toHaveLength(0);
  });

  it('a baby may get a parent’s rare colour, and it hatches with it', () => {
    const start = withDinos(
      happyPen(),
      grownUp('longneck', { color: 'gold' }),
      grownUp('longneck'),
    );
    const after = live(start, BREED_SECONDS + 2, fixed(0.1));
    expect(after.eggs[0]!.color).toBe('gold');
    const hatched = gameReducer(
      { ...after, eggs: [{ ...after.eggs[0]!, stepsLeft: 1 }] },
      { type: 'walk', steps: 1 },
    );
    expect(hatched.dinos.at(-1)).toMatchObject({ species: 'longneck', color: 'gold', meals: 0 });
    // A plain couple usually has a plain baby.
    const plain = withDinos(happyPen(), grownUp('longneck'), grownUp('longneck'));
    expect(live(plain, BREED_SECONDS + 2, fixed(0.5)).eggs[0]!.color).toBe('normal');
  });
});

describe('visitors', () => {
  const zoo = (...dinos: Species[]) =>
    withDinos(
      farm(
        ['penMeat', 2, 2],
        ['trough', 3, 3],
        ['penPlants', 10, 2],
        ['kassa', 2, 10],
        ['flowers', 6, 10],
      ),
      ...dinos.map((s) => grownUp(s)),
    );

  it('come only when there is a ticket booth and dinosaurs to see', () => {
    const noKassa = withDinos(happyPen(), grownUp('longneck'));
    expect(live(noKassa, 200).farm.visitors).toBe(0);
    const empty = farm(['kassa', 2, 10]);
    expect(live(empty, 200).farm.visitors).toBe(0);
    const after = live(zoo('longneck'), 200);
    expect(after.farm.visitors).toBeGreaterThan(2);
    const kassa = after.farm.buildings.find((b) => b.kind === 'kassa')!;
    expect(kassa.stock).toBeGreaterThan(0);
  });

  it('pay into the ticket booth; E collects the coins', () => {
    const after = live(zoo('longneck', 'ptero'), 120);
    const kassa = after.farm.buildings.find((b) => b.kind === 'kassa')!;
    const coins = after.coins;
    const taken = gameReducer(after, { type: 'farmUse', id: kassa.id });
    expect(taken.coins).toBe(coins + kassa.stock);
    expect(taken.farm.buildings.find((b) => b.kind === 'kassa')!.stock).toBe(0);
    expect(gameReducer(taken, { type: 'farmUse', id: kassa.id }).coins).toBe(taken.coins);
  });

  it('pay more to see a T-rex, and more species bring more visitors', () => {
    const till = (s: GameState) => s.farm.buildings.find((b) => b.kind === 'kassa')!.stock;
    const one = live(zoo('longneck'), 240);
    const star = live(zoo('longneck', 'trex'), 240);
    expect(star.farm.visitors).toBeGreaterThan(one.farm.visitors);
    expect(till(star) / star.farm.visitors).toBeGreaterThan(till(one) / one.farm.visitors);
  });

  it('count for the farm stars from the third star on', () => {
    const stats = { dinos: 5, species: 5, buildings: 9, happy: 60, rare: 0, visitors: 0 };
    expect(starsFor(stats)).toBe(2);
    expect(starsFor({ ...stats, visitors: 5 })).toBe(3);
    expect(nextStarGoals(stats, 2).some((g) => ru(g.text).includes('Посетителей') && !g.done)).toBe(
      true,
    );
    // Paths are not buildings for the stars.
    const paths = farm(['path', 2, 2], ['path', 2, 3]);
    expect(farmStats(paths).buildings).toBe(0);
  });
});

describe('quests', () => {
  const city = (state: GameState) => gameReducer(state, { type: 'enterCity' });

  it('a new game has three different quests from three people', () => {
    const state = openForest();
    expect(state.quests).toHaveLength(QUEST_COUNT);
    expect(new Set(state.quests.map((q) => q.from)).size).toBe(QUEST_COUNT);
    const keys = state.quests.map((q) => `${q.kind}/${q.species}/${q.building}`);
    expect(new Set(keys).size).toBe(QUEST_COUNT);
    for (const q of state.quests) expect(ru(questText(q)).length).toBeGreaterThan(5);
  });

  it('catching counts only what was caught after the quest was given', () => {
    let state = openForest();
    state = gameReducer(state, { type: 'caught', species: 'raptor', color: 'normal', baby: false });
    const q: Quest = {
      ...newQuest(state, createRng(1), [], 999),
      kind: 'catch',
      species: 'raptor',
      building: null,
      amount: 1,
    };
    const given = { ...q, start: 1 };
    state = { ...state, quests: [given] };
    expect(questProgress(state, given)).toBe(0);
    state = gameReducer(state, { type: 'caught', species: 'trex', color: 'normal', baby: false });
    expect(questDone(state, given)).toBe(false);
    state = gameReducer(state, { type: 'caught', species: 'raptor', color: 'normal', baby: true });
    expect(questDone(state, given)).toBe(true);
  });

  it('hatching, growing, building and puzzles are counted', () => {
    let state = farm(['penPlants', 2, 2]);
    expect(state.tally.built.penPlants).toBe(1);
    state = {
      ...state,
      eggs: [{ id: 77, species: 'longneck', stepsLeft: 1, rare: false, color: 'normal' }],
    };
    state = gameReducer(state, { type: 'walk', steps: 1 });
    expect(state.tally.hatched).toBe(1);
    state = fill(state);
    for (let t = 0; t < 1200 && state.tally.grown === 0; t += 2)
      state = fill(gameReducer(state, { type: 'farmTick', seconds: 2 }));
    expect(state.tally.grown).toBe(1);
  });

  it('a delivery takes the carrots and gives the reward and a new quest', () => {
    let state = openForest({ veg: 10 });
    const q: Quest = {
      id: 999,
      kind: 'veg',
      from: 'zoya',
      species: null,
      building: null,
      amount: 4,
      start: 0,
      reward: { coins: 12, planks: 3, metal: 0, darts: 0 },
    };
    state = city({ ...state, quests: [q, ...state.quests.slice(1)] });
    const done = gameReducer(state, { type: 'claimQuest', id: 999 });
    expect(done.veg).toBe(6);
    expect(done.coins).toBe(state.coins + 12);
    expect(done.planks).toBe(state.planks + 3);
    // Quests give no eggs any more.
    expect(done.eggs).toHaveLength(state.eggs.length);
    expect(done.quests).toHaveLength(QUEST_COUNT);
    expect(done.quests.some((x) => x.id === 999)).toBe(false);
    expect(ru(done.message)).toContain('Спасибо');
  });

  it('an unfinished quest stays and says what is missing', () => {
    const state = openForest({ veg: 1 });
    const q: Quest = {
      id: 999,
      kind: 'veg',
      from: 'masha',
      species: null,
      building: null,
      amount: 4,
      start: 0,
      reward: { coins: 12, planks: 0, metal: 0, darts: 0 },
    };
    const next = claimQuest({ ...state, quests: [q] }, 999, createRng(3));
    expect(next.quests).toEqual([q]);
    expect(next.veg).toBe(1);
    expect(ru(next.message)).toContain('1 из 4');
  });

  it('never asks for something impossible on a new farm', () => {
    for (let seed = 1; seed < 40; seed++) {
      const state = openForest();
      const q = newQuest(state, createRng(seed), [], 1);
      expect(['visitors']).not.toContain(q.kind);
      if (q.kind === 'build') expect(q.building).not.toBe('kassa');
      if (q.kind === 'catch') expect(['trex', 'spino']).not.toContain(q.species);
    }
  });
});

describe('riding', () => {
  it('needs a grown-up raptor or longneck from the farm', () => {
    const none = gameReducer(openForest(), { type: 'ride' });
    expect(none.riding).toBeNull();
    expect(ru(none.message)).toContain('раптор');
    const baby = withDinos(happyPen('penMeat'), grownUp('raptor', { meals: 0 }));
    expect(gameReducer(baby, { type: 'ride' }).riding).toBeNull();
  });

  it('prefers the fast raptor; R again climbs down', () => {
    const state = withDinos(
      farm(['penPlants', 2, 2], ['penMeat', 10, 2]),
      grownUp('longneck'),
      grownUp('raptor'),
    );
    const on = gameReducer(state, { type: 'ride' });
    expect(mountOf(on)).toBe('raptor');
    expect(ru(on.message)).toContain('R — слезть');
    const off = gameReducer(on, { type: 'ride' });
    expect(off.riding).toBeNull();
    const longneck = withDinos(farm(['penPlants', 2, 2]), grownUp('longneck'));
    expect(mountOf(gameReducer(longneck, { type: 'ride' }))).toBe('longneck');
  });

  it('a raptor is fast; a longneck walks through water', () => {
    const world = createWorld(42);
    const land = world.landmarks.home;
    expect(speedAt(world, land, false, 'raptor')).toBeGreaterThan(2 * speedAt(world, land, false));
    let water: { x: number; z: number } | null = null;
    for (let x = -400; x < 400 && !water; x += 4)
      for (let z = -400; z < 400 && !water; z += 4) if (world.height(x, z) < -2) water = { x, z };
    expect(water).not.toBeNull();
    if (!water) return;
    expect(speedAt(world, water, false, 'longneck')).toBeGreaterThan(speedAt(world, water, false));
    expect(speedAt(world, water, false, 'longneck')).toBe(speedAt(world, land, false, 'longneck'));
  });
});

describe('the visitors’ walk', () => {
  it('goes from the entrance to the ticket booth, past every pen and back, never through walls', () => {
    const state = farm(
      ['penPlants', 2, 2],
      ['penMeat', 10, 2],
      ['kassa', 6, 12],
      ['fountain', 14, 12],
    );
    const plot = farmPlot(42);
    expect(visitorRoute(plot, farm(['penPlants', 2, 2]).farm.buildings)).toEqual([]);
    const route = visitorRoute(plot, state.farm.buildings);
    expect(route[0]).toMatchObject({ x: plot.entrance.x, z: plot.entrance.z });
    expect(route.at(-1)).toMatchObject({ x: plot.entrance.x, z: plot.entrance.z });
    const stops = route.flatMap((p) => (p.stop ? [p.stop] : []));
    expect(stops[0]).toEqual({ kind: 'kassa' });
    const pens = state.farm.buildings.filter((b) => b.kind.startsWith('pen')).map((b) => b.id);
    expect(stops.slice(1).map((s) => (s.kind === 'pen' ? s.id : 0))).toEqual(pens);
    const walls = state.farm.buildings
      .filter((b) => b.kind !== 'path')
      .map((b) => worldRect(plot, b));
    for (const p of route.slice(1, -1)) {
      for (const r of walls) {
        expect(p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ).toBe(false);
      }
    }
  });

  it('likes paths: a path tile on the way is used', () => {
    const plot = farmPlot(42);
    const base = farm(['penPlants', 2, 2], ['kassa', 12, 12]);
    const plain = visitorRoute(plot, base.farm.buildings);
    const tiles = plain.slice(3, 8).map((p) => ({
      i: Math.floor((p.x - plot.rect.minX) / 2),
      j: Math.floor((p.z - plot.rect.minZ) / 2),
    }));
    let withPaths = base;
    for (const t of tiles) {
      withPaths = gameReducer(withPaths, { type: 'build', kind: 'path', i: t.i, j: t.j, rot: 0 });
    }
    const paths = withPaths.farm.buildings.filter((b) => b.kind === 'path');
    expect(paths.length).toBeGreaterThan(0);
    const route = visitorRoute(plot, withPaths.farm.buildings);
    const onPath = route.filter((p) =>
      paths.some((b) => {
        const r = worldRect(plot, b);
        return p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ;
      }),
    );
    expect(onPath.length).toBeGreaterThan(0);
  });
});
