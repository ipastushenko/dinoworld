import { describe, expect, it } from 'vitest';

import { DARK_STARS } from '@/game/farm/farm';
import type { Rot } from '@/game/farm/layout';
import { gameReducer } from '@/game/game';
import {
  campWay,
  createPoachers,
  DARK_CAMP,
  FREE_COINS,
  guardedCamps,
  nightFalls,
} from '@/game/poachers';
import {
  LOCK_ERASE,
  newLockPuzzle,
  pressLock,
  codesFitting,
  newDoorPuzzle,
} from '@/game/puzzles/lock';
import {
  E,
  isWiresSolved,
  newWires,
  poweredTiles,
  pressWire,
  turnTile,
  W,
  type WiresPuzzle,
} from '@/game/puzzles/wires';
import { questDone, type Quest } from '@/game/quests';
import { createRng, type Rng } from '@/game/rng';
import { LEGEND } from '@/game/species';
import type { Dino, GameState, Species } from '@/game/types';
import { outOfOrder, spawnDino, wakeYard } from '@/game/world3d/hunt';
import { createLandmarks } from '@/game/world3d/landmarks';

import { openForest } from './helpers';
import { ru } from './text';

const fixed = (value: number): Rng => ({ next: () => value, seed: 1 });

/** Directions as [bit, back bit, dx, dz]. */
const SIDES: [number, number, number, number][] = [
  [1, 4, 0, -1],
  [2, 8, 1, 0],
  [4, 1, 0, 1],
  [8, 2, -1, 0],
];

/** Finds turns of the tiles that carry the current from the battery to the door. */
function solveWires(p: WiresPuzzle): WiresPuzzle | null {
  const { size } = p;
  const last = size * size - 1;
  const turns = p.tiles.map(() => 0);
  const used = new Set<number>();
  const rotated = (mask: number, r: number) => {
    let m = mask;
    for (let k = 0; k < r; k++) m = turnTile(m);
    return m;
  };
  const walk = (cell: number, from: number): boolean => {
    used.add(cell);
    for (let r = 0; r < 4; r++) {
      const m = rotated(p.tiles[cell] ?? 0, r);
      if ((m & from) === 0) continue;
      turns[cell] = r;
      if (cell === last && (m & E) !== 0) return true;
      for (const [bit, back, dx, dz] of SIDES) {
        if ((m & bit) === 0 || bit === from) continue;
        const x = (cell % size) + dx;
        const z = Math.floor(cell / size) + dz;
        if (x < 0 || z < 0 || x >= size || z >= size) continue;
        const next = z * size + x;
        if (!used.has(next) && walk(next, back)) return true;
      }
    }
    used.delete(cell);
    return false;
  };
  if (!walk(0, W)) return null;
  return { ...p, tiles: p.tiles.map((t, i) => rotated(t, turns[i] ?? 0)) };
}

describe('"Fix the power" puzzle', () => {
  it('always starts broken and can always be fixed', () => {
    for (const size of [4, 5]) {
      for (let seed = 1; seed <= 25; seed++) {
        const p = newWires(size, createRng(seed));
        expect(isWiresSolved(p)).toBe(false);
        const fixedUp = solveWires(p);
        expect(fixedUp).not.toBeNull();
        if (fixedUp) expect(isWiresSolved(fixedUp)).toBe(true);
      }
    }
  });

  it('a press turns a tile a quarter clockwise; four presses bring it back', () => {
    const p: WiresPuzzle = { kind: 'wires', size: 2, tiles: [1 | 4, 1 | 2, 1 | 4, 1 | 2] };
    expect(turnTile(1 | 4)).toBe(2 | 8);
    let q: WiresPuzzle | null = p;
    for (let k = 0; k < 4; k++) q = q && pressWire(q, 0);
    expect(q?.tiles).toEqual(p.tiles);
    expect(pressWire(p, 9)).toBeNull();
  });

  it('the current runs only along joined wires', () => {
    // ─┐ on top, └─ wanted at the bottom-right: battery → (0) → (1) → (3) → door.
    const p: WiresPuzzle = { kind: 'wires', size: 2, tiles: [W | E, W | 4, 0, 1 | E] };
    expect([...poweredTiles(p)].sort()).toEqual([0, 1, 3]);
    expect(isWiresSolved(p)).toBe(true);
    const broken = { ...p, tiles: [W | E, 1 | E, 0, 1 | E] };
    expect([...poweredTiles(broken)]).toEqual([0]);
    expect(isWiresSolved(broken)).toBe(false);
  });
});

