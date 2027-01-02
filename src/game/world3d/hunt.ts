import { CAMP_GUARDS, DARK_CAMP } from '@/game/poachers';
import type { Rng } from '@/game/rng';
import { dartsToSleep, SPECIES } from '@/game/species';
import type { DinoColor, Species, Upgrades } from '@/game/types';
import { BODY_SIZE } from '@/game/world3d/bodySize';
import type { DinoSpot } from '@/game/world3d/chunk';
import { hourAt } from '@/game/world3d/dayNight';
import { dist, pushOutOfCircle, pushOutOfRect, type Vec2 } from '@/game/world3d/geometry';
import { toLocal, underHill } from '@/game/world3d/mines';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

export const DART_RANGE = 22;
export const LONG_RANGE = 34;
/** Auto-aim picks dinosaurs within this angle of where the hero looks. */
export const AIM_CONE = (35 * Math.PI) / 180;
export const DART_SPEED = 40;
export const RELOAD_SECONDS = 0.45;
export const SLEEP_SECONDS = 30;
/** Sleepiness wears off by one point this often while a dinosaur is awake. */
export const SLEEPINESS_FADE_SECONDS = 15;
export const SPAWN_RADIUS = 110;
export const DESPAWN_RADIUS = 150;
export const FLEE_RADIUS = 12;
export const FLEE_RADIUS_RUNNING = 18;
export const CALM_RADIUS = 30;
export const CHASE_RADIUS = 16;
export const GIVE_UP_RADIUS = 30;
export const WANDER_SPEED = 1.3;
export const WANDER_RADIUS = 18;
export const RETREAT_SECONDS = 5;
export const COURAGE_MAX = 5;
export const COURAGE_REGEN_SECONDS = 25;
/** A caught dinosaur's place gets a new dinosaur after this long. */
export const RESPAWN_SECONDS = 600;
export const CLOUD_DARTS = 3;
export const CLOUD_RADIUS = 5;
export const CLOUD_SLEEPINESS = 2;
export const CLOUD_SECONDS = 2.5;
export const NET_RADIUS = 1.4;
export const FLY_HEIGHT = 3.2;

export type DinoMode = 'wander' | 'idle' | 'flee' | 'chase' | 'retreat' | 'sleep' | 'raid';

/** A raid starts this far from the farm, on the side of its camp. */
export const RAID_START = 70;
export const RAID_SPEED = 3.2;
/** Guards stay near their camp. */
export const GUARD_RADIUS = 25;

export interface WildDino extends Vec2 {
  /** Same as the id of its spot. */
  id: string;
  species: Species;
  color: DinoColor;
  baby: boolean;
  angle: number;
  mode: DinoMode;
  /** How fast it moved in the last step (for the walking animation). */
  speed: number;
  sleepiness: number;
  /** When the last dart hit (sleepiness wears off a point at a time after that). */
  drowsyAt: number;
  /** Until when it sleeps (in 'sleep') or runs away (in 'retreat'). */
  until: number;
  nextThink: number;
  /** Caught in a net trap while it sleeps. */
  netted: boolean;
  home: Vec2;
  /** A poachers' trained predator guarding camp number `guard`. */
  guard?: number;
  /** A poacher's predator on its way to the farm (raid id); `home` is the farm gate. */
  raid?: number;
  /** A stopped raider: it runs off for good when it wakes up. */
  leaving?: boolean;
  /** What it does while calm: grazing, scratching, looking around or (babies) playing. */
  act?: DinoAct | undefined;
}

/** Little things a calm dinosaur does (looks only: they do not change the hunt). */
export type DinoAct = 'graze' | 'scratch' | 'look' | 'play';
/** A baby stays this close to a grown-up of its kind. */
export const MOTHER_NEAR = 5;
/** A baby looks for its mother this far away. */
export const MOTHER_SEEN = 30;
const PLAY_SPEED = 2.4;
const PLAY_TURN = 2.2;

