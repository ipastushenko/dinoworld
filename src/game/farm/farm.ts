import {
  costText,
  isPen,
  ITEM,
  BABIES_PER_PEN,
  PEN_CAPACITY,
  penFor,
  type Cost,
  type FarmKind,
  GRAND_BEAUTY,
} from '@/game/farm/catalog';
import {
  BREED_HAPPY,
  BREED_SECONDS,
  DIG_COINS,
  GUARD_BONUS,
  MUSIC_BONUS,
  NANNY_SPEED,
  MAX_EGGS,
  PLOUGH_SPEED,
  PTERO_COINS,
  hasRole,
  isStar,
  ROLES,
  workRole,
  WORK_HAPPY,
} from '@/game/farm/jobs';
import {
  cellGap,
  gatePoint,
  boardPoint,
  isInside,
  movedTogether,
  placementProblem,
  PROBLEM_KEY,
  solidRects,
  worldRect,
  type FarmBuilding,
  type Rot,
} from '@/game/farm/layout';
import { kindKey } from '@/game/lab';
import { hatchNote, isAdult, recordHatched, tickEggs } from '@/game/nest';
import { pick, type Rng } from '@/game/rng';
import {
  COMMON_SPECIES,
  HATCH_STEPS,
  MEALS_TO_GROW,
  WILD_RARE_COLORS,
  type Role,
} from '@/game/species';
import type { Dino, DinoColor, Egg, FarmState, GameState, HybridTag, Species } from '@/game/types';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import { FARM_GROW_MAX, type FarmPlot } from '@/game/world3d/landmarks';
import { joinMsgs, msg, type Msg } from '@/i18n/msg';

/** Seconds for a full dinosaur to become very hungry. */
export const HUNGER_SECONDS = 240;
/** A dinosaur eats from the feeder once it is this hungry. */
export const EAT_BELOW = 0.5;
export const FEEDER_MAX = 10;
export const GARDEN_SECONDS = 40;
export const GARDEN_MAX = 4;
export const POND_SECONDS = 50;
export const POND_MAX = 4;
/** With an incubator, eggs get one step closer to hatching this often. */
export const INCUBATOR_STEP_SECONDS = 6;
/** A water pump waters pens this many cells away (about 14 m). */
export const PUMP_CELLS = 7;
/** An auto-feeder looks after pens this many cells away, topping up below this stock. */
export const AUTO_FEED_CELLS = 7;
export const AUTO_FEED_BELOW = 3;
/** Decorations this many cells from a pen make it prettier. */
export const BEAUTY_CELLS = 3;
export const BEAUTY_MAX = 2;
export const BEAUTY_MAX_GRAND = 4;

/** Seconds between visitors when the farm is small; more species bring them faster. */
export const VISIT_SECONDS = 40;
export const KASSA_MAX = 200;
/** How likely an egg laid on the farm has a rare colour (more if a parent has one). */
export const RARE_EGG_CHANCE = 0.08;
export const PARENT_COLOR_CHANCE = 0.3;

export const createFarm = (): FarmState => ({
  buildings: [],
  nextId: 1,
  stars: 0,
  clock: 0,
  visitors: 0,
  visitAt: 0,
  grow: 0,
});

/** How much the farm has grown by its stars alone: ⭐2 and ⭐4 make it bigger. */
export function growByStars(stars: number): number {
  return stars >= 4 ? 2 : stars >= 2 ? 1 : 0;
}

/**
 * The farm grows to `to` cells on every side. Nothing moves in the world: buildings only
 * count their cells from the new corner.
 */
export function growFarm(state: GameState, to: number): GameState {
  const grow = Math.min(FARM_GROW_MAX, to);
  const d = grow - state.farm.grow;
  if (d <= 0) return state;
  return {
    ...state,
    farm: {
      ...state.farm,
      grow,
      buildings: state.farm.buildings.map((b) => ({ ...b, i: b.i + d, j: b.j + d })),
    },
  };
}

const penOf = (farm: FarmState, dino: Dino) =>
  dino.pen === null ? undefined : farm.buildings.find((b) => b.id === dino.pen);

/** Which food a pen's feeder takes. */
export const feederFood = (kind: FarmKind): 'veg' | 'food' =>
  kind === 'penPlants' ? 'veg' : 'food';

/**
 * Gives every dinosaur without a home a pen that suits it: one with friends of its kind if
 * possible, otherwise the emptiest one. Grown-ups go first, and a pen takes at most
 * BABIES_PER_PEN babies, so there is always room left for a grown-up.
 */
