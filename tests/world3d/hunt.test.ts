import { describe, expect, it } from 'vitest';

import { createRng } from '@/game/rng';
import { SAFE_RADIUS, type DinoSpot } from '@/game/world3d/chunk';
import { dist } from '@/game/world3d/geometry';
import {
  aimTarget,
  motherOf,
  MOTHER_NEAR,
  campCenter,
  CLOUD_DARTS,
  COURAGE_MAX,
  createHunt,
  DRINK_FROM,
  goesToDrink,
  shoreNear,
  DART_RANGE,
  LONG_RANGE,
  NO_GEAR,
  SLEEP_SECONDS,
  spawnDino,
  stepHunt,
  syncWild,
  type Gear,
  type HuntEvent,
  type HuntInput,
  type HuntState,
  type WildDino,
  NO_POACH,
} from '@/game/world3d/hunt';
import { createSim, nearestInteraction, NO_INPUT, stepSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { chunksAround } from './helpers';

const world = createWorld(21);
const rng = createRng(3);
const GEAR: Gear = {
  darts: 20,
  nets: 2,
  upgrades: { range: false, cloud: true, net: true },
  mount: null,
  poach: NO_POACH,
};
const NONE: HuntInput = { fire: false, cloud: false, trap: false };

/** Open ground on the first road, far from home, to test on. */
const road = world.landmarks.roads[3]!;
const spot = road[Math.floor(road.length / 2)]!;
const home = { x: 0, z: 0 };

function dino(species: WildDino['species'], x: number, z: number, baby = false): WildDino {
  const s: DinoSpot = { id: `t/${species}/${x}/${z}`, species, color: 'normal', baby, x, z };
  return spawnDino(s, 0, rng);
}

function run(
  hunt: HuntState,
  hero: { x: number; z: number; angle: number; running?: boolean },
  seconds: number,
  input: Partial<HuntInput> = {},
  gear = GEAR,
) {
  let h = hunt;
  let time = 0;
  let heroAt = { ...hero, running: hero.running ?? false };
  const events: HuntEvent[] = [];
  for (let t = 0; t < seconds; t += 0.05) {
    const r = stepHunt(
      world,
      h,
      heroAt,
      home,
      t === 0 ? { ...NONE, ...input } : NONE,
      gear,
      time,
      0.05,
      rng,
    );
    h = r.hunt;
    heroAt = { ...heroAt, ...r.hero };
    events.push(...r.events);
    time += 0.05;
  }
  return { hunt: h, events, hero: heroAt };
}

describe('wild dinosaurs in the world', () => {
  it('live in chunks; no predators near home; the same spots after reloading', () => {
    const spots = chunksAround(world, 8).flatMap((c) => c.dinoSpots);
    expect(spots.length).toBeGreaterThan(40);
    const predators = spots.filter((s) => ['trex', 'raptor', 'spino'].includes(s.species));
    expect(predators.length).toBeGreaterThan(0);
    for (const p of predators) expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(SAFE_RADIUS - 6);
    const again = createWorld(21);
    expect(JSON.stringify(again.chunk(3, 2).dinoSpots)).toBe(
      JSON.stringify(world.chunk(3, 2).dinoSpots),
    );
  });

  it('come and go with the hero; caught ones stay away', () => {
    const near = chunksAround(world, 2).flatMap((c) => c.dinoSpots)[0]!;
    let hunt = syncWild(world, createHunt(), near, 0, rng);
    expect(hunt.wild.some((d) => d.id === near.id)).toBe(true);
    hunt = syncWild(world, hunt, { x: near.x + 1000, z: near.z }, 1, rng);
    expect(hunt.wild.some((d) => d.id === near.id)).toBe(false);
    hunt = syncWild(world, { ...hunt, caught: { [near.id]: 500 } }, near, 2, rng);
    expect(hunt.wild.some((d) => d.id === near.id)).toBe(false);
  });
});

describe('sleep darts', () => {
  it('auto-aim picks a dinosaur in front within range, not one behind', () => {
    const front = dino('triceratops', spot.x, spot.z + 10);
    const behind = dino('longneck', spot.x, spot.z - 5);
    const hunt = { ...createHunt(), wild: [front, behind] };
    expect(aimTarget(hunt, { ...spot, angle: 0 }, GEAR)?.id).toBe(front.id);
    expect(aimTarget(hunt, { ...spot, angle: Math.PI }, GEAR)?.id).toBe(behind.id);
    const far = { ...createHunt(), wild: [dino('triceratops', spot.x, spot.z + DART_RANGE + 5)] };
    expect(aimTarget(far, { ...spot, angle: 0 }, GEAR)).toBeNull();
    const longGun = { ...GEAR, upgrades: { ...GEAR.upgrades, range: true } };
    expect(aimTarget(far, { ...spot, angle: 0 }, longGun)).not.toBeNull();
    expect(LONG_RANGE).toBeGreaterThan(DART_RANGE + 5);
  });

  it('enough darts put a dinosaur to sleep; it wakes up later', () => {
    let hunt: HuntState = { ...createHunt(), wild: [dino('raptor', spot.x, spot.z + 8)] };
    const events: HuntEvent[] = [];
    let time = 0;
    // Raptors need two darts. Shoot twice, half a second apart.
    for (let i = 0; i < 40; i++) {
      const fire = i === 0 || i === 12;
      const r = stepHunt(
        world,
        hunt,
        { ...spot, angle: 0, running: false },
        home,
        { ...NONE, fire },
        GEAR,
        time,
        0.05,
        rng,
      );
      hunt = r.hunt;
      events.push(...r.events);
      time += 0.05;
    }
    expect(events.filter((e) => e.type === 'dartFired')).toHaveLength(2);
    expect(events).toContainEqual({ type: 'dartHit', species: 'raptor', left: 1 });
    expect(events).toContainEqual({ type: 'asleep', species: 'raptor', color: 'normal' });
    const sleeping = hunt.wild[0]!;
    expect(sleeping.mode).toBe('sleep');
    const later = stepHunt(
      world,
      hunt,
      { x: spot.x + 50, z: spot.z, angle: 0, running: false },
      home,
      NONE,
      GEAR,
      sleeping.until + 0.1,
      0.05,
      rng,
    );
    expect(later.hunt.wild[0]!.mode).not.toBe('sleep');
  });

  it('a baby needs one dart; no darts means no shot', () => {
    const baby = dino('longneck', spot.x, spot.z + 6, true);
    const r = run({ ...createHunt(), wild: [baby] }, { ...spot, angle: 0 }, 1, { fire: true });
    expect(r.events).toContainEqual({ type: 'asleep', species: 'longneck', color: 'normal' });
    const empty = run(
      { ...createHunt(), wild: [baby] },
      { ...spot, angle: 0 },
      0.2,
      { fire: true },
      { ...GEAR, darts: 0 },
    );
    expect(empty.events).toContainEqual({ type: 'noDarts' });
    expect(empty.hunt.shots).toHaveLength(0);
  });

  it('the sleep cloud costs three darts and puts a group to sleep', () => {
    const herd = [0, 1, 2].map((i) => dino('raptor', spot.x + i, spot.z + 8));
    const r = run({ ...createHunt(), wild: herd }, { ...spot, angle: 0 }, 0.1, { cloud: true });
    expect(r.events.filter((e) => e.type === 'cloudThrown')).toHaveLength(1);
    expect(r.hunt.wild.every((d) => d.mode === 'sleep')).toBe(true);
    expect(CLOUD_DARTS).toBe(3);
    const locked = run(
      { ...createHunt(), wild: herd },
      { ...spot, angle: 0 },
      0.1,
      { cloud: true },
      NO_GEAR,
    );
    expect(locked.events).toContainEqual({ type: 'needUpgrade', upgrade: 'cloud' });
  });

  it('a net trap catches a herbivore that walks into it', () => {
    const hunt0 = run(createHunt(), { ...spot, angle: 0 }, 0.05, { trap: true }).hunt;
    expect(hunt0.traps).toHaveLength(1);
    const trap = hunt0.traps[0]!;
    const walker = { ...dino('triceratops', trap.x, trap.z + 0.5) };
    const r = run({ ...hunt0, wild: [walker] }, { x: spot.x + 60, z: spot.z, angle: 0 }, 0.1);
    expect(r.events).toContainEqual({ type: 'trapSprung', species: 'triceratops' });
    expect(r.hunt.wild[0]).toMatchObject({ mode: 'sleep', netted: true });
    expect(r.hunt.traps).toHaveLength(0);
  });
});

describe('behaviour', () => {
  it('herbivores run away from the hero', () => {
    const d = dino('triceratops', spot.x, spot.z + 6);
    const r = run({ ...createHunt(), wild: [d] }, { ...spot, angle: 0 }, 2);
    expect(dist(r.hunt.wild[0]!, spot)).toBeGreaterThan(dist(d, spot) + 3);
  });

  it('a predator chases, gives a fright, and many frights send the hero home', () => {
    const d = dino('raptor', spot.x, spot.z + 10);
    const r = run({ ...createHunt(), wild: [d] }, { ...spot, angle: 0 }, 6);
    expect(r.events.some((e) => e.type === 'scared')).toBe(true);
    expect(r.hunt.courage).toBeLessThan(COURAGE_MAX);
    const brave = { ...createHunt(), courage: 1, wild: [dino('trex', spot.x, spot.z + 2)] };
    const fainted = run(brave, { ...spot, angle: 0 }, 1);
    expect(fainted.events).toContainEqual({ type: 'fainted' });
    expect(fainted.hero).toMatchObject(home);
    expect(fainted.hunt.courage).toBe(COURAGE_MAX);
  });

  it('a sleeping dinosaur stays asleep for a while', () => {
    const d = {
      ...dino('ankylo', spot.x, spot.z + 3),
      mode: 'sleep' as const,
      until: SLEEP_SECONDS,
    };
    const r = run({ ...createHunt(), wild: [d] }, { ...spot, angle: 0 }, 2);
    expect(r.hunt.wild[0]!.mode).toBe('sleep');
    expect(r.events.filter((e) => e.type === 'scared')).toHaveLength(0);
  });
});

describe('catching through the simulation', () => {
  it('E next to a sleeping dinosaur catches it', () => {
    const sim = createSim(world);
    const d = { ...dino('longneck', spot.x, spot.z + 2), mode: 'sleep' as const, until: 100 };
    const ready = {
      ...sim,
      hero: { ...sim.hero, ...spot, angle: 0 },
      hunt: { ...sim.hunt, wild: [d] },
    };
    const r = stepSim(world, ready, { ...NO_INPUT, interact: true }, 0.05, rng, GEAR);
    expect(r.events).toContainEqual({
      type: 'caught',
      species: 'longneck',
      color: 'normal',
      baby: false,
    });
    expect(r.sim.hunt.wild.some((w) => w.id === d.id)).toBe(false);
    expect(r.sim.hunt.caught[d.id]).toBeGreaterThan(r.sim.time);
  });

  it('a golden crate opens once, after its power is fixed', () => {
    const chunk = chunksAround(world, 8).find((c) => c.boxes.some((b) => b.gold))!;
    const crate = chunk.boxes.find((b) => b.gold)!;
    const b = chunk.buildings.find((x) => crate.id.startsWith(`${x.id}/`))!;
    const sim = createSim(world);
    const at = { ...sim, hero: { ...sim.hero, x: crate.x, z: crate.z + 0.3 * -b.doorSide } };
    const press = { ...NO_INPUT, interact: true };
    // No power: the safe asks for the "Fix the power" puzzle and stays shut.
    const shut = stepSim(world, at, press, 0.05, rng);
    expect(shut.events).toContainEqual({ type: 'crateLocked', id: crate.id });
    expect(shut.events).not.toContainEqual({ type: 'goldCrate' });
    const gear = { ...GEAR, poach: { ...NO_POACH, powered: { [crate.id]: true as const } } };
    const r = stepSim(world, at, press, 0.05, rng, gear);
    expect(r.events).toContainEqual({ type: 'goldCrate' });
    // Once open, it is just a decoration: no prompt, nothing more inside.
    expect(nearestInteraction(world, r.sim)).toBeNull();
    expect(stepSim(world, r.sim, press, 0.05, rng, gear).events).toEqual([]);
  });
});

describe('drowsy dinosaurs', () => {
  it('run slower after each dart', () => {
    const fresh = dino('triceratops', spot.x, spot.z + 6);
    const hit = { ...fresh, sleepiness: 2 };
    const a = run({ ...createHunt(), wild: [fresh] }, { ...spot, angle: 0 }, 1);
    const b = run({ ...createHunt(), wild: [hit] }, { ...spot, angle: 0 }, 1);
    expect(dist(b.hunt.wild[0]!, hit)).toBeLessThan(dist(a.hunt.wild[0]!, fresh) * 0.7);
  });
});

it('sleepiness wears off a point at a time, counted from the last dart', () => {
  const hit = { ...dino('ankylo', spot.x, spot.z + 40), sleepiness: 2, drowsyAt: 100 };
  const far = { x: spot.x, z: spot.z - 60, angle: 0, running: false };
  const step = (d: WildDino, time: number) =>
    stepHunt(world, { ...createHunt(), wild: [d] }, far, home, NONE, GEAR, time, 0.05, rng).hunt
      .wild[0]!;
  expect(step(hit, 105).sleepiness).toBe(2);
  const once = step(hit, 115.01);
  expect(once.sleepiness).toBe(1);
  expect(step(once, 120).sleepiness).toBe(1);
  expect(step(once, 130.1).sleepiness).toBe(0);
});

describe('poachers in the forest', () => {
  const camp = campCenter(world, 1);
  const guarded = { ...NO_POACH, guarded: [1] };

  it('guards with collars stand at a camp that is not freed yet', () => {
    const h = syncWild(world, createHunt(), camp, 0, rng, guarded);
    const guards = h.wild.filter((d) => d.guard === 1);
    expect(guards.map((d) => d.id)).toEqual(['guard/1/0', 'guard/1/1']);
    expect(guards.every((d) => dist(d, camp) < 8)).toBe(true);
    // No guards once the camp is freed: awake ones leave, a sleeping one can still be caught.
    const asleep = {
      ...h,
      wild: h.wild.map((d) => (d.id === 'guard/1/0' ? { ...d, mode: 'sleep' as const } : d)),
    };
    const freed = syncWild(world, asleep, camp, 1, rng, NO_POACH);
    expect(freed.wild.filter((d) => d.guard === 1).map((d) => d.id)).toEqual(['guard/1/0']);
    expect(
      syncWild(world, createHunt(), camp, 0, rng, NO_POACH).wild.some((d) => d.guard !== undefined),
    ).toBe(false);
  });

  it('a raid sends one predator to the farm gate, however far the hero is', () => {
    const raid = { id: 40, species: 'raptor' as const, camp: 0 };
    const poach = { ...NO_POACH, raid };
    const h = syncWild(world, createHunt(), spot, 0, rng, poach);
    const raider = h.wild.find((d) => d.raid === 40);
    expect(raider?.mode).toBe('raid');
    expect(h.raidSeen).toBe(40);
    // Not twice, and it stays even when the hero is far away.
    const again = syncWild(world, h, { x: spot.x + 900, z: spot.z }, 1, rng, poach);
    expect(again.wild.filter((d) => d.raid === 40)).toHaveLength(1);
  });

  it('reaching the gate is an arrival; a sleeping raider stops the raid', () => {
    const gate = world.landmarks.farm.entrance;
    const base = {
      ...dino('raptor', gate.x + 1, gate.z),
      mode: 'raid' as const,
      home: gate,
      raid: 7,
    };
    const far = { x: gate.x + 50, z: gate.z + 50, angle: 0, running: false };
    const step = (d: WildDino) =>
      stepHunt(world, { ...createHunt(), wild: [d] }, far, home, NONE, GEAR, 0, 0.05, rng);
    const arrived = step(base);
    expect(arrived.events).toContainEqual({ type: 'raidArrived', id: 7 });
    expect(arrived.hunt.wild).toHaveLength(0);
    const away = { ...base, x: gate.x + 40 };
    const slept = step({ ...away, mode: 'sleep', until: 999 });
    expect(slept.events).toContainEqual({ type: 'raidStopped', id: 7 });
    expect(slept.hunt.wild[0]?.raid).toBeUndefined();
    expect(slept.hunt.wild[0]?.leaving).toBe(true);
    expect(step(away).events).toEqual([]);
  });
});

describe('evening at the water', () => {
  /** A herbivore spot with water nearby, and the shore it goes to. */
  const spots = chunksAround(world, 8).flatMap((c) => c.dinoSpots);
  const thirsty = spots
    .filter((s) =>
      [
        'triceratops',
        'longneck',
        'ankylo',
        'stegosaurus',
        'iguanodon',
        'maiasaura',
        'edmonto',
      ].includes(s.species),
    )
    .map((s) => ({ s, shore: shoreNear(world, s) }))
    .find((x) => x.shore && dist(x.s, x.shore) > 12);

  it('herbivores go to drink in the evening, predators and guards do not', () => {
    const evening = ((DRINK_FROM + 0.5 - 8) / 24) * 600;
    const noon = ((12 - 8) / 24) * 600;
    const herb = dino('triceratops', 0, 0);
    expect(goesToDrink(herb, evening)).toBe(true);
    expect(goesToDrink(herb, noon)).toBe(false);
    expect(goesToDrink(dino('trex', 0, 0), evening)).toBe(false);
    expect(goesToDrink({ ...herb, guard: 0 }, evening)).toBe(false);
  });

  it('walk to the shore near their home at dusk and stay by it', () => {
    expect(thirsty).toBeDefined();
    if (!thirsty?.shore) return;
    const shore = thirsty.shore;
    const start = ((DRINK_FROM + 0.1 - 8) / 24) * 600;
    let h: HuntState = { ...createHunt(), wild: [spawnDino(thirsty.s, start, rng)] };
    const far = { x: thirsty.s.x + 300, z: thirsty.s.z + 300, angle: 0, running: false };
    for (let t = 0; t < 40; t += 0.05) {
      h = stepHunt(world, h, far, home, NONE, GEAR, start + t, 0.05, rng).hunt;
    }
    const d = h.wild[0]!;
    expect(dist(d, shore)).toBeLessThan(6);
    expect(world.height(d.x, d.z)).toBeGreaterThan(-0.6);
  });
});

describe('lively wild dinosaurs', () => {
  const far = { x: spot.x + 80, z: spot.z + 80, angle: 0, running: false };

  /** Steps the hunt with time that keeps going and looks at it every half second. */
  function watch(
    hunt: HuntState,
    seconds: number,
    look: (h: HuntState, t: number) => void,
    dice = rng,
  ) {
    let h = hunt;
    for (let i = 0; i * 0.05 < seconds; i++) {
      h = stepHunt(world, h, far, home, NONE, GEAR, i * 0.05, 0.05, dice).hunt;
      if (i % 10 === 0) look(h, i * 0.05);
    }
  }

  it('a baby walks back to its mother and stays near her, sometimes playing', () => {
    const mother = dino('triceratops', spot.x, spot.z);
    const baby = { ...dino('triceratops', spot.x + 12, spot.z, true), nextThink: 0 };
    expect(motherOf([mother, baby], baby)?.id).toBe(mother.id);
    let played = false;
    let maxAway = 0;
    watch(
      { ...createHunt(), wild: [mother, baby] },
      120,
      (h, t) => {
        const b = h.wild.find((d) => d.baby)!;
        const m = h.wild.find((d) => !d.baby)!;
        if (b.act === 'play') played = true;
        if (t > 10) maxAway = Math.max(maxAway, dist(b, m));
        // (its own dice: what the tests before it drew does not change its walk)
      },
      createRng(3),
    );
    expect(maxAway).toBeLessThan(MOTHER_NEAR + 5);
    expect(played).toBe(true);
  });

  it('a baby has no mother among other kinds, sleepers or other babies', () => {
    const baby = dino('triceratops', spot.x, spot.z, true);
    const other = dino('stegosaurus', spot.x + 2, spot.z);
    const sleeper = { ...dino('triceratops', spot.x + 3, spot.z), mode: 'sleep' as const };
    expect(motherOf([baby, other, sleeper], baby)).toBeNull();
    expect(motherOf([baby], dino('triceratops', spot.x, spot.z))).toBeNull();
  });

  it('grown-ups graze, look round and scratch while they stand', () => {
    const acts = new Set<string>();
    watch({ ...createHunt(), wild: [dino('triceratops', spot.x, spot.z)] }, 360, (h) => {
      const d = h.wild[0]!;
      if (d.mode === 'idle' && d.act) acts.add(d.act);
    });
    expect([...acts].sort()).toEqual(['graze', 'look', 'scratch']);
  });
});
