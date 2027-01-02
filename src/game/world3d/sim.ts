import { pageWaits } from '@/game/diary';
import { NO_FARM, type FarmLink, type FarmUse } from '@/game/farm/farm';
import { mapOf } from '@/game/maps';
import { DARK_CAMP } from '@/game/poachers';
import type { Rng } from '@/game/rng';
import type { Species } from '@/game/types';
import { tentAt, type TentTab } from '@/game/world3d/camp';
import type { Tree } from '@/game/world3d/chunk';
import { DAY_LENGTH, dayLight, hourAt } from '@/game/world3d/dayNight';
import {
  dist,
  pushOutOfCircle,
  pushOutOfRect,
  rectOverlapsCircle,
  type Rect,
  type Vec2,
} from '@/game/world3d/geometry';
import {
  catchDino,
  catchDistance,
  createHunt,
  NO_GEAR,
  stepHunt,
  syncWild,
  type DigPoint,
  type Gear,
  isFlyer,
  type Mount,
  type HuntEvent,
  type HuntState,
} from '@/game/world3d/hunt';
import type { FlaskPuzzle } from '@/game/world3d/labs';
import {
  GOLD_VEIN_COINS,
  GOLD_VEIN_METAL,
  MINE_VEINS,
  mineAllows,
  toLocal,
  toWorld,
  underHill,
  VEIN_METAL,
  VEIN_REACH,
  veinKey,
} from '@/game/world3d/mines';
import { placeKey, type MysteryKind } from '@/game/world3d/mystery';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import { CAMP_RADIUS, type World } from '@/game/world3d/world';
import { msg, type Msg, type TextKey } from '@/i18n/msg';

const TENT_PROMPT = {
  quests: 'prompt.tent.quests',
  shop: 'prompt.tent.shop',
  nest: 'prompt.tent.nest',
  work: 'prompt.tent.work',
  pedia: 'prompt.tent.pedia',
} as const satisfies Record<TentTab, TextKey>;

export const HERO_RADIUS = 0.45;
export const HERO_SPEED = 6;
export const RUN_FACTOR = 1.9;
export const SWIM_FACTOR = 0.5;
export const TURN_SPEED = 2.6;
/** Metres of walking that count as one game step (for hatching eggs). */
export const STEP_METERS = 2;
export const INTERACT_DISTANCE = 2.2;
/** A dig site's square: E works from its edge. */
export const DIG_REACH = 3;
/** How close to the museum's door E takes the hero in. */
const MUSEUM_REACH = 3.5;
/** How far from its middle a mystery place can be used: inside the stone ring, by the ribs. */
export const PLACE_REACH: Record<MysteryKind, number> = { stones: 4, bones: 4, camp: 3, nest: 2.5 };
export const PICKUP_DISTANCE = 1.1;
export const BOX_REFILL_SECONDS = 180;
export const DEBRIS_RESPAWN_SECONDS = 240;
export const FOOD_RESPAWN_SECONDS = 120;
/** The farm lives on in small steps of this many seconds. */
export const FARM_TICK_SECONDS = 2;
/** Poachers set off when the clock passes this hour. */
export const NIGHTFALL_HOUR = 21;
/** Planks from a tree; a cut tree grows back in three days, a dug vein in one. */
export const CHOP_PLANKS = 3;
export const TREE_REGROW = 3 * DAY_LENGTH;
export const VEIN_REGROW = DAY_LENGTH;
/** Seconds the hero swings the axe or the pickaxe (standing still). */
export const WORK_SECONDS = 1.6;
/** Trees that give planks (a cactus or a rock gives none). */
export const WOODY: ReadonlySet<Tree['kind']> = new Set(['leafy', 'pine', 'palm', 'dead']);

export interface Hero extends Vec2 {
  /** Facing angle around the vertical axis; 0 looks towards +z. */
  angle: number;
  moving: boolean;
  running: boolean;
  /** Height above the ground while flying on a pterosaur (missing or 0 on the ground). */
  alt?: number;
  /** Seconds in the air without "forward": after a while the flyer lands by itself. */
  idle?: number;
}

/**
 * Everything the player changed in the world. Keys are stable ids of generated things,
 * so the changes survive when a chunk is unloaded and generated again.
 */