describe('the cage lock', () => {
  it('fills a try, can erase, and checks the code when the try is full', () => {
    const p = newLockPuzzle(createRng(5), 3);
    const [a = 0, b = 0, c = 0] = p.lock.code;
    const one = pressLock(p, a);
    expect(one?.tried).toBe(false);
    expect(one && pressLock(one.puzzle, a)).toBeNull(); // the same symbol twice is not allowed
    const erased = one && pressLock(one.puzzle, LOCK_ERASE);
    expect(erased?.puzzle.attempt).toEqual([]);
    expect(pressLock(p, LOCK_ERASE)).toBeNull();
    let q = p;
    for (const s of [a, b, c]) q = pressLock(q, s)?.puzzle ?? q;
    expect(q.lock.open).toBe(true);
    expect(q.lock.guesses).toHaveLength(1);
    expect(pressLock(q, a)).toBeNull();
  });
});

// --- Camps and raids ------------------------------------------------------------------

const build = (
  state: GameState,
  kind: GameState['farm']['buildings'][number]['kind'],
  i: number,
  j: number,
  rot: Rot = 0,
) =>
  gameReducer(
    { ...state, farm: { ...state.farm, stars: Math.max(3, state.farm.stars) } },
    {
      type: 'build',
      kind,
      i,
      j,
      rot,
    },
  );

let nextDino = 900;
const grown = (species: Species, extra: Partial<Dino> = {}): Dino => ({
  id: nextDino++,
  species,
  meals: 3,
  color: 'normal',
  pen: null,
  fullness: 0,
  work: 0,
  made: 0,
  ...extra,
});

/** A bare pen (no water, no toys, empty feeder) with two hungry dinosaurs: they are sad. */
function sadFarm(...extra: [GameState['farm']['buildings'][number]['kind'], number, number][]) {
  let state = openForest({ coins: 900, planks: 900, metal: 900 });
  state = build(state, 'penPlants', 2, 2);
  for (const [kind, i, j] of extra) state = build(state, kind, i, j);
  expect(state.farm.buildings).toHaveLength(1 + extra.length);
  const pen = state.farm.buildings[0]?.id ?? 0;
  return {
    ...state,
    farm: {
      ...state.farm,
      stars: 1,
      buildings: state.farm.buildings.map((b) => ({ ...b, stock: 0 })),
    },
    dinos: [grown('longneck', { pen }), grown('triceratops', { pen })],
    message: null,
  };
}

/** Solves whatever puzzle is open in the field. */
function solveField(state: GameState): GameState {
  const board = state.field?.puzzle.board;
  if (board?.kind === 'lock') {
    return board.lock.code.reduce(
      (s, sym) => gameReducer(s, { type: 'fieldMove', index: sym }),
      state,
    );
  }
  if (board?.kind === 'wires') {
    const solved = solveWires(board);
    let s = state;
    board.tiles.forEach((t, i) => {
      let m = t;
      while (m !== solved?.tiles[i]) {
        s = gameReducer(s, { type: 'fieldMove', index: i });
        m = turnTile(m);
      }
    });
    return s;
  }
  return state;
}