export function assignPens(dinos: readonly Dino[], buildings: readonly FarmBuilding[]): Dino[] {
  const pens = buildings.filter((b) => isPen(b.kind));
  const count = new Map<number, number>();
  const babies = new Map<number, number>();
  const home = new Map<number, number | null>();
  const fits = (pen: FarmBuilding, baby: boolean) =>
    (count.get(pen.id) ?? 0) < PEN_CAPACITY &&
    (!baby || (babies.get(pen.id) ?? 0) < BABIES_PER_PEN);
  const settle = (d: Dino, pen: FarmBuilding) => {
    count.set(pen.id, (count.get(pen.id) ?? 0) + 1);
    if (!isAdult(d)) babies.set(pen.id, (babies.get(pen.id) ?? 0) + 1);
    home.set(d.id, pen.id);
  };
  const grownFirst = [...dinos].sort((a, b) => Number(isAdult(b)) - Number(isAdult(a)));
  // Who stays where they are: every grown-up, and babies while there is room for them.
  for (const d of grownFirst) {
    const pen = pens.find((p) => p.id === d.pen);
    const right = pen?.kind === penFor(d.species);
    if (pen && right && (isAdult(d) || fits(pen, true))) settle(d, pen);
    else home.set(d.id, null);
  }
  // Then the ones without a home move in.
  for (const d of grownFirst) {
    if (home.get(d.id) !== null) continue;
    const kind = penFor(d.species);
    const free = pens.filter((p) => p.kind === kind && fits(p, !isAdult(d)));
    const friends = (p: FarmBuilding) =>
      dinos.filter((o) => home.get(o.id) === p.id && o.species === d.species).length;
    const best = [...free].sort(
      (a, b) => friends(b) - friends(a) || (count.get(a.id) ?? 0) - (count.get(b.id) ?? 0),
    )[0];
    if (best) settle(d, best);
  }
  return dinos.map((d) => {
    const pen = home.get(d.id) ?? null;
    if (pen === d.pen) return d;
    return pen === null ? { ...d, pen: null } : { ...d, pen, fullness: Math.max(d.fullness, 0.6) };
  });
}

/** Room for one more baby in this pen: a free place, and fewer than BABIES_PER_PEN babies. */
export function babyRoom(dinos: readonly Dino[], pen: number): boolean {
  const inside = dinos.filter((d) => d.pen === pen);
  return inside.length < PEN_CAPACITY && inside.filter((d) => !isAdult(d)).length < BABIES_PER_PEN;
}

export interface Happiness {
  score: number;
  fed: boolean;
  water: boolean;
  play: boolean;
  friend: boolean;
  beauty: number;
  /** A guard keeps watch over the farm. */
  safe: boolean;
  /** A musician trumpets on the farm. */
  music: boolean;
}

/** A grown-up of this role in a pen and fed (a guard on watch, a musician trumpeting). */
const onDuty = (dinos: readonly Dino[], role: Role) =>
  dinos.some((d) => hasRole(d, role) && d.pen !== null && isAdult(d) && d.fullness >= 0.2);

/** A water pump close enough to water this pen. */
export const pumpNear = (buildings: readonly FarmBuilding[], pen: FarmBuilding) =>
  buildings.some((b) => b.kind === 'pump' && cellGap(b, pen) <= PUMP_CELLS);

/**
 * Auto-feeders top up the feeders of pens near them from the barn (carrots or meat), so the
 * keeper can be out hunting. Returns the buildings and what is left in the barn.
 */
export function autoFeed(
  buildings: readonly FarmBuilding[],
  barn: { veg: number; food: number },
): { buildings: FarmBuilding[]; veg: number; food: number } {
  const feeders = buildings.filter((b) => b.kind === 'autoFeeder');
  let { veg, food } = barn;
  const next = buildings.map((b) => {
    if (!isPen(b.kind) || b.stock >= AUTO_FEED_BELOW) return b;
    if (!feeders.some((f) => cellGap(f, b) <= AUTO_FEED_CELLS)) return b;
    const kind = feederFood(b.kind);
    const have = kind === 'veg' ? veg : food;
    const put = Math.min(have, FEEDER_MAX - b.stock);
    if (put <= 0) return b;
    if (kind === 'veg') veg -= put;
    else food -= put;
    return { ...b, stock: b.stock + put };
  });
  return { buildings: next, veg, food };
}