export interface SimState {
  hero: Hero;
  time: number;
  /** Metres walked that have not been turned into steps yet. */
  walked: number;
  /** Boxes that were opened: id → time when they are full again. */
  boxes: Record<string, number>;
  /** Debris piles that were taken: id → time when they come back. */
  debris: Record<string, number>;
  /** Food that was eaten: id → time when it grows back. */
  food: Record<string, number>;
  /** Trees cut down: id → the time they were cut (they grow back in TREE_REGROW). */
  cut?: Record<string, number>;
  /** Veins dug: `mine/vein` → the time they were dug (they grow back in VEIN_REGROW). */
  mined?: Record<string, number>;
  /** The hero is swinging the axe or the pickaxe until then, standing still. */
  work?: { kind: 'chop' | 'dig'; until: number; at: Vec2 } | null;
  hunt: HuntState;
}

export interface SimInput {
  /** -1 back … 1 forward. */
  forward: number;
  /** -1 right … 1 left. */
  turn: number;
  run: boolean;
  /** True for the one frame in which E was pressed. */
  interact: boolean;
  /** Space: shoot a sleep dart. */
  fire: boolean;
  /** F: throw a sleep cloud. */
  cloud: boolean;
  /** T: set a net trap. */
  trap: boolean;
}

export type SimEvent =
  | { type: 'steps'; count: number }
  | { type: 'darts'; amount: number; building: 'house' | 'center' }
  | { type: 'boxEmpty' }
  | { type: 'materials'; planks: number; metal: number }
  | { type: 'debrisEmpty' }
  | { type: 'food'; kind: 'berry' | 'meat' }
  | { type: 'enter'; place: 'home'; tab: TentTab }
  | { type: 'camp'; id: number; guards: number }
  | { type: 'crateLocked'; id: string }
  | { type: 'flask'; id: string; biome: Biome; puzzle: FlaskPuzzle }
  | { type: 'page'; id: string }
  /** E at Tom's map on a wall. */
  | { type: 'map'; id: string }
  /** E at the start of a line of tracks: whose they are and where the herd is. */
  | { type: 'trail'; species: Species; to: Vec2 }
  /** E at a mystery place (`night` for the stars over the stones). */
  | { type: 'place'; id: string; kind: MysteryKind; night: boolean }
  | { type: 'dig'; id: number }
  | { type: 'museum' }
  | { type: 'tookOff' }
  | { type: 'landed' }
  | { type: 'flyNets' }
  /** Tried to land over a lake: the flyer keeps low over the water. */
  | { type: 'flyWater' }
  | { type: 'landFirst' }
  | { type: 'nightfall' }
  /** Only for the eye: a rainbow came out after the rain (the scene adds it, not the sim). */
  | { type: 'rainbow' }
  /** The buddy smelled something (or the hero got there: null), or met its own kind. */
  | { type: 'sniff'; at: { x: number; z: number; what: 'crate' | 'page' | 'place' } | null }
  | { type: 'buddyFriends'; species: Species }
  /** The scene noticed a mystery place close by. */
  | { type: 'mystery'; kind: MysteryKind }
  /** The first eruption of a volcano seen from near by. */
  | { type: 'volcano' }
  | { type: 'goldCrate' }
  | { type: 'farmUse'; id: number; use: FarmUse }
  /** A tree cut down with the axe: planks. */
  | { type: 'chop'; id: string; planks: number }
  /** A vein dug with the pickaxe: metal (and coins from the golden one). */
  | { type: 'ore'; gold: boolean; metal: number; coins: number }
  /** A vein, but no pickaxe yet (it is sold in the shop). */
  | { type: 'noPickaxe' }
  | { type: 'farmTick'; seconds: number }
  | HuntEvent;

export type Interaction =
  | { kind: 'box'; id: string; gold: boolean }
  | { kind: 'debris'; id: string }
  /** The flask in a lost lab (opened ones are not offered). */
  | { kind: 'flask'; id: string }
  /** A page of the expedition diary (spots that gave one are not offered). */
  | { kind: 'page'; id: string }
  /** Tom's map on the wall of a station or a lab (always there to read). */
  | { kind: 'map'; id: string }
  /** The 🐾 sign where a line of tracks begins. */
  | { kind: 'trail'; id: string; species: Species }
  /** A mystery place whose puzzle (or stash) is not done yet. */
  | { kind: 'place'; id: string; place: MysteryKind }
  /** An open dig site. */
  | { kind: 'dig'; id: number }
  /** A tree to cut down with the axe. */
  | { kind: 'tree'; id: string }
  /** A vein of ore in a mine's hall. */
  | { kind: 'vein'; mine: number; vein: number; gold: boolean }
  | { kind: 'museum' }
  /** The camp gate (opens the quests) or the door of one of its tents. */
  | { kind: 'home'; tab: TentTab; tent: boolean }
  | { kind: 'dark' }
  | { kind: 'camp'; id: number }
  | { kind: 'dino'; id: string; species: Species }
  | { kind: 'farm'; id: number; use: FarmUse; label: Msg };

