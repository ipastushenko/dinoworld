import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';
import { createRng } from '@/game/rng';
import { MEALS_TO_GROW } from '@/game/species';
import type { Dino, GameState } from '@/game/types';
import { NO_GEAR, type Gear } from '@/game/world3d/hunt';
import {
  createSim,
  FLY_ALT,
  FLY_HIGH,
  heroAlt,
  inNets,
  NO_INPUT,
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