/** How happy a dinosaur in a pen is (0…100), and why. */
export function happiness(dino: Dino, farm: FarmState, dinos: readonly Dino[]): Happiness {
  const pen = penOf(farm, dino);
  if (!pen) {
    return {
      score: 0,
      fed: false,
      water: false,
      play: false,
      friend: false,
      beauty: 0,
      safe: false,
      music: false,
    };
  }
  const inside = farm.buildings.filter((b) => b !== pen && isInside(b, pen));
  const water = inside.some((b) => b.kind === 'trough') || pumpNear(farm.buildings, pen);
  const play = inside.some((b) => b.kind === 'playground');
  const friend = dinos.some(
    (o) => o.id !== dino.id && o.pen === pen.id && kindKey(o) === kindKey(dino),
  );
  const pretty = farm.buildings.filter(
    (b) => ITEM[b.kind].beauty > 0 && cellGap(b, pen) <= BEAUTY_CELLS,
  );
  // Small decorations give up to 2; a grand one nearby lets beauty grow up to 4.
  const grand = pretty.some((b) => ITEM[b.kind].beauty >= GRAND_BEAUTY);
  const beauty = Math.min(
    grand ? BEAUTY_MAX_GRAND : BEAUTY_MAX,
    pretty.reduce((sum, b) => sum + ITEM[b.kind].beauty, 0),
  );
  const safe = onDuty(dinos, 'guard');
  const music = onDuty(dinos, 'music');
  const food = dino.fullness >= EAT_BELOW ? 30 : dino.fullness >= 0.2 ? 15 : 0;
  const score = Math.min(
    100,
    25 +
      food +
      (water ? 15 : 0) +
      (play ? 15 : 0) +
      (friend ? 10 : 0) +
      beauty * 5 +
      (safe ? GUARD_BONUS : 0) +
      (music ? MUSIC_BONUS : 0),
  );
  return { score, fed: dino.fullness >= 0.2, water, play, friend, beauty, safe, music };
}

export function moodEmoji(score: number, fed: boolean): string {
  if (!fed) return '😢';
  if (score >= 75) return '😍';
  if (score >= 55) return '😊';
  if (score >= 35) return '🙂';
  return '😐';
}

export interface FarmStats {
  dinos: number;
  species: number;
  buildings: number;
  /** Average happiness of the dinosaurs in pens. */
  happy: number;
  rare: number;
  visitors: number;
}

export function farmStats(state: Pick<GameState, 'farm' | 'dinos'>): FarmStats {
  const housed = state.dinos.filter((d) => d.pen !== null);
  const total = housed.reduce((s, d) => s + happiness(d, state.farm, state.dinos).score, 0);
  return {
    dinos: housed.length,
    species: new Set(housed.map(kindKey)).size,
    // Paths are cheap: they do not count as buildings.
    buildings: state.farm.buildings.filter((b) => b.kind !== 'path').length,
    happy: housed.length === 0 ? 0 : Math.round(total / housed.length),
    rare: housed.filter((d) => d.color !== 'normal').length,
    visitors: state.farm.visitors,
  };
}

export interface StarGoal {
  stars: number;
  need: FarmStats;
}

export const STAR_GOALS: StarGoal[] = [
  { stars: 1, need: { dinos: 1, species: 1, buildings: 1, happy: 0, rare: 0, visitors: 0 } },
  { stars: 2, need: { dinos: 3, species: 2, buildings: 5, happy: 50, rare: 0, visitors: 0 } },
  { stars: 3, need: { dinos: 5, species: 5, buildings: 9, happy: 60, rare: 0, visitors: 5 } },
  { stars: 4, need: { dinos: 10, species: 8, buildings: 13, happy: 70, rare: 1, visitors: 20 } },
  // 37 kinds live in the world now: the fifth star asks for a dozen of them.
  { stars: 5, need: { dinos: 14, species: 12, buildings: 17, happy: 75, rare: 2, visitors: 40 } },
  // «Dream reserve»: only after the Dark Town is free.
  { stars: 6, need: { dinos: 20, species: 18, buildings: 22, happy: 80, rare: 4, visitors: 80 } },
];

export const MAX_STARS = STAR_GOALS.length;
/** Five stars open the Dark Town; the sixth comes only after it is free. */
export const DARK_STARS = 5;

const meets = (s: FarmStats, n: FarmStats) =>
  s.dinos >= n.dinos &&
  s.species >= n.species &&
  s.buildings >= n.buildings &&
  s.happy >= n.happy &&
  s.rare >= n.rare &&
  s.visitors >= n.visitors;

export function starsFor(stats: FarmStats, won = false): number {
  let stars = 0;
  for (const g of STAR_GOALS) {
    if ((g.stars > DARK_STARS && !won) || !meets(stats, g.need)) break;
    stars = g.stars;
  }
  return stars;
}

export interface GoalLine {
  text: Msg;
  done: boolean;
  /** A picture for the line and numbers for its progress bar (none for the Dark Town). */
  icon?: string;
  have?: number;
  need?: number;
}