describe('poacher camps', () => {
  it('the same world always has the same captives', () => {
    expect(createPoachers(7)).toEqual(createPoachers(7));
    const camps = createPoachers(7).camps;
    expect(camps.map((c) => c.captives.length)).toEqual([2, 2, 3, 3]);
    expect(camps[DARK_CAMP]?.captives[0]?.color).toBe('gold');
  });

  it('awake guards keep the cage shut', () => {
    const state = gameReducer(openForest(), { type: 'campVisit', camp: 1, guards: 2 });
    expect(state.field).toBeNull();
    expect(state.message).toEqual({ key: 'msg.camp.guards', params: { n: 2 } });
  });

  it('with the guards asleep the lock opens the cage: dinosaurs go to the farm, coins too', () => {
    const start = openForest();
    const open = gameReducer(start, { type: 'campVisit', camp: 0, guards: 0 });
    expect(open.field?.goal).toEqual({ kind: 'camp', camp: 0 });
    expect(open.field?.puzzle.board.kind).toBe('lock');
    const done = solveField(open);
    const captives = start.poachers.camps[0]?.captives ?? [];
    expect(done.poachers.camps[0]).toEqual({ freed: true, captives: [] });
    expect(done.dinos.slice(-captives.length).map((d) => d.species)).toEqual(
      captives.map((c) => c.species),
    );
    expect(done.coins).toBe(start.coins + (FREE_COINS[0] ?? 0));
    expect(done.tally.freed).toBe(1);
    expect(done.message?.key).toBe('msg.camp.freed');
    expect(guardedCamps(done)).toEqual([1, 2]);
    // A freed camp is empty and peaceful.
    const again = gameReducer({ ...done, field: null }, { type: 'campVisit', camp: 0, guards: 0 });
    expect(again.message?.key).toBe('msg.camp.empty');
    expect(again.field).toBeNull();
  });

  it('the quest "free a camp" counts freed camps', () => {
    const start = openForest();
    const quest: Quest = {
      id: 1,
      from: 'masha',
      kind: 'free',
      species: null,
      building: null,
      amount: 1,
      start: start.tally.freed,
      reward: { coins: 20, planks: 0, metal: 0, darts: 0, egg: true },
    };
    const state = { ...start, quests: [quest] };
    expect(questDone(state, quest)).toBe(false);
    const done = solveField(gameReducer(state, { type: 'campVisit', camp: 2, guards: 0 }));
    expect(questDone(done, quest)).toBe(true);
  });

  it('a golden crate needs its power fixed first', () => {
    const open = gameReducer(openForest(), { type: 'crateLocked', id: 'x/b0' });
    expect(open.field?.puzzle.board.kind).toBe('wires');
    const done = solveField(open);
    expect(done.poachers.powered).toEqual({ 'x/b0': true });
    expect(done.message?.key).toBe('msg.crate.powered');
    // Powered crates do not ask again.
    const closed = gameReducer(done, { type: 'closeField' });
    expect(gameReducer(closed, { type: 'crateLocked', id: 'x/b0' }).field).toBeNull();
  });

  it('the Dark Town opens at five stars, and its cage is the finale', () => {
    const locked = gameReducer(openForest(), { type: 'campVisit', camp: DARK_CAMP, guards: 0 });
    expect(locked.message?.key).toBe('msg.dark.locked');
    const five = openForest();
    const ready = { ...five, farm: { ...five.farm, stars: DARK_STARS } };
    // 1. The gate: a hard wires puzzle; the yard guards are not out yet.
    expect(guardedCamps(ready)).not.toContain(DARK_CAMP);
    const gate = gameReducer(ready, { type: 'campVisit', camp: DARK_CAMP, guards: 0 });
    expect(gate.field?.goal).toEqual({ kind: 'gate' });
    expect(gate.field?.puzzle.board.kind).toBe('wires');
    expect(gate.field?.puzzle.difficulty).toBe('hard');
    const yard = gameReducer(solveField(gate), { type: 'closeField' });
    expect(yard.poachers.dark).toBe('yard');
    expect(yard.message?.key).toBe('msg.dark.gateOpen');
    expect(guardedCamps(yard)).toContain(DARK_CAMP);
    // 2. The yard: awake guards keep the tower shut.
    const awake = gameReducer(yard, { type: 'campVisit', camp: DARK_CAMP, guards: 2 });
    expect(awake.field).toBeNull();
    expect(awake.message?.key).toBe('msg.dark.yard');
    // 3. The chief's door: a lock with the guards' notes, which tell the code.
    const door = gameReducer(yard, { type: 'campVisit', camp: DARK_CAMP, guards: 0 });
    expect(door.poachers.dark).toBe('door');
    expect(door.field?.goal).toEqual({ kind: 'door' });
    const board = door.field?.puzzle.board;
    expect(board?.kind).toBe('lock');
    if (board?.kind !== 'lock') return;
    expect(codesFitting(board.clues ?? [])).toEqual([board.lock.code]);
    const tower = gameReducer(solveField(door), { type: 'closeField' });
    expect(tower.poachers.dark).toBe('tower');
    expect(tower.message?.key).toBe('msg.dark.doorOpen');
    // 4. The tower: a hard lock; behind it the legend.
    const open = gameReducer(tower, { type: 'campVisit', camp: DARK_CAMP, guards: 0 });
    expect(open.poachers.dark).toBe('tower');
    expect(open.field?.puzzle.board.kind).toBe('lock');
    expect(open.field?.puzzle.difficulty).toBe('hard');
    const won = solveField(open);
    expect(won.dinos.some((d) => d.species === LEGEND)).toBe(true);
    expect(won.dinopedia[LEGEND]).toEqual(['normal']);
    expect(won.poachers.won).toBe(true);
    expect(won.poachers.finale).toBe(true);
    expect(won.field).toBeNull();
    expect(won.message?.key).toBe('msg.won');
    expect(guardedCamps(won)).not.toContain(DARK_CAMP);
    expect(gameReducer(won, { type: 'closeFinale' }).poachers.finale).toBe(false);
    // After the finale there are no more raids.
    expect(nightFalls({ ...won, field: null }, fixed(0)).poachers.raid).toBeNull();
  });
});