export const NO_INPUT: SimInput = {
  forward: 0,
  turn: 0,
  run: false,
  interact: false,
  fire: false,
  cloud: false,
  trap: false,
};

export function spawnPoint(world: World): Vec2 {
  const { gate } = world.landmarks.home;
  return { x: gate.x + 9, z: gate.z };
}

export function createSim(world: World): SimState {
  return {
    hero: { ...spawnPoint(world), angle: Math.PI / 2, moving: false, running: false },
    time: 0,
    walked: 0,
    boxes: {},
    debris: {},
    food: {},
    hunt: createHunt(),
  };
}

const nearRects = (extra: readonly Rect[], p: Vec2, r: number) =>
  extra.filter((x) => rectOverlapsCircle(x, { ...p, r }));

/** Pushes a point out of anything solid (used for placing the hero). */
export function settle(world: World, p: Vec2, extra: readonly Rect[] = []): Vec2 {
  let q = p;
  for (let pass = 0; pass < 4; pass++) {
    const { circles, rects } = world.solidsNear(q, 6);
    for (const c of circles) q = pushOutOfCircle(q, HERO_RADIUS, c);
    for (const r of [...rects, ...nearRects(extra, q, 6)]) q = pushOutOfRect(q, HERO_RADIUS, r);
  }
  return q;
}

/** True while a cut tree is gone (a stump, then a sapling too small to bump into). */
export const treeGone = (cut: Readonly<Record<string, number>>, id: string, time: number) => {
  const at = cut[id];
  return at !== undefined && time - at < TREE_REGROW;
};

export function moveWithCollisions(
  world: World,
  from: Vec2,
  to: Vec2,
  extra: readonly Rect[] = [],
  cut: Readonly<Record<string, number>> = {},
  time = 0,
): Vec2 {
  let p = to;
  const solids = world.solidsNear(to, 3);
  const circles = solids.circles.filter((c) => !('id' in c) || !treeGone(cut, String(c.id), time));
  const rects = [...solids.rects, ...nearRects(extra, to, 3)];
  for (let pass = 0; pass < 3; pass++) {
    for (const c of circles) p = pushOutOfCircle(p, HERO_RADIUS, c);
    for (const r of rects) p = pushOutOfRect(p, HERO_RADIUS, r);
  }
  // A push can never move the hero further than the step itself plus a little.
  if (dist(from, p) > dist(from, to) + 1) return from;
  // A mine's hill is rock: only its tunnel is walked in (out of the rock always works).
  const mine = world.mineAt(p);
  if (mine && !mineAllows(mine, p, HERO_RADIUS) && mineAllows(mine, from, HERO_RADIUS)) return from;
  return p;
}

export const isFull = (record: Record<string, number>, id: string, time: number) =>
  (record[id] ?? 0) <= time;