/** The nearest awake grown-up of the same kind, if a baby has one close by. */
export function motherOf(wild: readonly WildDino[], d: WildDino): WildDino | null {
  if (!d.baby || d.guard !== undefined || d.raid !== undefined) return null;
  let best: WildDino | null = null;
  let bestAt = MOTHER_SEEN;
  for (const o of wild) {
    if (o.baby || o.species !== d.species || o.mode === 'sleep' || o.guard !== undefined) continue;
    const at = dist(o, d);
    if (at < bestAt) {
      best = o;
      bestAt = at;
    }
  }
  return best;
}

function idleAct(d: WildDino, rng: Rng): DinoAct {
  const roll = rng.next();
  const grazes = !SPECIES[d.species].predator && !SPECIES[d.species].flies;
  if (grazes && roll < 0.5) return 'graze';
  return roll < 0.75 ? 'look' : 'scratch';
}

export interface Shot extends Vec2 {
  id: number;
  angle: number;
  /** The dinosaur the dart flies to, or null for a miss. */
  target: string | null;
  travelled: number;
  range: number;
}

export interface Cloud extends Vec2 {
  id: number;
  until: number;
}

export interface Trap extends Vec2 {
  id: number;
}

export interface HuntState {
  wild: WildDino[];
  /** Spots whose dinosaur was caught: id → time when a new one comes. */
  caught: Record<string, number>;
  shots: Shot[];
  clouds: Cloud[];
  traps: Trap[];
  courage: number;
  courageAt: number;
  reloadAt: number;
  nextShotId: number;
  /** Golden crates that were opened (once each). */
  gold: Record<string, true>;
  /** The last raid that has set off (so it comes only once). */
  raidSeen: number;
}

/** What the hero carries; read from the game state every frame. */
export type Mount = 'raptor' | 'longneck' | 'quetzal' | 'ptero';

/** Mounts that fly: the hero rides them through the sky. */
export const FLYERS: readonly Mount[] = ['quetzal', 'ptero'];
export const isFlyer = (m: Mount | null): boolean => m !== null && FLYERS.includes(m);

export interface Gear {
  darts: number;
  nets: number;
  upgrades: Upgrades;
  /** The farm dinosaur the hero rides: wild predators leave a rider alone. */
  mount: Mount | null;
  poach: PoachGear;
  /** Flasks of lost labs already opened. */
  labs?: Readonly<Record<string, true>>;
  /** Diary pages found (page → spot), so the spots they came from stay empty. */
  diary?: Readonly<Record<number, string>>;
  /** Mystery places done (see places.ts). */
  places?: Readonly<Record<string, true>>;
  /** Open dig sites (see arch.ts). */
  digs?: readonly DigPoint[];
  /** Bought in the shop: veins in the mines can be dug. */
  pickaxe?: boolean;
}

/** Where a dig site is, for the E key. */
export interface DigPoint {
  id: number;
  x: number;
  z: number;
}

/** What the forest needs to know about the poachers. */
export interface PoachGear {
  /** Camps whose guards are out. */
  guarded: readonly number[];
  raid: { id: number; species: Species; camp: number } | null;
  /** Golden crates whose power was fixed. */
  powered: Readonly<Record<string, true>>;
}

export const NO_POACH: PoachGear = { guarded: [], raid: null, powered: {} };

export const NO_GEAR: Gear = {
  darts: 0,
  nets: 0,
  upgrades: { range: false, cloud: false, net: false },
  mount: null,
  poach: NO_POACH,
};

export type HuntEvent =
  | { type: 'dartFired' }
  | { type: 'noDarts' }
  | { type: 'dartHit'; species: Species; left: number }
  | { type: 'asleep'; species: Species; color: DinoColor }
  | { type: 'caught'; species: Species; color: DinoColor; baby: boolean }
  | { type: 'scared'; species: Species; courage: number }
  | { type: 'fainted' }
  | { type: 'cloudThrown' }
  | { type: 'trapPlaced' }
  | { type: 'trapSprung'; species: Species }
  | { type: 'needUpgrade'; upgrade: keyof Upgrades }
  | { type: 'noNets' }
  | { type: 'raidStopped'; id: number }
  | { type: 'raidArrived'; id: number }
  /** A Dark Town guard was hit before a smaller one slept: the whole yard woke up. */
  | { type: 'yardWake'; species: Species };

