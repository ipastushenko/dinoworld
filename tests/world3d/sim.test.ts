import { describe, expect, it } from 'vitest';

import { createRng } from '@/game/rng';
import { dist } from '@/game/world3d/geometry';
import type { WildDino } from '@/game/world3d/hunt';
import {
  BOX_REFILL_SECONDS,
  createSim,
  DEBRIS_RESPAWN_SECONDS,
  eggHeat,
  GLOW_EVERY_SECONDS,
  GLOW_EXTRA_SECONDS,
  HERO_SPEED,
  NO_INPUT,
  RUN_FACTOR,
  STEP_METERS,
  stepSim,
  type SimEvent,
  type SimInput,
  type SimState,
} from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { chunksAround, findBuilding } from './helpers';

const world = createWorld(11);
const rng = createRng(1);

function run(sim: SimState, input: SimInput, seconds: number) {
  const events: SimEvent[] = [];
  let s = sim;
  for (let t = 0; t < seconds; t += 0.05) {
    const r = stepSim(world, s, input, 0.05, rng);
    s = r.sim;
    events.push(...r.events);
  }
  return { sim: s, events };
}

const at = (sim: SimState, x: number, z: number, angle = 0): SimState => ({
  ...sim,
  hero: { ...sim.hero, x, z, angle },
});

const forward: SimInput = { ...NO_INPUT, forward: 1 };
const press: SimInput = { ...NO_INPUT, interact: true };

/** A start point on a road (open ground) next to home. */
const start = createSim(world);
const road = world.landmarks.roads[0]!;
const roadA = road[2]!;
const roadB = road[3]!;
const roadAngle = Math.atan2(roadB.x - roadA.x, roadB.z - roadA.z);

