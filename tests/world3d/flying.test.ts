import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';
import { createRng } from '@/game/rng';
import { MEALS_TO_GROW } from '@/game/species';
import type { Dino, GameState } from '@/game/types';
import { NO_GEAR, type Gear } from '@/game/world3d/hunt';
import { WATER_LEVEL } from '@/game/world3d/noise';
import {
  createSim,
  FLY_ALT,
  FLY_HIGH,
  heroAlt,
  inNets,
  isAirborne,
  NO_INPUT,
  OVER_WATER,
  overWater,
  stepSim,
  type SimEvent,
  type SimInput,
  type SimState,
} from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7919);
const quetzal: Gear = { ...NO_GEAR, darts: 10, mount: 'quetzal' };

/** Runs the sim for `seconds` with the same keys held, gathering the events. */
function run(sim: SimState, input: Partial<SimInput>, seconds: number, gear = quetzal) {
  const rng = createRng(3);
  const events: SimEvent[] = [];
  let s = sim;
  for (let t = 0; t < seconds; t += 0.05) {
    const r = stepSim(world, s, { ...NO_INPUT, ...input }, 0.05, rng, gear);
    s = r.sim;
    events.push(...r.events);
  }
  return { sim: s, events };
}

const start = createSim(world);

describe('flying on a pterosaur', () => {
  it('forward takes off and climbs to the usual height, Shift higher', () => {
    const up = run(start, { forward: 1 }, 5);
    expect(heroAlt(up.sim.hero)).toBeCloseTo(FLY_ALT, 0);
    expect(up.events.filter((e) => e.type === 'tookOff')).toHaveLength(1);
    const high = run(up.sim, { forward: 1, run: true }, 4);
    expect(heroAlt(high.sim.hero)).toBeCloseTo(FLY_HIGH, 0);
  });

  it('lands by itself when forward is let go, or at once with E', () => {
    const up = run(start, { forward: 1 }, 5).sim;
    const hover = run(up, {}, 1);
    expect(heroAlt(hover.sim.hero)).toBeGreaterThan(FLY_ALT - 1);
    const down = run(up, {}, 8);
    expect(heroAlt(down.sim.hero)).toBe(0);
    expect(down.events.some((e) => e.type === 'landed')).toBe(true);
    const e = run(up, { interact: true }, 0.05);
    const after = run(e.sim, {}, 4.5);
    expect(heroAlt(after.sim.hero)).toBe(0);
  });

  it('flies over walls and trees that stop a walker', () => {
    // Head straight at the home camp's fence and keep going.
    const gate = world.landmarks.home;
    const from = { x: gate.x + 60, z: gate.z };
    const at: SimState = { ...start, hero: { ...start.hero, ...from, angle: -Math.PI / 2 } };
    const up = run(at, { forward: 1 }, 3).sim;
    const flown = run(up, { forward: 1 }, 6).sim;
    const walked = run(at, { forward: 1 }, 9, NO_GEAR).sim;
    expect(Math.abs(flown.hero.x - from.x)).toBeGreaterThan(Math.abs(walked.hero.x - from.x));
    expect(Math.abs(flown.hero.x - from.x)).toBeGreaterThan(80);
  });

  it('no darts, clouds or nets from the sky: land first', () => {
    const up = run(start, { forward: 1 }, 4).sim;
    const shot = run(up, { forward: 1, fire: true }, 0.05);
    expect(shot.events.some((e) => e.type === 'landFirst')).toBe(true);
    expect(shot.events.some((e) => e.type === 'dartFired')).toBe(false);
  });

  it('picks up nothing by itself in the air: the berries wait until the hero lands', () => {
    const spot = world
      .chunksNear(start.hero, 120)
      .flatMap((c) => c.food)
      .find((f) => !overWater(world, f));
    expect(spot).toBeTruthy();
    if (!spot) return;
    const at = { ...start.hero, x: spot.x, z: spot.z };
    const flying = run({ ...start, hero: { ...at, alt: FLY_ALT } }, {}, 0.1);
    expect(flying.events.some((e) => e.type === 'food')).toBe(false);
    const walking = run({ ...start, hero: { ...at, alt: 0 } }, {}, 0.1, NO_GEAR);
    expect(walking.events.some((e) => e.type === 'food')).toBe(true);
  });

  it('turns away from the nets over the Dark Town', () => {
    const { dark } = world.landmarks;
    const r = dark.half * 1.6 + 16;
    const from = { x: dark.x - r, z: dark.z };
    const at: SimState = { ...start, hero: { ...start.hero, ...from, angle: Math.PI / 2 } };
    const up = run(at, {}, 0.05).sim;
    const air: SimState = { ...up, hero: { ...up.hero, alt: FLY_ALT, idle: 0 } };
    const tried = run(air, { forward: 1 }, 6);
    expect(inNets(world, tried.sim.hero)).toBe(false);
    expect(tried.events.some((e) => e.type === 'flyNets')).toBe(true);
  });

  it('climbing down in the air floats the hero softly to the ground', () => {
    const up = run(start, { forward: 1 }, 5).sim;
    const fall = run(up, {}, 5, NO_GEAR);
    expect(heroAlt(fall.sim.hero)).toBe(0);
  });

  it('a walker never leaves the ground, and an old hero without height is on it', () => {
    const walk = run(start, { forward: 1 }, 3, NO_GEAR);
    expect(heroAlt(walk.sim.hero)).toBe(0);
    expect(walk.sim.hero.alt).toBeUndefined();
  });
});