/** The closest thing the hero can use with E, if any. */
export function nearestInteraction(
  world: World,
  sim: SimState,
  farm: FarmLink = NO_FARM,
  labs: Readonly<Record<string, true>> = {},
  diary: Readonly<Record<number, string>> = {},
  places: Readonly<Record<string, true>> = {},
  digs: readonly DigPoint[] = [],
): Interaction | null {
  const h = sim.hero;
  const options: { d: number; i: Interaction }[] = [];
  for (const chunk of world.chunksNear(h, INTERACT_DISTANCE)) {
    for (const b of chunk.boxes) {
      const d = dist(h, b);
      // An opened golden crate stays empty for ever: nothing to do there.
      if (b.gold && sim.hunt.gold[b.id]) continue;
      if (d < INTERACT_DISTANCE) options.push({ d, i: { kind: 'box', id: b.id, gold: b.gold } });
    }
    for (const b of chunk.debris) {
      const d = dist(h, b);
      if (d < INTERACT_DISTANCE) options.push({ d: d + 0.1, i: { kind: 'debris', id: b.id } });
    }
    for (const f of chunk.flasks) {
      if (labs[f.id]) continue;
      const d = dist(h, f);
      // The flask is what a lab is about: it comes before the crate next to it.
      if (d < INTERACT_DISTANCE + 0.4) options.push({ d: d - 0.3, i: { kind: 'flask', id: f.id } });
    }
    for (const p of chunk.pages) {
      const d = dist(h, p);
      // Whatever is closer wins; a crate just as close comes first.
      if (d < INTERACT_DISTANCE && pageWaits(diary, p.id))
        options.push({ d: d + 0.05, i: { kind: 'page', id: p.id } });
    }
    for (const b of chunk.buildings) {
      const m = mapOf(b);
      if (!m) continue;
      const d = dist(h, m);
      if (d < INTERACT_DISTANCE) options.push({ d: d + 0.08, i: { kind: 'map', id: m.id } });
    }
  }
  for (const chunk of world.chunksNear(h, 64)) {
    for (const t of chunk.trails) {
      const d = dist(h, t);
      if (d < INTERACT_DISTANCE)
        options.push({ d: d + 0.2, i: { kind: 'trail', id: t.id, species: t.species } });
    }
  }
  const night = dayLight(sim.time).isNight;
  for (const chunk of world.chunksNear(h, PLACE_REACH.stones + INTERACT_DISTANCE)) {
    for (const m of chunk.mystery) {
      // The giant bones are only to look at now: digs open there (see arch.ts).
      if (m.kind === 'bones') continue;
      // Stones done by day still say to come back at night, until the stars are done too.
      const done = places[placeKey(m.id, m.kind, night)];
      if (done && (m.kind !== 'stones' || night || places[placeKey(m.id, m.kind, true)])) continue;
      const d = Math.max(0, dist(h, m) - PLACE_REACH[m.kind]);
      // Anything else close by (the diary page lying in the place) comes first.
      if (d < INTERACT_DISTANCE)
        options.push({
          d: d + INTERACT_DISTANCE + 0.1,
          i: { kind: 'place', id: m.id, place: m.kind },
        });
    }
  }
  for (const g of digs) {
    const d = Math.max(0, dist(h, g) - DIG_REACH);
    if (d < INTERACT_DISTANCE) options.push({ d: d + 0.15, i: { kind: 'dig', id: g.id } });
  }
  // Trees to cut (after everything else close by: a crate or a page by a tree comes first).
  const cut = sim.cut ?? {};
  for (const chunk of world.chunksNear(h, INTERACT_DISTANCE + 1)) {
    for (const t of chunk.trees) {
      if (!WOODY.has(t.kind) || treeGone(cut, t.id, sim.time)) continue;
      const d = Math.max(0, dist(h, t) - t.r);
      if (d < INTERACT_DISTANCE - 0.6) options.push({ d: d + 0.6, i: { kind: 'tree', id: t.id } });
    }
  }
  // Veins in a mine's hall.
  const mine = world.mineAt(h);
  if (mine && underHill(toLocal(mine, h))) {
    const mined = sim.mined ?? {};
    MINE_VEINS.forEach((v, k) => {
      const at = mined[veinKey(mine.id, k)];
      if (at !== undefined && sim.time - at < VEIN_REGROW) return;
      const d = dist(h, toWorld(mine, v));
      if (d < VEIN_REACH)
        options.push({ d, i: { kind: 'vein', mine: mine.id, vein: k, gold: v.gold } });
    });
  }
  // The museum's door.
  const door = world.landmarks.museum.door;
  const toDoor = dist(h, door);
  if (toDoor < MUSEUM_REACH) options.push({ d: toDoor, i: { kind: 'museum' } });
  for (const d of sim.hunt.wild) {
    if (d.mode !== 'sleep') continue;
    const reach = catchDistance(d);
    const dd = dist(h, d);
    // Sleeping dinosaurs come first: catching them is the point of the hunt.
    if (dd < reach) options.push({ d: dd - 2, i: { kind: 'dino', id: d.id, species: d.species } });
  }
  for (const f of farm.spots) {
    const { area } = f;
    const dx = Math.max(area.minX - h.x, 0, h.x - area.maxX);
    const dz = Math.max(area.minZ - h.z, 0, h.z - area.maxZ);
    const d = Math.hypot(dx, dz);
    if (d < INTERACT_DISTANCE) {
      options.push({
        d: d + (f.bias ?? 0),
        i: { kind: 'farm', id: f.id, use: f.use, label: f.label },
      });
    }
  }
  const { home, dark, camps } = world.landmarks;
  for (const c of camps) {
    const d = dist(h, c) - CAMP_RADIUS;
    if (d < INTERACT_DISTANCE + 1) options.push({ d, i: { kind: 'camp', id: c.id } });
  }
  const homeD = dist(h, home.gate);
  if (homeD < INTERACT_DISTANCE + 1.5) {
    options.push({ d: homeD, i: { kind: 'home', tab: 'quests', tent: false } });
  }
  const tent = tentAt(world.camp, h, INTERACT_DISTANCE + 0.6);
  if (tent) {
    const d = dist(h, tent.front) - 0.5;
    options.push({ d, i: { kind: 'home', tab: tent.tab, tent: true } });
  }
  const darkD = dist(h, dark.gate);
  if (darkD < INTERACT_DISTANCE + 1.5) options.push({ d: darkD, i: { kind: 'dark' } });
  options.sort((a, b) => a.d - b.d);
  return options[0]?.i ?? null;
}