describe('the Dark Town yard', () => {
  const guard = (species: Species, i: number, camp = DARK_CAMP) => ({
    ...spawnDino(
      { id: `guard/${camp}/${i}`, species, color: 'normal', baby: false, x: i, z: 0 },
      0,
      createRng(1),
    ),
    guard: camp,
  });

  it('wants its guards put to sleep from the smallest to the biggest', () => {
    const yard = ['raptor', 'dilopho', 'carno', 'trex'].map((s, i) => guard(s as Species, i));
    const [raptor, dilopho, , trex] = yard;
    // The raptor is the smallest: fine. The T-rex while the others are awake: wrong.
    expect(outOfOrder(yard, raptor!)).toBe(false);
    expect(outOfOrder(yard, trex!)).toBe(true);
    // With the raptor asleep the dilophosaurus is next.
    const one = yard.map((d) => (d.id === raptor!.id ? { ...d, mode: 'sleep' as const } : d));
    expect(outOfOrder(one, dilopho!)).toBe(false);
    expect(outOfOrder(one, trex!)).toBe(true);
    // A wrong dart wakes everyone up.
    const woken = wakeYard(one, 5);
    expect(woken.every((d) => d.mode === 'chase' && d.sleepiness === 0)).toBe(true);
    // Forest camps do not care about the order.
    const camp = [guard('raptor', 0, 2), guard('trex', 1, 2)];
    expect(outOfOrder(camp, camp[1]!)).toBe(false);
  });

  it('a new game starts the Dark Town at its gate', () => {
    expect(createPoachers(1).dark).toBe('gate');
  });
});