export const createHunt = (): HuntState => ({
  wild: [],
  caught: {},
  shots: [],
  clouds: [],
  traps: [],
  courage: COURAGE_MAX,
  courageAt: COURAGE_REGEN_SECONDS,
  reloadAt: 0,
  nextShotId: 1,
  gold: {},
  raidSeen: 0,
});

/** Where the guards of a camp stand: the camp itself, or outside the Dark Town gate. */
export function campCenter(world: World, camp: number): Vec2 {
  const c = world.landmarks.camps[camp];
  if (c) return { x: c.x, z: c.z };
  const { gate } = world.landmarks.dark;
  return { x: gate.x - 9, z: gate.z };
}

function guardDino(
  world: World,
  camp: number,
  i: number,
  species: Species,
  time: number,
  rng: Rng,
): WildDino {
  const center = campCenter(world, camp);
  const a = i * 2.1 + camp;
  const at = { x: center.x + Math.sin(a) * 6, z: center.z + Math.cos(a) * 6 };
  return {
    ...spawnDino(
      { id: `guard/${camp}/${i}`, species, color: 'normal', baby: false, ...at },
      time,
      rng,
    ),
    guard: camp,
  };
}

function raider(
  world: World,
  raid: NonNullable<PoachGear['raid']>,
  time: number,
  rng: Rng,
): WildDino {
  const gate = world.landmarks.farm.entrance;
  const from = campCenter(world, raid.camp);
  const len = Math.hypot(from.x - gate.x, from.z - gate.z) || 1;
  const at = {
    x: gate.x + ((from.x - gate.x) / len) * RAID_START,
    z: gate.z + ((from.z - gate.z) / len) * RAID_START,
  };
  return {
    ...spawnDino(
      { id: `raid/${raid.id}`, species: raid.species, color: 'normal', baby: false, ...at },
      time,
      rng,
    ),
    mode: 'raid',
    home: gate,
    raid: raid.id,
  };
}

/** Every animal is half as big again as the real one (its body in the world is). */
export const BODY_SCALE = 1.5;
export const sizeOf = (d: Pick<WildDino, 'species' | 'baby'>) =>
  SPECIES[d.species].size * BODY_SCALE * (d.baby ? 0.5 : 1);
/** The body's real size in the world, metres (the young half as big). */
export function bodyOf(d: Pick<WildDino, 'species' | 'baby'>) {
  const b = BODY_SIZE[d.species];
  const k = d.baby ? 0.5 : 1;
  return { length: b.length * k, width: b.width * k, height: b.height * k };
}
export const needOf = (d: Pick<WildDino, 'species' | 'baby'>) => dartsToSleep(d.species, d.baby);
/** How much room an animal needs between trees and walls (not all of a big body: it squeezes). */
const radiusOf = (d: WildDino) => 0.35 + Math.min(1.2, bodyOf(d).width * 0.25);
/** The hero gets a fright when a predator comes this close (from its middle). */
export const scareDistance = (d: WildDino) => 1.2 + bodyOf(d).length * 0.3;
/** A sleeping animal is picked up from its side: half its width, or a bit of its length. */
export const catchDistance = (d: WildDino) => {
  const b = bodyOf(d);
  return 2.2 + Math.max(b.width * 0.5, b.length * 0.3);
};
/** A dart hits anywhere on the body. */
const hitDistance = (d: WildDino) => {
  const b = bodyOf(d);
  return 0.6 + Math.max(b.width * 0.5, b.length * 0.3);
};
const awake = (d: WildDino) => d.mode !== 'sleep';
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, to.z - from.z);

export function spawnDino(spot: DinoSpot, time: number, rng: Rng): WildDino {
  return {
    id: spot.id,
    species: spot.species,
    color: spot.color,
    baby: spot.baby,
    x: spot.x,
    z: spot.z,
    angle: rng.next() * Math.PI * 2,
    mode: 'idle',
    speed: 0,
    sleepiness: 0,
    drowsyAt: 0,
    until: 0,
    nextThink: time + rng.next() * 3,
    netted: false,
    home: { x: spot.x, z: spot.z },
  };
}