/** The checklist for the next star, in words a child can follow. */
export function nextStarGoals(stats: FarmStats, stars: number, won = false): GoalLine[] {
  const goal = STAR_GOALS.find((g) => g.stars === stars + 1);
  if (!goal) return [];
  // The sixth star waits for the Dark Town.
  if (goal.stars > DARK_STARS && !won) return [{ text: msg('goal.dark'), done: false }];
  const { need } = goal;
  const line = (key: GoalKey, icon: string, have: number, wanted: number): GoalLine => ({
    text: msg(key, { have, need: wanted }),
    done: have >= wanted,
    icon,
    have,
    need: wanted,
  });
  const lines: GoalLine[] = [
    line('goal.dinos', '🦕', stats.dinos, need.dinos),
    line('goal.species', '🦖', stats.species, need.species),
    line('goal.buildings', '🏗️', stats.buildings, need.buildings),
  ];
  if (need.happy > 0) lines.push(line('goal.happy', '😊', stats.happy, need.happy));
  if (need.rare > 0) lines.push(line('goal.rare', '✨', stats.rare, need.rare));
  if (need.visitors > 0) lines.push(line('goal.visitors', '🎟️', stats.visitors, need.visitors));
  return lines;
}

type GoalKey =
  'goal.dinos' | 'goal.species' | 'goal.buildings' | 'goal.happy' | 'goal.rare' | 'goal.visitors';

const unlockedBy = (stars: number) =>
  Object.values(ITEM)
    .filter((i) => i.stars === stars)
    .map((i) => i.kind);

/** Settles dinosaurs into pens and gives the farm any stars it has earned. */
export function refreshFarm(state: GameState): GameState {
  const dinos = assignPens(state.dinos, state.farm.buildings);
  let next = dinos.every((d, i) => d === state.dinos[i]) ? state : { ...state, dinos };
  const stars = Math.max(next.farm.stars, starsFor(farmStats(next), next.poachers.won));
  if (stars > next.farm.stars) {
    const opened = unlockedBy(stars);
    const grown = growFarm(next, growByStars(stars));
    next = {
      ...grown,
      farm: { ...grown.farm, stars },
      message: joinMsgs(
        msg(stars === MAX_STARS ? 'msg.star.dream' : 'msg.star', { stars }),
        opened.length > 0 ? msg('msg.star.opened', { items: opened }) : null,
        grown !== next ? msg('msg.farm.grew') : null,
      ),
    };
  }
  return next;
}

const canPay = (state: GameState, c: Cost) =>
  state.coins >= c.coins && state.planks >= c.planks && state.metal >= c.metal;

export function build(
  state: GameState,
  plot: FarmPlot,
  kind: FarmKind,
  i: number,
  j: number,
  rot: Rot,
  hero?: Vec2,
): GameState {
  const item = ITEM[kind];
  if (state.farm.stars < item.stars) {
    return { ...state, message: msg('msg.build.locked', { item: kind, stars: item.stars }) };
  }
  if (!canPay(state, item.cost)) {
    return { ...state, message: msg('msg.build.cost', { item: kind, cost: costText(item.cost) }) };
  }
  const spot = { kind, i, j, rot };
  const problem = placementProblem(plot, state.farm.buildings, spot, hero);
  if (problem) return { ...state, message: msg(PROBLEM_KEY[problem]) };
  const building: FarmBuilding = { id: state.farm.nextId, ...spot, stock: 0, timer: 0 };
  const insidePen = state.farm.buildings.some((b) => isPen(b.kind) && isInside(building, b));
  const hint = item.inPen && !insidePen ? msg('msg.built.inPen') : null;
  return refreshFarm({
    ...state,
    coins: state.coins - item.cost.coins,
    planks: state.planks - item.cost.planks,
    metal: state.metal - item.cost.metal,
    farm: {
      ...state.farm,
      buildings: [...state.farm.buildings, building],
      nextId: state.farm.nextId + 1,
    },
    message: joinMsgs(msg('msg.built', { item: kind }), hint),
  });
}

/** Takes a building away and gives everything it cost back (mistakes happen). */
export function demolish(state: GameState, id: number): GameState {
  const b = state.farm.buildings.find((x) => x.id === id);
  if (!b) return state;
  const item = ITEM[b.kind];
  const left = state.dinos.map((d) => (d.pen === id ? { ...d, pen: null } : d));
  return refreshFarm({
    ...state,
    coins: state.coins + item.cost.coins,
    planks: state.planks + item.cost.planks,
    metal: state.metal + item.cost.metal,
    dinos: left,
    farm: { ...state.farm, buildings: state.farm.buildings.filter((x) => x.id !== id) },
    message: msg('msg.demolished', { item: b.kind, cost: costText(item.cost) }),
  });
}

/**
 * Moves a building to a new place for free: everything stays with it (dinosaurs, food,
 * an egg in the nest, and the water and toys inside a pen).
 */
