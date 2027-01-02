import { describe, expect, it } from 'vitest';

import { createRng } from '@/game/rng';
import { dist } from '@/game/world3d/geometry';
import { NO_GEAR } from '@/game/world3d/hunt';
import { MINE_VEINS, toLocal, toWorld, underHill, VEIN_METAL } from '@/game/world3d/mines';
import {
  CHOP_PLANKS,
  createSim,
  HERO_SPEED,
  nearestInteraction,
  NO_INPUT,
  RUN_FACTOR,
  STEP_METERS,
  stepSim,
  TREE_REGROW,
  VEIN_REGROW,
  WORK_SECONDS,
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

  it('the ruins are only to look at: no crates of darts or piles of planks in them', () => {
    const { chunk, building } = findBuilding(world, 'house');
    expect(chunk.boxes.some((b) => b.id.startsWith(`${building.id}/`))).toBe(false);
    expect(chunk.debris).toHaveLength(0);
  });

  it('a tree cut with the axe gives planks, lets the hero through, and grows back in 3 days', () => {
    const t = chunksAround(world, 3)
      .flatMap((c) => c.trees)
      .find((x) => x.kind !== 'cactus')!;
    const by = at(start, t.x + t.r + 0.6, t.z);
    expect(nearestInteraction(world, by)).toEqual({ kind: 'tree', id: t.id });
    const r = stepSim(world, by, press, 0.05, rng);
    expect(r.events).toContainEqual({ type: 'chop', id: t.id, planks: CHOP_PLANKS });
    // The hero swings the axe, standing still, facing the tree.
    const still = run(r.sim, forward, WORK_SECONDS * 0.5).sim;
    expect(dist(still.hero, by.hero)).toBeLessThan(0.01);
    // Cut down: nothing to cut there, and the hero walks through where it stood.
    expect(nearestInteraction(world, still)?.kind).not.toBe('tree');
    const through = run(
      { ...still, time: still.time + WORK_SECONDS, hero: { ...still.hero, angle: -Math.PI / 2 } },
      forward,
      0.5,
    ).sim;
    expect(through.hero.x).toBeLessThan(t.x);
    // Three days later it is back.
    const later = { ...r.sim, time: r.sim.time + TREE_REGROW + 1, work: null };
    expect(nearestInteraction(world, later)).toEqual({ kind: 'tree', id: t.id });
  });

  it('a vein in a mine gives metal with a pickaxe (none without), and grows back in a day', () => {
    const mine = world.mines[0]!;
    const v = MINE_VEINS[0]!;
    const foot = toWorld(mine, { x: v.x + v.out.x * 1.2, z: v.z + v.out.z * 1.2 });
    const by = at(start, foot.x, foot.z);
    expect(nearestInteraction(world, by)).toMatchObject({ kind: 'vein', mine: mine.id, vein: 0 });
    expect(stepSim(world, by, press, 0.05, rng).events).toContainEqual({ type: 'noPickaxe' });
    const gear = { ...NO_GEAR, pickaxe: true };
    const r = stepSim(world, by, press, 0.05, rng, gear);
    expect(r.events).toContainEqual({ type: 'ore', gold: false, metal: VEIN_METAL, coins: 0 });
    const done = { ...r.sim, work: null };
    expect(nearestInteraction(world, done)?.kind).not.toBe('vein');
    const later = { ...done, time: done.time + VEIN_REGROW + 1 };
    expect(nearestInteraction(world, later)).toMatchObject({ kind: 'vein', vein: 0 });
  });

  it("a mine's hill is rock: the hero walks in only through its mouth", () => {
    const mine = world.mines[0]!;
    // Walking at the hill's side from outside: stopped at the rock.
    const side = toWorld(mine, { x: 16, z: -14 });
    const toward = Math.atan2(mine.x - side.x, mine.z - side.z);
    const blocked = run(at(start, side.x, side.z, toward), forward, 3).sim;
    expect(underHill(toLocal(mine, blocked.hero))).toBe(false);
    // In through the mouth and along the tunnel, the way it goes.
    const mouth = toWorld(mine, { x: 0, z: 5 });
    const inside = run(at(start, mouth.x, mouth.z, mine.angle + Math.PI), forward, 1.5).sim;
    const l = toLocal(mine, inside.hero);
    expect(l.z).toBeLessThan(0);
    expect(underHill(l)).toBe(true);
  });

  it('a bush has nothing to search: E there does nothing', () => {
    const bush = chunksAround(world, 3).flatMap((c) => c.bushes)[0]!;
    const here = at(start, bush.x + 0.6, bush.z);
    expect(nearestInteraction(world, here)).toBeNull();
    expect(stepSim(world, here, press, 0.05, rng).events).toHaveLength(0);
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

  it('no glowing egg comes, however long the night', () => {
    const sim = { ...start, time: 1000 };
    const r = stepSim(world, sim, NO_INPUT, 0.05, rng);
    expect(r.events).toHaveLength(0);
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
    const t = chunksAround(world, 3)
      .flatMap((c) => c.trees)
      .find((x) => x.kind !== 'cactus')!;
    const r = stepSim(world, at(start, t.x + t.r + 0.6, t.z), press, 0.05, rng);
    // A brand-new world object (as if everything was unloaded) still sees the tree as cut.
    const fresh = createWorld(11);
    expect(nearestInteraction(fresh, { ...r.sim, work: null })?.kind).not.toBe('tree');
  });
});