function findById<T extends { id: string }>(
  world: World,
  sim: SimState,
  pick: (c: ReturnType<World['chunk']>) => T[],
  id: string,
) {
  for (const chunk of world.chunksNear(sim.hero, INTERACT_DISTANCE)) {
    const found = pick(chunk).find((x) => x.id === id);
    if (found) return found;
  }
  return null;
}

/** Guards of a camp that are awake. */
const guardsAwake = (sim: SimState, camp: number) =>
  sim.hunt.wild.filter((d) => d.guard === camp && d.mode !== 'sleep').length;

function interact(
  world: World,
  sim: SimState,
  farm: FarmLink,
  events: SimEvent[],
  gear: Gear,
): SimState {
  const target = nearestInteraction(
    world,
    sim,
    farm,
    gear.labs,
    gear.diary,
    gear.places,
    gear.digs,
  );
  if (!target) return sim;
  switch (target.kind) {
    case 'box': {
      const box = findById(world, sim, (c) => c.boxes, target.id);
      if (!box) return sim;
      if (box.gold) {
        // The safe in an abandoned centre opens once its power is fixed.
        if (!gear.poach.powered[box.id]) {
          events.push({ type: 'crateLocked', id: box.id });
          return sim;
        }
        events.push({ type: 'goldCrate' });
        return { ...sim, hunt: { ...sim.hunt, gold: { ...sim.hunt.gold, [box.id]: true } } };
      }
      if (!isFull(sim.boxes, box.id, sim.time)) {
        events.push({ type: 'boxEmpty' });
        return sim;
      }
      events.push({
        type: 'darts',
        amount: box.darts,
        building: box.darts > 5 ? 'center' : 'house',
      });
      return { ...sim, boxes: { ...sim.boxes, [box.id]: sim.time + BOX_REFILL_SECONDS } };
    }
    case 'debris': {
      const pile = findById(world, sim, (c) => c.debris, target.id);
      if (!pile) return sim;
      if (!isFull(sim.debris, pile.id, sim.time)) {
        events.push({ type: 'debrisEmpty' });
        return sim;
      }
      events.push({ type: 'materials', planks: pile.planks, metal: pile.metal });
      return { ...sim, debris: { ...sim.debris, [pile.id]: sim.time + DEBRIS_RESPAWN_SECONDS } };
    }
    case 'flask': {
      const flask = findById(world, sim, (c) => c.flasks, target.id);
      if (flask) {
        events.push({ type: 'flask', id: flask.id, biome: flask.biome, puzzle: flask.puzzle });
      }
      return sim;
    }
    case 'page':
      events.push({ type: 'page', id: target.id });
      return sim;
    case 'map':
      events.push({ type: 'map', id: target.id });
      return sim;
    case 'trail': {
      const trail = world
        .chunksNear(sim.hero, 64)
        .flatMap((c) => c.trails)
        .find((t) => t.id === target.id);
      if (trail) events.push({ type: 'trail', species: trail.species, to: trail.to });
      return sim;
    }
    case 'dig':
      events.push({ type: 'dig', id: target.id });
      return sim;
    case 'tree': {
      const tree = world
        .chunksNear(sim.hero, INTERACT_DISTANCE + 1)
        .flatMap((c) => c.trees)
        .find((t) => t.id === target.id);
      if (!tree) return sim;
      events.push({ type: 'chop', id: tree.id, planks: CHOP_PLANKS });
      return {
        ...sim,
        cut: { ...sim.cut, [tree.id]: sim.time },
        work: { kind: 'chop', until: sim.time + WORK_SECONDS, at: { x: tree.x, z: tree.z } },
        hero: { ...sim.hero, angle: Math.atan2(tree.x - sim.hero.x, tree.z - sim.hero.z) },
      };
    }
    case 'vein': {
      if (!gear.pickaxe) {
        events.push({ type: 'noPickaxe' });
        return sim;
      }
      const mine = world.mines[target.mine];
      const vein = MINE_VEINS[target.vein];
      if (!mine || !vein) return sim;
      const at = toWorld(mine, vein);
      events.push({
        type: 'ore',
        gold: vein.gold,
        metal: vein.gold ? GOLD_VEIN_METAL : VEIN_METAL,
        coins: vein.gold ? GOLD_VEIN_COINS : 0,
      });
      return {
        ...sim,
        mined: { ...sim.mined, [veinKey(mine.id, target.vein)]: sim.time },
        work: { kind: 'dig', until: sim.time + WORK_SECONDS, at },
        hero: { ...sim.hero, angle: Math.atan2(at.x - sim.hero.x, at.z - sim.hero.z) },
      };
    }
    case 'museum':
      events.push({ type: 'museum' });
      return sim;
    case 'place':
      events.push({
        type: 'place',
        id: target.id,
        kind: target.place,
        night: dayLight(sim.time).isNight,
      });
      return sim;
    case 'home':
      events.push({ type: 'enter', place: 'home', tab: target.tab });
      return sim;
    case 'dark':
      events.push({ type: 'camp', id: DARK_CAMP, guards: guardsAwake(sim, DARK_CAMP) });
      return sim;
    case 'camp':
      events.push({ type: 'camp', id: target.id, guards: guardsAwake(sim, target.id) });
      return sim;
    case 'farm':
      events.push({ type: 'farmUse', id: target.id, use: target.use });
      return sim;
    case 'dino': {
      const { hunt, dino } = catchDino(sim.hunt, target.id, sim.time);
      if (!dino) return sim;
      events.push({ type: 'caught', species: dino.species, color: dino.color, baby: dino.baby });
      return { ...sim, hunt };
    }
  }
}