/** Adds dinosaurs whose homes came near the hero and drops those far away. */
export function syncWild(
  world: World,
  hunt: HuntState,
  hero: Vec2,
  time: number,
  rng: Rng,
  poach: PoachGear = NO_POACH,
): HuntState {
  const kept = hunt.wild.filter(
    (d) =>
      d.raid !== undefined ||
      (dist(d, hero) < DESPAWN_RADIUS &&
        // Guards of a freed camp go away with their poachers (sleeping ones can still be caught).
        (d.guard === undefined || d.mode === 'sleep' || poach.guarded.includes(d.guard))),
  );
  const have = new Set(kept.map((d) => d.id));
  const added: WildDino[] = [];
  for (const camp of poach.guarded) {
    if (dist(campCenter(world, camp), hero) > SPAWN_RADIUS) continue;
    (CAMP_GUARDS[camp] ?? []).forEach((species, i) => {
      const id = `guard/${camp}/${i}`;
      if (have.has(id) || (hunt.caught[id] ?? 0) > time) return;
      added.push(guardDino(world, camp, i, species, time, rng));
    });
  }
  let raidSeen = hunt.raidSeen;
  if (poach.raid && poach.raid.id > raidSeen) {
    added.push(raider(world, poach.raid, time, rng));
    raidSeen = poach.raid.id;
  }
  for (const chunk of world.chunksNear(hero, SPAWN_RADIUS)) {
    for (const spot of chunk.dinoSpots) {
      if (have.has(spot.id) || (hunt.caught[spot.id] ?? 0) > time) continue;
      if (dist(spot, hero) > SPAWN_RADIUS) continue;
      added.push(spawnDino(spot, time, rng));
    }
  }
  if (added.length === 0 && kept.length === hunt.wild.length) return hunt;
  return { ...hunt, wild: [...kept, ...added], raidSeen };
}