export function relocate(
  state: GameState,
  plot: FarmPlot,
  id: number,
  i: number,
  j: number,
  rot: Rot,
  hero?: Vec2,
): GameState {
  const carry = state.farm.buildings.find((x) => x.id === id);
  if (!carry) return state;
  const spot = { kind: carry.kind, i, j, rot };
  const { moved, rest } = movedTogether(state.farm.buildings, carry, spot);
  const problem = placementProblem(plot, rest, spot, hero);
  if (problem) return { ...state, message: msg(PROBLEM_KEY[problem]) };
  if (
    moved.some((b) => b.id !== id && placementProblem(plot, [...rest, { ...carry, ...spot }], b))
  ) {
    return { ...state, message: msg('problem.blocked') };
  }
  const byId = new Map(moved.map((b) => [b.id, b]));
  return refreshFarm({
    ...state,
    farm: {
      ...state.farm,
      buildings: state.farm.buildings.map((b) => byId.get(b.id) ?? b),
    },
    message: msg('msg.moved', { item: carry.kind }),
  });
}

const replaceBuilding = (state: GameState, b: FarmBuilding): GameState => ({
  ...state,
  farm: { ...state.farm, buildings: state.farm.buildings.map((x) => (x.id === b.id ? b : x)) },
});

/** E at a farm building: fill a feeder, pick carrots, catch fish. */
export function operateBuilding(state: GameState, id: number): GameState {
  const b = state.farm.buildings.find((x) => x.id === id);
  if (!b) return state;
  if (isPen(b.kind)) {
    const food = feederFood(b.kind);
    const icon = food === 'veg' ? '🥕' : '🍖';
    const have = state[food];
    const room = FEEDER_MAX - b.stock;
    if (room <= 0) return { ...state, message: msg('msg.feeder.full', { food: icon }) };
    if (have <= 0) {
      return {
        ...state,
        message: msg(food === 'veg' ? 'msg.feeder.noVeg' : 'msg.feeder.noFood'),
      };
    }
    const put = Math.min(have, room);
    return {
      ...replaceBuilding(state, { ...b, stock: b.stock + put }),
      [food]: have - put,
      message: msg('msg.feeder.put', { food: icon, n: put }),
    };
  }
  if (b.kind === 'garden') {
    if (b.stock <= 0) return { ...state, message: msg('msg.garden.growing') };
    return {
      ...replaceBuilding(state, { ...b, stock: 0 }),
      veg: state.veg + b.stock,
      message: msg('msg.garden.picked', { n: b.stock }),
    };
  }
  if (b.kind === 'pond') {
    if (b.stock <= 0) return { ...state, message: msg('msg.pond.growing') };
    return {
      ...replaceBuilding(state, { ...b, stock: 0 }),
      food: state.food + b.stock,
      message: msg('msg.pond.caught', { n: b.stock }),
    };
  }
  if (b.kind === 'kassa') {
    if (b.stock <= 0) return { ...state, message: msg('msg.kassa.empty') };
    return {
      ...replaceBuilding(state, { ...b, stock: 0 }),
      coins: state.coins + b.stock,
      message: msg('msg.kassa.taken', { coins: b.stock, visitors: state.farm.visitors }),
    };
  }
  if (b.kind === 'incubator') {
    return {
      ...state,
      message:
        state.eggs.length > 0
          ? msg('msg.incubator.eggs', { n: state.eggs.length })
          : msg('msg.incubator.empty'),
    };
  }
  return state;
}

function grow(b: FarmBuilding, seconds: number, every: number, max: number): FarmBuilding {
  if (b.stock >= max) return b.timer === 0 ? b : { ...b, timer: 0 };
  const timer = b.timer + seconds;
  const add = Math.floor(timer / every);
  return { ...b, stock: Math.min(max, b.stock + add), timer: timer - add * every };
}

const wellOff = (d: Dino, state: Pick<GameState, 'farm' | 'dinos'>, need: number) =>
  d.pen !== null && isAdult(d) && happiness(d, state.farm, state.dinos).score >= need;

/** A baby's colour: often a parent's rare colour, sometimes a surprise. */
function babyColor(parents: readonly Dino[], rng: Rng): DinoColor {
  const rare = parents.map((p) => p.color).filter((c) => c !== 'normal');
  const inherited = pick(rng, rare);
  if (inherited && rng.next() < PARENT_COLOR_CHANCE) return inherited;
  if (rng.next() < RARE_EGG_CHANCE) return pick(rng, WILD_RARE_COLORS) ?? 'gold';
  return 'normal';
}

const newEgg = (id: number, species: Species, color: DinoColor, hybrid?: HybridTag): Egg => ({
  id,
  species,
  stepsLeft: HATCH_STEPS,
  rare: false,
  color,
  ...(hybrid ? { hybrid } : {}),
});