/** Forgets refill timers that have run out, so the save stays small. */
function prune(record: Record<string, number>, time: number): Record<string, number> {
  const entries = Object.entries(record);
  const kept = entries.filter(([, t]) => t > time);
  return kept.length === entries.length ? record : Object.fromEntries(kept);
}

function updateTimers(world: World, sim: SimState, dt: number, events: SimEvent[]): SimState {
  let next = sim;
  if (
    Math.floor(sim.time / FARM_TICK_SECONDS) !== Math.floor((sim.time - dt) / FARM_TICK_SECONDS)
  ) {
    events.push({ type: 'farmTick', seconds: FARM_TICK_SECONDS });
  }
  const whole = Math.floor(sim.time);
  if (whole !== Math.floor(sim.time - 1 / 60) && whole % 10 === 0) {
    next = {
      ...next,
      boxes: prune(next.boxes, sim.time),
      debris: prune(next.debris, sim.time),
      food: prune(next.food, sim.time),
    };
  }

  // Up in the air nothing is picked up by itself: berries and meat wait on
  // the ground until the hero lands.
  const inAir = isAirborne(sim.hero);
  for (const chunk of inAir ? [] : world.chunksNear(sim.hero, PICKUP_DISTANCE)) {
    for (const spot of chunk.food) {
      if (isFull(next.food, spot.id, sim.time) && dist(spot, sim.hero) < PICKUP_DISTANCE) {
        events.push({ type: 'food', kind: spot.kind });
        next = { ...next, food: { ...next.food, [spot.id]: sim.time + FOOD_RESPAWN_SECONDS } };
      }
    }
  }

  return next;
}

/** How much faster the hero goes on a dinosaur (flyers: in the air). */
export const MOUNT_SPEED: Record<Mount, number> = {
  raptor: 2.2,
  longneck: 1.5,
  quetzal: 2.6,
  ptero: 2.2,
};