describe('night raids', () => {
  it('come only to a farm with a star and dinosaurs in pens', () => {
    expect(nightFalls(openForest(), fixed(0)).poachers.raid).toBeNull();
    const farm = sadFarm();
    expect(nightFalls(farm, fixed(0.99)).poachers.raid).toBeNull(); // unlucky roll: quiet night
    const night = nightFalls(farm, fixed(0));
    expect(night.poachers.raid).toMatchObject({ species: 'raptor' });
    expect(night.message?.key).toBe('msg.raid.coming');
    // One raid at a time.
    expect(nightFalls(night, fixed(0))).toBe(night);
  });

  it('sleeping the predator makes the poacher run away', () => {
    const night = nightFalls(sadFarm(), fixed(0));
    const id = night.poachers.raid?.id ?? -1;
    const after = gameReducer(night, { type: 'raidStopped', id });
    expect(after.poachers.raid).toBeNull();
    expect(after.dinos).toEqual(night.dinos);
    expect(after.message?.key).toBe('msg.raid.stopped');
  });

  it('an undefended farm loses only a sad dinosaur, and it waits in the camp', () => {
    const night = nightFalls(sadFarm(), fixed(0));
    const raid = night.poachers.raid;
    const after = gameReducer(night, { type: 'raidArrived', id: raid?.id ?? -1 });
    expect(after.dinos).toHaveLength(1);
    expect(after.message?.key).toBe('msg.raid.took');
    // The message says which way the camp is and how far.
    const text = ru(after.message);
    expect(text).toMatch(/на (севере|востоке|юге|западе), в \d+ м от фермы/);
    const way = campWay(night.worldSeed, raid?.camp ?? 0);
    const marks = createLandmarks(night.worldSeed);
    const c = marks.camps[raid?.camp ?? 0]!;
    expect(way.dist).toBe(Math.round(Math.hypot(c.x - marks.farm.x, c.z - marks.farm.z) / 10) * 10);
    const camp = after.poachers.camps[raid?.camp ?? 0];
    expect(camp?.freed).toBe(false);
    expect(camp?.captives.at(-1)?.species).toBe('longneck');
  });

  it('happy dinosaurs are not led away', () => {
    // Water, toys and a full feeder.
    const farm = sadFarm(['trough', 3, 3], ['playground', 4, 4]);
    const happy = {
      ...farm,
      dinos: farm.dinos.map((d) => ({ ...d, fullness: 1 })),
      farm: { ...farm.farm, buildings: farm.farm.buildings.map((b) => ({ ...b, stock: 10 })) },
    };
    const night = nightFalls(happy, fixed(0));
    const after = gameReducer(night, { type: 'raidArrived', id: night.poachers.raid?.id ?? -1 });
    expect(after.message?.key).toBe('msg.raid.happy');
    expect(after.dinos).toHaveLength(2);
  });

  it('a watchtower, a guard or a farm star guards the farm', () => {
    const tower = nightFalls(sadFarm(['tower', 8, 2]), fixed(0));
    const t = gameReducer(tower, { type: 'raidArrived', id: tower.poachers.raid?.id ?? -1 });
    expect(t.message?.key).toBe('msg.raid.tower');
    expect(t.dinos).toHaveLength(2);

    for (const [species, key] of [
      ['ankylo', 'msg.raid.guard'],
      ['stegosaurus', 'msg.raid.guard'],
      ['trex', 'msg.raid.star'],
      ['giganoto', 'msg.raid.star'],
    ] as const) {
      const farm = sadFarm();
      const pen = farm.dinos[0]?.pen ?? null;
      const guarded = { ...farm, dinos: [...farm.dinos, grown(species, { pen })] };
      const night = nightFalls(guarded, fixed(0));
      const after = gameReducer(night, { type: 'raidArrived', id: night.poachers.raid?.id ?? -1 });
      expect(after.message?.key).toBe(key);
      expect(after.dinos).toHaveLength(3);
    }
  });
});

describe('the chief’s door notes', () => {
  it('always tell exactly one code, and every note is needed', () => {
    for (let seed = 1; seed < 200; seed++) {
      const p = newDoorPuzzle(createRng(seed));
      const clues = p.clues ?? [];
      expect(codesFitting(clues)).toEqual([p.lock.code]);
      for (let i = 0; i < clues.length; i++) {
        expect(codesFitting(clues.filter((_, k) => k !== i)).length).toBeGreaterThan(1);
      }
      expect(clues.filter((c) => c.kind === 'at').length).toBeLessThanOrEqual(1);
      expect(clues.length).toBeLessThanOrEqual(7);
    }
  });
});