/** What happy dinosaurs earn with their jobs during these seconds. */
function doJobs(state: GameState, seconds: number, rng: Rng, messages: Msg[]): GameState {
  let next = state;
  const dinos = state.dinos.map((d) => {
    const role = workRole(d);
    const every = role ? ROLES[role].every : null;
    if (!role || every === null || !wellOff(d, state, WORK_HAPPY)) return d;
    const job = { every };
    const work = d.work + seconds;
    if (work < job.every) return { ...d, work };
    const made = { ...d, work: work - job.every, made: d.made + 1 };
    if (role === 'fruit') next = { ...next, veg: next.veg + 1 };
    else if (role === 'mail') next = { ...next, coins: next.coins + PTERO_COINS };
    else if (role === 'dig') next = { ...next, coins: next.coins + DIG_COINS };
    else if (role === 'fish') next = { ...next, food: next.food + 1 };
    else if (role === 'eggs') {
      // Only while the nest is empty and everybody has a pen (or eggs pile up for ever).
      const crowded = next.eggs.length > 0 || next.dinos.some((o) => o.pen === null);
      if (next.eggs.length >= MAX_EGGS || crowded) return { ...d, work: job.every };
      const species = pick(rng, COMMON_SPECIES) ?? 'longneck';
      next = {
        ...next,
        eggs: [...next.eggs, newEgg(next.nextId, species, 'normal')],
        nextId: next.nextId + 1,
      };
      messages.push(msg('msg.job.egg', { finder: d.species, species }));
    }
    return made;
  });
  return { ...next, dinos };
}

/** An egg of this kind in the nest, or one of this kind without a pen. */
export function homelessOf(state: GameState, kind: Pick<Dino, 'species' | 'hybrid'>): boolean {
  const key = kindKey(kind);
  return (
    state.eggs.some((e) => kindKey(e) === key) ||
    state.dinos.some((d) => kindKey(d) === key && d.pen === null)
  );
}

/** Two happy grown-ups of one kind in one pen sometimes lay an egg. */
function breed(state: GameState, seconds: number, rng: Rng, messages: Msg[]): GameState {
  let next = state;
  const nanny = state.dinos.some((d) => hasRole(d, 'nanny') && wellOff(d, state, WORK_HAPPY));
  const buildings = state.farm.buildings.map((pen) => {
    if (!isPen(pen.kind)) return pen;
    const happy = state.dinos.filter((d) => d.pen === pen.id && wellOff(d, state, BREED_HAPPY));
    const byKind = new Map<string, Dino[]>();
    for (const d of happy) byKind.set(kindKey(d), [...(byKind.get(kindKey(d)) ?? []), d]);
    const pair = [...byKind.values()].find((list) => list.length >= 2);
    if (!pair) return pen.timer === 0 ? pen : { ...pen, timer: 0 };
    const timer = pen.timer + seconds * (nanny ? NANNY_SPEED : 1);
    // No room for a baby in the pen: the parents wait until there is.
    if (timer < BREED_SECONDS || next.eggs.length >= MAX_EGGS || !babyRoom(next.dinos, pen.id))
      return { ...pen, timer: Math.min(timer, BREED_SECONDS) };
    const [first] = pair;
    if (!first) return pen;
    // One baby at a time: while an egg of this kind waits in the nest or one of its kind has
    // no home yet, the parents wait (or the farm fills up with homeless babies).
    if (homelessOf(next, first)) return { ...pen, timer: BREED_SECONDS };
    const color = babyColor(pair, rng);
    next = {
      ...next,
      eggs: [...next.eggs, newEgg(next.nextId, first.species, color, first.hybrid)],
      nextId: next.nextId + 1,
    };
    const colorTag = color === 'normal' ? '' : msg('msg.breed.color', { color });
    messages.push(msg('msg.breed', { species: first.species, colorTag }));
    return { ...pen, timer: 0 };
  });
  return { ...next, farm: { ...next.farm, buildings } };
}

/** With a ticket booth, visitors come to see the dinosaurs and pay. */
function visitors(state: GameState, seconds: number): GameState {
  const kassa = state.farm.buildings.find((b) => b.kind === 'kassa');
  const stats = farmStats(state);
  if (!kassa || stats.dinos === 0) return state;
  const beauty = state.farm.buildings.filter((b) => ITEM[b.kind].beauty > 0).length;
  const every = Math.max(12, VISIT_SECONDS - stats.species * 3 - Math.min(10, beauty));
  let visitAt = state.farm.visitAt + seconds;
  let count = state.farm.visitors;
  let till = kassa.stock;
  const stars = Math.min(
    2,
    state.dinos.filter((d) => d.pen !== null && isStar(d) && isAdult(d)).length,
  );
  while (visitAt >= every) {
    visitAt -= every;
    count++;
    const fee = Math.max(
      1,
      Math.round((2 + stats.species + stars * 2) * (0.5 + stats.happy / 200)),
    );
    till = Math.min(KASSA_MAX, till + fee);
  }
  const buildings = state.farm.buildings.map((b) =>
    b.id === kassa.id ? { ...b, stock: till } : b,
  );
  return { ...state, farm: { ...state.farm, buildings, visitors: count, visitAt } };
}