describe('stepSim', () => {
  it('walks forward and reports steps', () => {
    const { sim, events } = run(at(start, roadA.x, roadA.z, roadAngle), forward, 1);
    const walked = dist(sim.hero, roadA);
    expect(walked).toBeGreaterThan(HERO_SPEED * 0.8);
    const steps = events.filter((e) => e.type === 'steps').reduce((n, e) => n + e.count, 0);
    expect(steps).toBe(Math.floor(walked / STEP_METERS));
  });

  it('runs faster with Shift', () => {
    const walk = run(at(start, roadA.x, roadA.z, roadAngle), forward, 1).sim;
    const runSim = run(at(start, roadA.x, roadA.z, roadAngle), { ...forward, run: true }, 1).sim;
    expect(dist(runSim.hero, roadA)).toBeGreaterThan(dist(walk.hero, roadA) * (RUN_FACTOR - 0.2));
    expect(runSim.hero.running).toBe(true);
  });

  it('turns with the turn input', () => {
    const { sim } = run(start, { ...NO_INPUT, turn: 1 }, 0.5);
    expect(sim.hero.angle).toBeGreaterThan(start.hero.angle);
  });

  it('cannot walk through a building wall', () => {
    const { building: b } = findBuilding(world, 'house');
    const backZ = b.z - b.doorSide * (b.d / 2 + 1.5);
    const angle = b.doorSide === 1 ? 0 : Math.PI;
    const { sim } = run(at(start, b.x + 0.4, backZ, angle), forward, 2);
    const inside = Math.abs(sim.hero.z - b.z) < b.d / 2 && Math.abs(sim.hero.x - b.x) < b.w / 2;
    expect(inside).toBe(false);
  });

  it('cannot walk through a tree', () => {
    const t = chunksAround(world, 2).flatMap((c) => c.trees)[0]!;
    const { sim } = run(at(start, t.x, t.z - 2, 0), forward, 1);
    expect(dist(sim.hero, t)).toBeGreaterThanOrEqual(t.r + 0.44);
  });

  it('a dart box gives darts once, then refills later', () => {
    const { chunk, building } = findBuilding(world, 'house');
    const box = chunk.boxes.find((b) => b.id.startsWith(`${building.id}/`))!;
    let sim = at(start, box.x, box.z + 0.3 * -building.doorSide);
    let r = stepSim(world, sim, press, 0.05, rng);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'darts', amount: box.darts }));
    sim = r.sim;
    r = stepSim(world, sim, press, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'boxEmpty' });
    sim = { ...r.sim, time: r.sim.time + BOX_REFILL_SECONDS };
    r = stepSim(world, sim, press, 0.05, rng);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'darts' }));
  });

  it('debris gives planks and metal, and comes back later', () => {
    const { chunk, building } = findBuilding(world, 'center');
    const pile = chunk.debris.find((d) => d.id.startsWith(`${building.id}/`))!;
    const r = stepSim(world, at(start, pile.x + 0.5, pile.z), press, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'materials', planks: pile.planks, metal: pile.metal });
    expect(stepSim(world, r.sim, press, 0.05, rng).events).toContainEqual({ type: 'debrisEmpty' });
    const later = { ...r.sim, time: r.sim.time + DEBRIS_RESPAWN_SECONDS };
    expect(stepSim(world, later, press, 0.05, rng).events).toContainEqual(
      expect.objectContaining({ type: 'materials' }),
    );
  });

  it('a bush with an egg gives it once; the detector gets hot nearby', () => {
    const bush = chunksAround(world, 3)
      .flatMap((c) => c.bushes)
      .find((b) => b.egg)!;
    const here = at(start, bush.x + 0.6, bush.z);
    expect(eggHeat(world, here)).toBe('hot');
    const r = stepSim(world, here, press, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'egg', rare: false });
    expect(r.sim.searched[bush.id]).toBe(true);
    expect(stepSim(world, r.sim, press, 0.05, rng).events).toContainEqual({ type: 'bushEmpty' });
  });

  it('E at the city gate enters the city', () => {
    const { gate } = world.landmarks.home;
    const r = stepSim(world, at(start, gate.x + 0.5, gate.z), press, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'enter', place: 'home', tab: 'quests' });
  });

  it('E at a tent door of the camp opens that tent', () => {
    for (const tent of world.camp.tents) {
      const r = stepSim(world, at(start, tent.front.x, tent.front.z), press, 0.05, rng);
      expect(r.events).toContainEqual({ type: 'enter', place: 'home', tab: tent.tab });
    }
  });

  it('the camp can be walked into through its gate', () => {
    const { home } = world.landmarks;
    const inside = { x: home.x + 2.5, z: home.z };
    const { rects } = world.solidsNear(inside, 0.5);
    const blocked = rects.some(
      (r) => inside.x > r.minX && inside.x < r.maxX && inside.z > r.minZ && inside.z < r.maxZ,
    );
    expect(blocked).toBe(false);
    // The fence still stands on the sides.
    const side = { x: home.x - home.half + 0.1, z: home.z };
    expect(
      world
        .solidsNear(side, 0.5)
        .rects.some(
          (r) => side.x >= r.minX && side.x <= r.maxX && side.z >= r.minZ && side.z <= r.maxZ,
        ),
    ).toBe(true);
  });

  it('a glowing egg appears, and gives a rare egg when reached', () => {
    const sim = { ...start, time: GLOW_EVERY_SECONDS };
    const r = stepSim(world, sim, NO_INPUT, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'glowAppeared' });
    const glow = r.sim.glow!;
    const caught = stepSim(world, at(r.sim, glow.x, glow.z), NO_INPUT, 0.05, rng);
    expect(caught.events).toContainEqual({ type: 'egg', rare: true });
    expect(caught.sim.glow).toBeNull();
    // The next one is a rare treat: 6 to 10 minutes later.
    const wait = caught.sim.nextGlowAt - caught.sim.time;
    expect(wait).toBeGreaterThanOrEqual(GLOW_EVERY_SECONDS - 1);
    expect(wait).toBeLessThanOrEqual(GLOW_EVERY_SECONDS + GLOW_EXTRA_SECONDS + 1);
  });

  it('the detector warms up next to a glowing egg', () => {
    const sim = { ...start, time: GLOW_EVERY_SECONDS };
    const glow = stepSim(world, sim, NO_INPUT, 0.05, rng).sim.glow!;
    const near = at({ ...sim, glow }, glow.x + 3, glow.z);
    expect(eggHeat(world, near)).toBe('hot');
  });

  it('no glowing egg while a wild dinosaur is close (hunting), and a missed one fades quietly', () => {
    const sim = { ...start, time: GLOW_EVERY_SECONDS };
    const r = stepSim(world, sim, NO_INPUT, 0.05, rng);
    const glow = r.sim.glow!;
    const gone = stepSim(world, { ...r.sim, time: glow.until }, NO_INPUT, 0.05, rng);
    expect(gone.sim.glow).toBeNull();
    expect(gone.events).not.toContainEqual(expect.objectContaining({ type: 'glowAppeared' }));
    expect(gone.events).toHaveLength(0);
    const close: WildDino = {
      id: 'test-dino',
      species: 'longneck',
      color: 'normal',
      baby: false,
      angle: 0,
      mode: 'idle',
      speed: 0,
      sleepiness: 0,
      drowsyAt: 0,
      until: 0,
      nextThink: 999,
      netted: false,
      x: sim.hero.x + 5,
      z: sim.hero.z,
      home: { x: sim.hero.x + 5, z: sim.hero.z },
    };
    const busy = { ...sim, hunt: { ...sim.hunt, wild: [close] } };
    const b = stepSim(world, busy, NO_INPUT, 0.05, rng);
    expect(b.sim.glow).toBeNull();
    expect(b.sim.nextGlowAt).toBeGreaterThan(busy.time + 20);
  });

  it('food is picked up by walking over it, and grows back', () => {
    const f = chunksAround(world, 2).flatMap((c) => c.food)[0]!;
    const r = stepSim(world, at(start, f.x, f.z), NO_INPUT, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'food', kind: f.kind });
    expect(stepSim(world, r.sim, NO_INPUT, 0.05, rng).events).not.toContainEqual(
      expect.objectContaining({ type: 'food' }),
    );
  });

  it('world changes are kept by id, so they survive unloading the chunk', () => {
    const { chunk, building } = findBuilding(world, 'house');
    const box = chunk.boxes.find((b) => b.id.startsWith(`${building.id}/`))!;
    const r = stepSim(world, at(start, box.x, box.z + 0.3 * -building.doorSide), press, 0.05, rng);
    // A brand-new world object (as if everything was unloaded) still sees the box as empty.
    const fresh = createWorld(11);
    const again = stepSim(fresh, r.sim, press, 0.05, rng);
    expect(again.events).toContainEqual({ type: 'boxEmpty' });
  });
});