/** The deepest spot of a lake near the start, and a straight line out to its shore. */
function deepLake() {
  const home = world.landmarks.home;
  let best = { x: 0, z: 0, h: Infinity };
  for (let x = home.x - 600; x <= home.x + 600; x += 8) {
    for (let z = home.z - 600; z <= home.z + 600; z += 8) {
      const h = world.height(x, z);
      if (h < best.h) best = { x, z, h };
    }
  }
  return best;
}

describe('flying over a lake', () => {
  const lake = deepLake();
  const over: SimState = {
    ...start,
    hero: { ...start.hero, x: lake.x, z: lake.z, angle: 0, alt: FLY_ALT, idle: 0 },
  };

  it('there is a deep lake to test on', () => {
    expect(lake.h).toBeLessThan(WATER_LEVEL - 2);
    expect(overWater(world, lake)).toBe(true);
  });

  it('the height is over the water, not over the lake bottom', () => {
    const r = run(over, { forward: 1, turn: 0.4 }, 0.5);
    expect(heroAlt(r.sim.hero)).toBeCloseTo(FLY_ALT, 0);
  });

  it('letting go of forward or pressing E over water keeps the flyer low in the air', () => {
    const hint = (events: SimEvent[]) => events.filter((e) => e.type === 'flyWater').length;
    const letGo = run(over, {}, 8);
    expect(heroAlt(letGo.sim.hero)).toBeCloseTo(OVER_WATER, 1);
    expect(isAirborne(letGo.sim.hero)).toBe(true);
    expect(letGo.events.some((e) => e.type === 'landed')).toBe(false);
    expect(hint(letGo.events)).toBe(1);
    const e = run(over, { interact: true }, 0.05);
    expect(hint(e.events)).toBe(1);
    const after = run(e.sim, {}, 6);
    expect(isAirborne(after.sim.hero)).toBe(true);
    expect(hint(after.events)).toBe(0);
    // Turning about, Shift and turning again: never down in the water.
    let s = after.sim;
    for (const keys of [{ turn: 1 }, { run: true }, { turn: -1, forward: 0.01 }, {}]) {
      const r = run(s, keys, 2);
      s = r.sim;
      if (overWater(world, s.hero)) expect(isAirborne(s.hero)).toBe(true);
    }
  });

  it('flown to the shore, it lands as usual', () => {
    const low = run(over, {}, 8).sim;
    // Fly low to the shore: forward climbs, so look for dry land ahead and jump there.
    // The first stretch of dry land at least 12 m wide (not a strip between a lake and a river).
    const at = (d: number) => ({ x: lake.x, z: lake.z + d });
    let d = 0;
    while (d < 800 && [0, 6, 12].some((k) => overWater(world, at(d + k)))) d += 2;
    const dry = at(d + 6);
    expect(overWater(world, dry)).toBe(false);
    const there: SimState = { ...low, hero: { ...low.hero, ...dry } };
    const down = run(there, { interact: true }, 0.05);
    const landed = run(down.sim, {}, 3);
    expect(heroAlt(landed.sim.hero)).toBe(0);
    expect(landed.events.some((e) => e.type === 'landed')).toBe(true);
  });
});

describe('R climbs on a flyer first', () => {
  const adult = (id: number, species: Dino['species']): Dino => ({
    id,
    species,
    color: 'normal',
    meals: MEALS_TO_GROW,
    pen: 1,
    fullness: 1,
    work: 0,
    made: 0,
  });

  it('a quetzalcoatlus before a raptor; the raptor from its card', () => {
    let s: GameState = {
      ...newGame(4),
      dinos: [adult(1, 'raptor'), adult(2, 'quetzal')],
      nextId: 3,
    };
    s = gameReducer(s, { type: 'ride' });
    expect(s.riding).toBe(2);
    expect(s.message?.key).toBe('msg.ride.quetzal');
    s = gameReducer(s, { type: 'ride' });
    expect(s.riding).toBeNull();
    s = gameReducer(s, { type: 'ride', id: 1 });
    expect(s.riding).toBe(1);
  });

  it('a pterodactyl alone: on and off', () => {
    let s: GameState = { ...newGame(4), dinos: [adult(1, 'ptero')], nextId: 2 };
    s = gameReducer(s, { type: 'ride' });
    expect(s.riding).toBe(1);
    expect(s.message?.key).toBe('msg.ride.ptero');
    s = gameReducer(s, { type: 'ride' });
    expect(s.riding).toBeNull();
  });
});