/** The farm lives on: dinosaurs get hungry and eat, work, lay eggs; carrots grow, visitors come. */
export function tickFarm(state: GameState, seconds: number, rng: Rng): GameState {
  if (seconds <= 0) return state;
  const messages: Msg[] = [];
  const clock = state.farm.clock + seconds;
  const ploughing = state.dinos.some((d) => hasRole(d, 'plow') && wellOff(d, state, WORK_HAPPY));
  const fed = autoFeed(state.farm.buildings, state);
  let buildings = fed.buildings.map((b) => {
    if (b.kind === 'garden')
      return grow(b, seconds * (ploughing ? PLOUGH_SPEED : 1), GARDEN_SECONDS, GARDEN_MAX);
    if (b.kind === 'pond') return grow(b, seconds, POND_SECONDS, POND_MAX);
    return b;
  });

  const dinos = state.dinos.map((d) => {
    if (d.pen === null) return d;
    let next = { ...d, fullness: Math.max(0, d.fullness - seconds / HUNGER_SECONDS) };
    const pen = buildings.find((b) => b.id === d.pen);
    if (pen && next.fullness < EAT_BELOW && pen.stock > 0) {
      buildings = buildings.map((b) => (b.id === pen.id ? { ...b, stock: b.stock - 1 } : b));
      const wasAdult = isAdult(next);
      next = { ...next, fullness: 1, meals: Math.min(MEALS_TO_GROW, next.meals + 1) };
      if (!wasAdult && isAdult(next)) {
        messages.push(msg('msg.grownFarm', { species: d.species }));
      }
    }
    return next;
  });

  let next: GameState = {
    ...state,
    veg: fed.veg,
    food: fed.food,
    dinos,
    farm: { ...state.farm, buildings, clock },
  };
  next = doJobs(next, seconds, rng, messages);
  next = breed(next, seconds, rng, messages);
  next = visitors(next, seconds);
  if (next.farm.buildings.some((b) => b.kind === 'incubator')) {
    const ticks =
      Math.floor(clock / INCUBATOR_STEP_SECONDS) -
      Math.floor(state.farm.clock / INCUBATOR_STEP_SECONDS);
    for (let t = 0; t < ticks && next.eggs.length > 0; t++) {
      const { eggs, hatched } = tickEggs(next.eggs);
      for (const h of hatched) messages.push(hatchNote(next, h, 'msg.incubator.hatched'));
      const dinopedia = recordHatched(next.dinopedia, hatched);
      next = { ...next, eggs, dinos: [...next.dinos, ...hatched], dinopedia };
    }
  }
  next = refreshFarm(next);
  if (messages.length > 0 && next.message === state.message) {
    next = { ...next, message: joinMsgs(...messages) };
  }
  return next;
}

/** Where a dinosaur lives, in words. */
export function homeText(dino: Dino, farm: FarmState): Msg {
  const pen = penOf(farm, dino);
  if (!pen) return msg('home.waiting', { item: penFor(dino.species) });
  return msg('home.pen', { item: pen.kind });
}

export function speciesOnFarm(dinos: readonly Dino[]): Species[] {
  return [...new Set(dinos.filter((d) => d.pen !== null).map((d) => d.species))];
}

/** What E does at a farm spot: use a building, read the farm board, or meet a dinosaur. */
export type FarmUse = 'building' | 'board' | 'dino' | 'lab';

/** Something on the farm the hero can use with E. */
export interface FarmSpot {
  /** A building's id, a dinosaur's id, or 0 for the board. */
  id: number;
  use: FarmUse;
  /** The hero must be this close to the rectangle (a point for a gate). */
  area: Rect;
  label: Msg;
  /** Metres added to the distance: a strolling dinosaur yields to a feeder next to it. */
  bias?: number;
}

/** What the walking simulation needs to know about the farm: walls and things to use. */
export interface FarmLink {
  rects: Rect[];
  spots: FarmSpot[];
}

export const NO_FARM: FarmLink = { rects: [], spots: [] };

const pointArea = (p: Vec2): Rect => ({ minX: p.x, maxX: p.x, minZ: p.z, maxZ: p.z });

function spotLabel(state: GameState, b: FarmBuilding): Msg | null {
  if (isPen(b.kind)) {
    const food = feederFood(b.kind);
    const icon = food === 'veg' ? '🥕' : '🍖';
    if (b.stock >= FEEDER_MAX) return msg('prompt.feeder.full', { food: icon });
    return msg('prompt.feeder', { food: icon, stock: b.stock, have: state[food] });
  }
  if (b.kind === 'garden')
    return b.stock > 0 ? msg('prompt.garden', { n: b.stock }) : msg('prompt.garden.growing');
  if (b.kind === 'pond')
    return b.stock > 0 ? msg('prompt.pond', { n: b.stock }) : msg('prompt.pond.growing');
  if (b.kind === 'incubator') return msg('prompt.incubator');
  if (b.kind === 'kassa')
    return b.stock > 0 ? msg('prompt.kassa', { coins: b.stock }) : msg('prompt.kassa.waiting');
  return null;
}