/** Flying: the usual height over the ground, with Shift higher, and how fast it changes. */
export const FLY_ALT = 18;
export const FLY_HIGH = 30;
const CLIMB_SPEED = 7;
const SINK_SPEED = 5;
/** Without "forward" for this long, a flyer lands by itself. */
export const LAND_AFTER = 2;
/** Higher than this, the hero is in the air: walls and trees are below. */
export const AIRBORNE = 1.5;

/** Over a lake the flyer cannot land: it keeps this high over the water. */
export const OVER_WATER = AIRBORNE + 1.5;

/** The height of a flyer over what is below: the ground, or the water of a lake. */
export const heroAlt = (hero: Hero) => hero.alt ?? 0;
/** What a flyer flies over: the ground, or the lake's surface where the ground is deeper. */
export const surfaceAt = (world: World, p: Vec2) => Math.max(world.height(p.x, p.z), WATER_LEVEL);
/** Water below: no landing here. */
export const overWater = (world: World, p: Vec2) => world.height(p.x, p.z) < WATER_LEVEL - 0.2;
export const isAirborne = (hero: Hero) => heroAlt(hero) > AIRBORNE;

/** The poachers stretched nets over the Dark Town: no flying over it. */
export function inNets(world: World, p: Vec2): boolean {
  const { dark } = world.landmarks;
  return dist(dark, p) < dark.half * 1.6 + 12;
}

export function speedAt(
  world: World,
  hero: Vec2,
  run: boolean,
  mount: Mount | null = null,
): number {
  const swimming = !isAirborne(hero as Hero) && world.height(hero.x, hero.z) < WATER_LEVEL - 0.6;
  // A longneck walks through water as if it were grass.
  const swim = swimming && mount !== 'longneck' ? SWIM_FACTOR : 1;
  const ride = mount ? MOUNT_SPEED[mount] : 1;
  return HERO_SPEED * (run ? RUN_FACTOR : 1) * swim * ride;
}

/**
 * The height of a flyer: "forward" takes off and climbs (higher with Shift), letting go for a
 * while or E brings it down. Without a flyer (got off in the air) the hero floats down.
 */
function fly(
  world: World,
  hero: Hero,
  input: SimInput,
  dt: number,
  gear: Gear,
  events: SimEvent[],
): { alt: number; idle: number } {
  const alt = heroAlt(hero);
  const flyer = isFlyer(gear.mount);
  if (!flyer && alt === 0) return { alt: 0, idle: 0 };
  const before = hero.idle ?? 0;
  let idle = input.forward > 0 ? 0 : before + dt;
  if (input.interact && alt > 0) idle = LAND_AFTER;
  if (!flyer) idle = LAND_AFTER;
  let target =
    idle >= LAND_AFTER || (alt === 0 && input.forward <= 0) ? 0 : input.run ? FLY_HIGH : FLY_ALT;
  // The height is over the water's surface, so a lake never comes up to meet the flyer. Over
  // a lake it does not land: it keeps low and says to fly to the shore.
  if (flyer && alt > 0 && target === 0 && overWater(world, hero)) {
    target = OVER_WATER;
    if ((input.interact && alt > 0) || before < LAND_AFTER) events.push({ type: 'flyWater' });
  }
  const out =
    target > alt
      ? Math.min(target, alt + CLIMB_SPEED * dt)
      : Math.max(target, alt - SINK_SPEED * dt);
  if (alt === 0 && out > 0) events.push({ type: 'tookOff' });
  if (alt > 0 && out === 0) events.push({ type: 'landed' });
  return { alt: out, idle: out === 0 ? 0 : idle };
}