/** The dinosaur auto-aim would shoot at: awake, in range and in front of the hero. */
export function aimTarget(
  hunt: HuntState,
  hero: Vec2 & { angle: number },
  gear: Gear,
): WildDino | null {
  const range = gear.upgrades.range ? LONG_RANGE : DART_RANGE;
  let best: WildDino | null = null;
  let bestScore = Infinity;
  for (const d of hunt.wild) {
    if (!awake(d)) continue;
    const distance = dist(hero, d);
    if (distance > range) continue;
    const off = Math.abs(wrap(headingTo(hero, d) - hero.angle));
    if (off > AIM_CONE && distance > 2.5) continue;
    const score = distance * (1 + off);
    if (score < bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return best;
}

function moveDino(world: World, d: WildDino, angle: number, speed: number, dt: number): WildDino {
  const flies = SPECIES[d.species].flies;
  const to = { x: d.x + Math.sin(angle) * speed * dt, z: d.z + Math.cos(angle) * speed * dt };
  if (!flies) {
    const h = world.height(to.x, to.z);
    const info = SPECIES[d.species];
    // Sea reptiles never leave deep water.
    if (info.water && h > WATER_LEVEL - 0.6) return { ...d, angle, speed: 0, nextThink: 0 };
    // Waders (spinosaurus, baryonyx) swim; a poacher leads his predator across streams.
    const swims = info.water || info.wades || d.raid !== undefined;
    if (h < WATER_LEVEL - 0.3 && !swims) return { ...d, angle, speed: 0, nextThink: 0 };
  }
  let p = to;
  if (!flies) {
    const r = radiusOf(d);
    const { circles, rects } = world.solidsNear(to, r + 1);
    for (let pass = 0; pass < 2; pass++) {
      for (const c of circles) p = pushOutOfCircle(p, r, c);
      for (const rect of rects) p = pushOutOfRect(p, r, rect);
    }
    // The mines' hills are rock (the dinosaurs keep out of the tunnels too).
    const mine = world.mineAt(p);
    if (mine && underHill(toLocal(mine, p), r)) p = d;
  }
  const moved = dist(d, p);
  // Stuck against a tree or a wall: think again soon and pick another way.
  const stuck = speed > 0 && moved < speed * dt * 0.3;
  return { ...d, x: p.x, z: p.z, angle, speed: moved / dt, nextThink: stuck ? 0 : d.nextThink };
}

/** In the evening herbivores walk to the water near their home to drink, until dark. */
export const DRINK_FROM = 18;
export const DRINK_TO = 20.5;
const DRINK_REACH = 45;
const shores = new Map<string, Vec2 | null>();

/** The nearest shore around a point (within 45 m), or null when there is no water. */
export function shoreNear(world: World, from: Vec2): Vec2 | null {
  const key = `${world.seed}:${Math.round(from.x)}:${Math.round(from.z)}`;
  const known = shores.get(key);
  if (known !== undefined) return known;
  let best: Vec2 | null = null;
  let bestR = Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    for (let r = 4; r <= DRINK_REACH && r < bestR; r += 3) {
      const p = { x: from.x + Math.sin(a) * r, z: from.z + Math.cos(a) * r };
      if (world.height(p.x, p.z) < WATER_LEVEL + 0.2) {
        best = p;
        bestR = r;
        break;
      }
    }
  }
  if (shores.size > 2000) shores.clear();
  shores.set(key, best);
  return best;
}

/** Plain herbivores of the land go to drink; guards, raiders, flyers and swimmers do not. */
export function goesToDrink(d: WildDino, time: number): boolean {
  const info = SPECIES[d.species];
  if (info.predator || info.flies || info.water) return false;
  if (d.guard !== undefined || d.raid !== undefined) return false;
  const hour = hourAt(time);
  return hour >= DRINK_FROM && hour < DRINK_TO;
}

function think(
  world: World,
  was: WildDino,
  time: number,
  rng: Rng,
  mother: WildDino | null = null,
): WildDino {
  if (time < was.nextThink) return was;
  const d: WildDino = { ...was, act: undefined };
  if (mother) {
    // A baby keeps near its mother, and sometimes plays round and round next to her.
    if (dist(d, mother) > MOTHER_NEAR)
      return { ...d, mode: 'wander', angle: headingTo(d, mother), nextThink: time + 1 };
    if (rng.next() < 0.35)
      return { ...d, mode: 'wander', act: 'play', nextThink: time + 2 + rng.next() * 2 };
    return { ...d, mode: 'idle', act: idleAct(d, rng), nextThink: time + 1.5 + rng.next() * 2 };
  }
  if (goesToDrink(d, time)) {
    const shore = shoreNear(world, d.home);
    if (shore) {
      const far = dist(d, shore) > 3;
      return {
        ...d,
        mode: far ? 'wander' : 'idle',
        angle: headingTo(d, shore),
        nextThink: time + (far ? 1.5 : 3) + rng.next() * 2,
      };
    }
  }
  const fromHome = dist(d, d.home);
  if (fromHome > WANDER_RADIUS) {
    return {
      ...d,
      mode: 'wander',
      angle: headingTo(d, d.home),
      nextThink: time + 2 + rng.next() * 2,
    };
  }
  if (rng.next() < 0.4)
    return { ...d, mode: 'idle', act: idleAct(d, rng), nextThink: time + 2 + rng.next() * 3 };
  return {
    ...d,
    mode: 'wander',
    angle: d.angle + (rng.next() - 0.5) * 2.5,
    nextThink: time + 2 + rng.next() * 3,
  };
}

interface HeroInfo extends Vec2 {
  running: boolean;
}

/** One dinosaur for one step. May give the hero a fright. */
function stepDino(
  world: World,
  d: WildDino,
  hero: HeroInfo,
  time: number,
  dt: number,
  rng: Rng,
  mounted = false,
  mother: WildDino | null = null,
): { dino: WildDino; scared: boolean } {
  const info = SPECIES[d.species];
  // Every dart makes it drowsy and slow, so a hunter can catch up with it.
  const drowsy = 1 - (0.6 * d.sleepiness) / needOf(d);
  const run = info.runSpeed * (d.baby ? 0.8 : 1) * drowsy;
  const toHero = dist(d, hero);

  if (d.mode === 'raid') {
    // A poacher leads his predator to the farm; it does not stop for the hero.
    const drowsy = 1 - (0.6 * d.sleepiness) / needOf(d);
    return {
      dino: moveDino(world, d, headingTo(d, d.home), RAID_SPEED * drowsy, dt),
      scared: false,
    };
  }

  if (d.mode === 'sleep') {
    if (time < d.until) return { dino: { ...d, speed: 0 }, scared: false };
    // Wakes up and walks away (predators too: they are sleepy and grumpy).
    return {
      dino: { ...d, mode: 'retreat', sleepiness: 0, netted: false, until: time + RETREAT_SECONDS },
      scared: false,
    };
  }

  // Sleepiness slowly wears off.
  let next = d;
  if (d.sleepiness > 0 && time - d.drowsyAt >= SLEEPINESS_FADE_SECONDS) {
    next = { ...next, sleepiness: next.sleepiness - 1, drowsyAt: time };
  }

  if (next.mode === 'retreat') {
    if (time >= next.until) next = { ...next, mode: 'idle', nextThink: time };
    else
      return { dino: moveDino(world, next, headingTo(hero, next), run * 0.6, dt), scared: false };
  }

  if (info.predator && mounted) {
    // A hero on a dinosaur is too big to chase.
    if (next.mode === 'chase') next = { ...next, mode: 'idle', nextThink: time };
  } else if (info.predator) {
    if (toHero < scareDistance(next)) {
      return { dino: { ...next, mode: 'retreat', until: time + RETREAT_SECONDS }, scared: true };
    }
    const chasing = next.mode === 'chase' ? toHero < GIVE_UP_RADIUS : toHero < CHASE_RADIUS;
    if (chasing)
      return {
        dino: moveDino(world, { ...next, mode: 'chase' }, headingTo(next, hero), run, dt),
        scared: false,
      };
    if (next.mode === 'chase') next = { ...next, mode: 'idle', nextThink: time };
  } else {
    const fleeAt = hero.running ? FLEE_RADIUS_RUNNING : FLEE_RADIUS;
    const fleeing = next.mode === 'flee' ? toHero < CALM_RADIUS : toHero < fleeAt;
    if (fleeing) {
      const away = headingTo(hero, next) + Math.sin(time * 1.3 + next.x) * 0.35;
      return { dino: moveDino(world, { ...next, mode: 'flee' }, away, run, dt), scared: false };
    }
    if (next.mode === 'flee') next = { ...next, mode: 'idle', nextThink: time };
  }

  next = think(world, next, time, rng, mother);
  if (next.mode === 'idle') return { dino: { ...next, speed: 0 }, scared: false };
  if (next.act === 'play') {
    const turned = { ...next, angle: next.angle + PLAY_TURN * dt };
    return { dino: moveDino(world, turned, turned.angle, PLAY_SPEED, dt), scared: false };
  }
  return {
    dino: moveDino(world, next, next.angle, WANDER_SPEED * (d.baby ? 0.8 : 1), dt),
    scared: false,
  };
}

/** A Dark Town guard hit while a smaller one is still awake: the order is broken. */
export function outOfOrder(wild: readonly WildDino[], target: WildDino): boolean {
  if (target.guard !== DARK_CAMP) return false;
  return wild.some(
    (d) => d.guard === DARK_CAMP && d.id !== target.id && awake(d) && sizeOf(d) < sizeOf(target),
  );
}

/** Every guard of the Dark Town yard wakes up and comes for the hero. */
export function wakeYard(wild: readonly WildDino[], time: number): WildDino[] {
  return wild.map((d) =>
    d.guard === DARK_CAMP && !d.netted
      ? { ...d, mode: 'chase', sleepiness: 0, drowsyAt: time, until: 0 }
      : d,
  );
}

/** Adds sleepiness; a dinosaur that has enough falls asleep for a while. */
export function addSleepiness(d: WildDino, amount: number, time: number): WildDino {
  if (!awake(d)) return d;
  const sleepiness = d.sleepiness + amount;
  if (sleepiness >= needOf(d))
    return { ...d, sleepiness: needOf(d), mode: 'sleep', until: time + SLEEP_SECONDS, speed: 0 };
  // A hit makes herbivores run away and predators come for the hero (a raider keeps going).
  const mode = d.mode === 'raid' ? 'raid' : SPECIES[d.species].predator ? 'chase' : 'flee';
  return { ...d, sleepiness, mode, drowsyAt: time };
}

export interface HuntInput {
  fire: boolean;
  cloud: boolean;
  trap: boolean;
}

export interface HuntStepResult {
  hunt: HuntState;
  /** Where the hero ends up (a fright pushes them back; fainting sends them home). */
  hero: Vec2;
  events: HuntEvent[];
}

/**
 * One step of the hunt: shooting, darts in flight, sleep clouds, net traps, wild dinosaurs
 * moving, frights and courage.
 */
export function stepHunt(
  world: World,
  hunt: HuntState,
  hero: HeroInfo & { angle: number },
  home: Vec2,
  input: HuntInput,
  gear: Gear,
  time: number,
  dt: number,
  rng: Rng,
): HuntStepResult {
  const events: HuntEvent[] = [];
  let h = hunt;
  let heroAt: Vec2 = { x: hero.x, z: hero.z };
  const range = gear.upgrades.range ? LONG_RANGE : DART_RANGE;

  if (input.fire && time >= h.reloadAt) {
    if (gear.darts <= 0) events.push({ type: 'noDarts' });
    else {
      const target = aimTarget(h, hero, gear);
      const angle = target ? headingTo(hero, target) : hero.angle;
      events.push({ type: 'dartFired' });
      h = {
        ...h,
        reloadAt: time + RELOAD_SECONDS,
        nextShotId: h.nextShotId + 1,
        shots: [
          ...h.shots,
          {
            id: h.nextShotId,
            x: hero.x,
            z: hero.z,
            angle,
            target: target?.id ?? null,
            travelled: 0,
            range,
          },
        ],
      };
    }
  }

  if (input.cloud) {
    if (!gear.upgrades.cloud) events.push({ type: 'needUpgrade', upgrade: 'cloud' });
    else if (gear.darts < CLOUD_DARTS) events.push({ type: 'noDarts' });
    else {
      const target = aimTarget(h, hero, gear);
      const at = target ?? {
        x: hero.x + Math.sin(hero.angle) * 8,
        z: hero.z + Math.cos(hero.angle) * 8,
      };
      events.push({ type: 'cloudThrown' });
      const wild = h.wild.map((d) => {
        if (!awake(d) || dist(d, at) > CLOUD_RADIUS) return d;
        const after = addSleepiness(d, CLOUD_SLEEPINESS, time);
        if (!awake(after)) events.push({ type: 'asleep', species: d.species, color: d.color });
        return after;
      });
      h = {
        ...h,
        wild,
        nextShotId: h.nextShotId + 1,
        clouds: [...h.clouds, { id: h.nextShotId, x: at.x, z: at.z, until: time + CLOUD_SECONDS }],
      };
    }
  }

  if (input.trap) {
    if (!gear.upgrades.net) events.push({ type: 'needUpgrade', upgrade: 'net' });
    else if (gear.nets <= 0) events.push({ type: 'noNets' });
    else {
      events.push({ type: 'trapPlaced' });
      const at = { x: hero.x + Math.sin(hero.angle) * 1.5, z: hero.z + Math.cos(hero.angle) * 1.5 };
      h = { ...h, nextShotId: h.nextShotId + 1, traps: [...h.traps, { id: h.nextShotId, ...at }] };
    }
  }

  // Darts in flight follow their target.
  if (h.shots.length > 0) {
    let wild = h.wild;
    const shots: Shot[] = [];
    for (const s of h.shots) {
      const target = s.target ? wild.find((d) => d.id === s.target) : undefined;
      const angle = target && awake(target) ? headingTo(s, target) : s.angle;
      const step = DART_SPEED * dt;
      const moved = {
        ...s,
        angle,
        x: s.x + Math.sin(angle) * step,
        z: s.z + Math.cos(angle) * step,
        travelled: s.travelled + step,
      };
      if (target && awake(target) && dist(moved, target) < hitDistance(target)) {
        if (outOfOrder(wild, target)) {
          events.push({ type: 'yardWake', species: target.species });
          wild = wakeYard(wild, time);
          continue;
        }
        const after = addSleepiness(target, 1, time);
        events.push(
          awake(after)
            ? { type: 'dartHit', species: target.species, left: needOf(target) - after.sleepiness }
            : { type: 'asleep', species: target.species, color: target.color },
        );
        wild = wild.map((d) => (d.id === target.id ? after : d));
        continue;
      }
      if (moved.travelled < s.range + 4) shots.push(moved);
    }
    h = { ...h, wild, shots };
  }

  if (h.clouds.some((c) => c.until <= time))
    h = { ...h, clouds: h.clouds.filter((c) => c.until > time) };

  // Net traps catch a herbivore walking by.
  if (h.traps.length > 0) {
    let wild = h.wild;
    const traps = h.traps.filter((t) => {
      const victim = wild.find(
        (d) =>
          awake(d) &&
          !SPECIES[d.species].predator &&
          !SPECIES[d.species].flies &&
          dist(d, t) < NET_RADIUS + radiusOf(d),
      );
      if (!victim) return true;
      events.push({ type: 'trapSprung', species: victim.species });
      wild = wild.map((d) =>
        d.id === victim.id
          ? {
              ...d,
              mode: 'sleep',
              netted: true,
              sleepiness: needOf(d),
              until: time + SLEEP_SECONDS,
              x: t.x,
              z: t.z,
              speed: 0,
            }
          : d,
      );
      return false;
    });
    h = { ...h, wild, traps };
  }

  // A raider put to sleep: the raid is over, the poacher runs off.
  if (h.wild.some((d) => d.raid !== undefined && d.mode === 'sleep')) {
    h = {
      ...h,
      wild: h.wild.map((d) => {
        if (d.raid === undefined || d.mode !== 'sleep') return d;
        events.push({ type: 'raidStopped', id: d.raid });
        const left: WildDino = { ...d, leaving: true };
        delete left.raid;
        return left;
      }),
    };
  }

  // Wild dinosaurs.
  let courage = h.courage;
  let courageAt = h.courageAt;
  const wild = h.wild.map((d) => {
    const mother = motherOf(h.wild, d);
    const { dino, scared } = stepDino(world, d, hero, time, dt, rng, gear.mount !== null, mother);
    if (scared) {
      courage -= 1;
      events.push({ type: 'scared', species: d.species, courage: Math.max(0, courage) });
      const away = headingTo(dino, heroAt);
      heroAt = { x: heroAt.x + Math.sin(away) * 3, z: heroAt.z + Math.cos(away) * 3 };
      courageAt = time + COURAGE_REGEN_SECONDS;
    }
    return dino;
  });
  if (courage <= 0) {
    events.push({ type: 'fainted' });
    courage = COURAGE_MAX;
    heroAt = home;
  } else if (courage < COURAGE_MAX && time >= courageAt) {
    courage += 1;
    courageAt = time + COURAGE_REGEN_SECONDS;
  } else if (courage >= COURAGE_MAX) {
    courageAt = time + COURAGE_REGEN_SECONDS;
  }
  // A raider at the farm gate; a stopped raider that woke up runs off for good.
  const staying = wild.filter((d) => {
    if (d.raid !== undefined && d.mode === 'raid' && dist(d, d.home) < 3) {
      events.push({ type: 'raidArrived', id: d.raid });
      return false;
    }
    return !(d.leaving && d.mode !== 'sleep');
  });
  h = { ...h, wild: staying, courage, courageAt };

  return { hunt: h, hero: heroAt, events };
}

/** Takes a sleeping dinosaur to the farm; its spot gets a new one much later. */
export function catchDino(
  hunt: HuntState,
  id: string,
  time: number,
): { hunt: HuntState; dino: WildDino | null } {
  const dino = hunt.wild.find((d) => d.id === id && d.mode === 'sleep') ?? null;
  if (!dino) return { hunt, dino: null };
  return {
    hunt: {
      ...hunt,
      wild: hunt.wild.filter((d) => d.id !== id),
      caught: { ...hunt.caught, [id]: time + RESPAWN_SECONDS },
    },
    dino,
  };
}

/** Height of a dinosaur above the ground (pterodactyls fly unless asleep). */
export const flyHeight = (d: WildDino, time: number) =>
  SPECIES[d.species].flies && d.mode !== 'sleep' ? FLY_HEIGHT + Math.sin(time * 2 + d.x) * 0.4 : 0;