export function farmLink(state: GameState, plot: FarmPlot): FarmLink {
  const rects: Rect[] = [];
  const spots: FarmSpot[] = [];
  for (const b of state.farm.buildings) {
    rects.push(...solidRects(plot, b));
    if (b.kind === 'lab') {
      // The lab opens at its door, on the farm.
      spots.push({ id: b.id, use: 'lab', area: worldRect(plot, b), label: msg('prompt.lab') });
      continue;
    }
    const label = spotLabel(state, b);
    if (label === null) continue;
    spots.push({
      id: b.id,
      use: 'building',
      area: isPen(b.kind) ? pointArea(gatePoint(plot, b)) : worldRect(plot, b),
      label,
    });
  }
  spots.push({
    id: 0,
    use: 'board',
    area: pointArea(boardPoint(plot)),
    label: msg('prompt.board'),
  });
  return { rects, spots };
}

/** The dinosaurs strolling in their pens, as things to walk up to (E opens their card). */
export function farmDinoSpots(state: GameState, where: ReadonlyMap<number, Vec2>): FarmSpot[] {
  const spots: FarmSpot[] = [];
  for (const d of state.dinos) {
    const p = where.get(d.id);
    if (!p || d.pen === null || d.id === state.riding) continue;
    spots.push({
      id: d.id,
      use: 'dino',
      area: pointArea(p),
      label: msg(d.id === state.buddy ? 'prompt.buddy' : 'prompt.dino', { species: d.species }),
      // The buddy is always close by: anything else within reach comes first.
      bias: d.id === state.buddy ? 2.5 : 0.6,
    });
  }
  return spots;
}

/** Pens of one kind are numbered in the order they were built: "plant-eaters' pen No. 2". */
export function penNumber(buildings: readonly FarmBuilding[], pen: FarmBuilding): number {
  return buildings.filter((b) => b.kind === pen.kind && b.id <= pen.id).length;
}

/** The pens a dinosaur could move to: its kind of pen, not its own, with a place for it. */
export function moveTargets(state: Pick<GameState, 'farm' | 'dinos'>, dino: Dino): FarmBuilding[] {
  const kind = penFor(dino.species);
  return state.farm.buildings.filter(
    (b) =>
      b.kind === kind &&
      b.id !== dino.pen &&
      (isAdult(dino)
        ? state.dinos.filter((d) => d.pen === b.id).length < PEN_CAPACITY
        : babyRoom(state.dinos, b.id)),
  );
}

/** The child moves a dinosaur to another pen (to be with friends, or to make room). */
export function moveDino(state: GameState, id: number, penId: number): GameState {
  const dino = state.dinos.find((d) => d.id === id);
  const pen = dino ? moveTargets(state, dino).find((b) => b.id === penId) : undefined;
  if (!dino || !pen) return { ...state, message: msg('msg.dino.noMove') };
  const dinos = state.dinos.map((d) => (d.id === id ? { ...d, pen: pen.id } : d));
  return refreshFarm({
    ...state,
    dinos,
    message: msg('msg.dino.moved', {
      species: dino.species,
      item: pen.kind,
      n: penNumber(state.farm.buildings, pen),
    }),
  });
}

export type PenAlert = 'food' | 'water' | 'sad' | 'room';

/** What is wrong in a pen, for the signs over it and the "needs help" list. */
export function penAlerts(state: Pick<GameState, 'farm' | 'dinos' | 'riding'>, pen: FarmBuilding) {
  const alerts: PenAlert[] = [];
  const living = state.dinos.filter((d) => d.pen === pen.id && d.id !== state.riding);
  if (living.length === 0) return alerts;
  const moods = living.map((d) => happiness(d, state.farm, state.dinos));
  if (pen.stock < 2) alerts.push('food');
  if (moods.some((h) => !h.water)) alerts.push('water');
  if (moods.some((h) => !h.fed || h.score < SAD_BELOW)) alerts.push('sad');
  if (pen.timer > 0 && !babyRoom(state.dinos, pen.id)) alerts.push('room');
  return alerts;
}

/** Below this a dinosaur counts as sad (it does not work either). */
export const SAD_BELOW = 35;

/** The emoji of an alert over a pen (food: what this pen eats). */
export function alertEmoji(alert: PenAlert, pen: Pick<FarmBuilding, 'kind'>): string {
  if (alert === 'food') return pen.kind === 'penPool' ? '🐟' : pen.kind === 'penMeat' ? '🍖' : '🥕';
  return { water: '💧', sad: '😢', room: '🏠' }[alert];
}