export function stepSim(
  world: World,
  sim: SimState,
  input: SimInput,
  dt: number,
  rng: Rng,
  gear: Gear = NO_GEAR,
  farm: FarmLink = NO_FARM,
): { sim: SimState; events: SimEvent[] } {
  const events: SimEvent[] = [];
  // Swinging the axe or the pickaxe: the hero stands still until the work is done.
  if (sim.work && sim.time < sim.work.until)
    input = { ...input, forward: 0, turn: 0, run: false, interact: false };
  const angle = sim.hero.angle + input.turn * TURN_SPEED * dt;
  const running = input.run && input.forward > 0;
  const flight = fly(world, sim.hero, input, dt, gear, events);
  const airborne = flight.alt > AIRBORNE;
  const speed =
    input.forward * speedAt(world, sim.hero, running, gear.mount) * (input.forward < 0 ? 0.6 : 1);
  const wanted = {
    x: sim.hero.x + Math.sin(angle) * speed * dt,
    z: sim.hero.z + Math.cos(angle) * speed * dt,
  };
  let moved: Vec2 =
    input.forward === 0
      ? sim.hero
      : airborne
        ? wanted
        : moveWithCollisions(world, sim.hero, wanted, farm.rects, sim.cut, sim.time);
  if (airborne && input.forward !== 0 && inNets(world, wanted) && !inNets(world, sim.hero)) {
    // Nets over the Dark Town: the flyer turns away and goes down outside.
    moved = sim.hero;
    flight.idle = LAND_AFTER;
    if (!sim.hero.idle || sim.hero.idle < LAND_AFTER) events.push({ type: 'flyNets' });
  }
  // Coming down onto a tree or a wall: step off it.
  if (flight.alt === 0 && heroAlt(sim.hero) > 0) moved = settle(world, moved, farm.rects);
  const walkedNow = dist(sim.hero, moved);
  let walked = sim.walked + walkedNow;
  const steps = Math.floor(walked / STEP_METERS);
  if (steps > 0) {
    walked -= steps * STEP_METERS;
    events.push({ type: 'steps', count: steps });
  }

  let next: SimState = {
    ...sim,
    time: sim.time + dt,
    walked,
    hero: {
      x: moved.x,
      z: moved.z,
      angle,
      moving: walkedNow > 0.001,
      running: running && walkedNow > 0.001,
      ...(flight.alt > 0 || heroAlt(sim.hero) > 0 ? { alt: flight.alt, idle: flight.idle } : {}),
    },
  };
  // In the air E means "land"; on the ground it does what it always does.
  if (input.interact && !airborne) next = interact(world, next, farm, events, gear);
  if (hourAt(sim.time) < NIGHTFALL_HOUR && hourAt(next.time) >= NIGHTFALL_HOUR) {
    events.push({ type: 'nightfall' });
  }
  next = updateTimers(world, next, dt, events);

  // Wild dinosaurs come and go with the hero, twice a second.
  if (Math.floor(next.time * 2) !== Math.floor(sim.time * 2) || sim.time === 0) {
    next = { ...next, hunt: syncWild(world, next.hunt, next.hero, next.time, rng, gear.poach) };
  }
  // No darts, clouds or nets from the air: they would fly anywhere.
  const shoot = airborne && (input.fire || input.cloud || input.trap);
  if (shoot) events.push({ type: 'landFirst' });
  const hunted = stepHunt(
    world,
    next.hunt,
    next.hero,
    spawnPoint(world),
    airborne ? { ...input, fire: false, cloud: false, trap: false } : input,
    gear,
    next.time,
    dt,
    rng,
  );
  events.push(...hunted.events);
  next = { ...next, hunt: hunted.hunt };
  if (hunted.hero.x !== next.hero.x || hunted.hero.z !== next.hero.z) {
    next = { ...next, hero: { ...next.hero, ...settle(world, hunted.hero, farm.rects) } };
  }
  return { sim: next, events };
}

export function interactionLabel(i: Interaction | null): Msg | null {
  if (!i) return null;
  switch (i.kind) {
    case 'farm':
      return i.label;
    case 'box':
      return msg(i.gold ? 'prompt.box.gold' : 'prompt.box');
    case 'debris':
      return msg('prompt.debris');
    case 'flask':
      return msg('prompt.flask');
    case 'page':
      return msg('prompt.page');
    case 'map':
      return msg('prompt.map');
    case 'place':
      return msg(`prompt.place.${i.place}`);
    case 'dig':
      return msg('prompt.dig');
    case 'tree':
      return msg('prompt.tree');
    case 'vein':
      return msg(i.gold ? 'prompt.vein.gold' : 'prompt.vein');
    case 'museum':
      return msg('prompt.museum');
    case 'trail':
      return msg('prompt.trail');
    case 'home':
      return i.tent ? msg(TENT_PROMPT[i.tab]) : msg('prompt.home');
    case 'dark':
      return msg('prompt.dark');
    case 'camp':
      return msg('prompt.camp');
    case 'dino':
      return msg('prompt.dino', { species: i.species });
  }
}
