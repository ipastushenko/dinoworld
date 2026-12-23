import {
  costText,
  isPen,
  ITEM,
  PEN_CAPACITY,
  penFor,
  type Cost,
  type FarmKind,
} from '@/game/farm/catalog';
import {
  BREED_HAPPY,
  BREED_SECONDS,
  GUARD_BONUS,
  JOBS,
  MAX_EGGS,
  PLOUGH_SPEED,
  PTERO_COINS,
  WORK_HAPPY,
} from '@/game/farm/jobs';
import {
  cellGap,
  gatePoint,
  isInside,
  placementProblem,
  PROBLEM_TEXT,
  solidRects,
  worldRect,
  type FarmBuilding,
  type Rot,
} from '@/game/farm/layout';
import { isAdult, recordDino, tickEggs } from '@/game/nest';
import { pick, type Rng } from '@/game/rng';
import { COLOR_INFO, HATCH_STEPS, MEALS_TO_GROW, SPECIES } from '@/game/species';
import type { Dino, DinoColor, Egg, FarmState, GameState, Species } from '@/game/types';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';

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
/** Decorations this many cells from a pen make it prettier. */
export const BEAUTY_CELLS = 3;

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
});

const penOf = (farm: FarmState, dino: Dino) =>
  dino.pen === null ? undefined : farm.buildings.find((b) => b.id === dino.pen);

/** Which food a pen's feeder takes. */
export const feederFood = (kind: FarmKind): 'veg' | 'food' =>
  kind === 'penPlants' ? 'veg' : 'food';

/**
 * Gives every dinosaur without a home a pen that suits it: one with friends of its kind if
 * possible, otherwise the emptiest one.
 */
export function assignPens(dinos: readonly Dino[], buildings: readonly FarmBuilding[]): Dino[] {
  const pens = buildings.filter((b) => isPen(b.kind));
  const count = new Map<number, number>();
  const next = dinos.map((d) => {
    const pen = pens.find((p) => p.id === d.pen);
    if (pen?.kind === penFor(SPECIES[d.species].diet)) {
      count.set(pen.id, (count.get(pen.id) ?? 0) + 1);
      return d;
    }
    return d.pen === null ? d : { ...d, pen: null };
  });
  return next.map((d) => {
    if (d.pen !== null) return d;
    const kind = penFor(SPECIES[d.species].diet);
    const free = pens.filter((p) => p.kind === kind && (count.get(p.id) ?? 0) < PEN_CAPACITY);
    if (free.length === 0) return d;
    const friends = (p: FarmBuilding) =>
      next.filter((o) => o.pen === p.id && o.species === d.species).length;
    const best = [...free].sort(
      (a, b) => friends(b) - friends(a) || (count.get(a.id) ?? 0) - (count.get(b.id) ?? 0),
    )[0];
    if (!best) return d;
    count.set(best.id, (count.get(best.id) ?? 0) + 1);
    return { ...d, pen: best.id, fullness: Math.max(d.fullness, 0.6) };
  });
}

export interface Happiness {
  score: number;
  fed: boolean;
  water: boolean;
  play: boolean;
  friend: boolean;
  beauty: number;
  /** A happy ankylosaurus keeps watch over the farm. */
  safe: boolean;
}

/** An ankylosaurus on guard: grown up, in a pen and fed. */
const isGuarding = (dinos: readonly Dino[]) =>
  dinos.some((d) => d.species === 'ankylo' && d.pen !== null && isAdult(d) && d.fullness >= 0.2);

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
    };
  }
  const inside = farm.buildings.filter((b) => b !== pen && isInside(b, pen));
  const water = inside.some((b) => b.kind === 'trough');
  const play = inside.some((b) => b.kind === 'playground');
  const friend = dinos.some(
    (o) => o.id !== dino.id && o.pen === pen.id && o.species === dino.species,
  );
  const beauty = Math.min(
    2,
    farm.buildings
      .filter((b) => ITEM[b.kind].beauty > 0 && cellGap(b, pen) <= BEAUTY_CELLS)
      .reduce((sum, b) => sum + ITEM[b.kind].beauty, 0),
  );
  const safe = isGuarding(dinos);
  const food = dino.fullness >= EAT_BELOW ? 30 : dino.fullness >= 0.2 ? 15 : 0;
  const score = Math.min(
    100,
    25 +
      food +
      (water ? 15 : 0) +
      (play ? 15 : 0) +
      (friend ? 10 : 0) +
      beauty * 5 +
      (safe ? GUARD_BONUS : 0),
  );
  return { score, fed: dino.fullness >= 0.2, water, play, friend, beauty, safe };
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
    species: new Set(housed.map((d) => d.species)).size,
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
  { stars: 3, need: { dinos: 5, species: 4, buildings: 9, happy: 60, rare: 0, visitors: 5 } },
  { stars: 4, need: { dinos: 8, species: 5, buildings: 13, happy: 70, rare: 1, visitors: 20 } },
  { stars: 5, need: { dinos: 10, species: 7, buildings: 17, happy: 75, rare: 2, visitors: 40 } },
];

export const MAX_STARS = STAR_GOALS.length;

const meets = (s: FarmStats, n: FarmStats) =>
  s.dinos >= n.dinos &&
  s.species >= n.species &&
  s.buildings >= n.buildings &&
  s.happy >= n.happy &&
  s.rare >= n.rare &&
  s.visitors >= n.visitors;

export function starsFor(stats: FarmStats): number {
  let stars = 0;
  for (const g of STAR_GOALS) {
    if (!meets(stats, g.need)) break;
    stars = g.stars;
  }
  return stars;
}

export interface GoalLine {
  text: string;
  done: boolean;
}

/** The checklist for the next star, in words a child can follow. */
export function nextStarGoals(stats: FarmStats, stars: number): GoalLine[] {
  const goal = STAR_GOALS.find((g) => g.stars === stars + 1);
  if (!goal) return [];
  const { need } = goal;
  const lines: GoalLine[] = [
    {
      text: `Динозавров в загонах: ${stats.dinos} из ${need.dinos}`,
      done: stats.dinos >= need.dinos,
    },
    {
      text: `Разных видов: ${stats.species} из ${need.species}`,
      done: stats.species >= need.species,
    },
    {
      text: `Построек на ферме: ${stats.buildings} из ${need.buildings}`,
      done: stats.buildings >= need.buildings,
    },
  ];
  if (need.happy > 0)
    lines.push({
      text: `Счастье динозавров: ${stats.happy} из ${need.happy}`,
      done: stats.happy >= need.happy,
    });
  if (need.rare > 0)
    lines.push({
      text: `Редких окрасов ✨: ${stats.rare} из ${need.rare}`,
      done: stats.rare >= need.rare,
    });
  if (need.visitors > 0)
    lines.push({
      text: `Посетителей 🎟️: ${stats.visitors} из ${need.visitors}`,
      done: stats.visitors >= need.visitors,
    });
  return lines;
}

const unlockedBy = (stars: number) =>
  Object.values(ITEM)
    .filter((i) => i.stars === stars)
    .map((i) => `${i.emoji} ${i.name}`);

/** Settles dinosaurs into pens and gives the farm any stars it has earned. */
export function refreshFarm(state: GameState): GameState {
  const dinos = assignPens(state.dinos, state.farm.buildings);
  let next = dinos.every((d, i) => d === state.dinos[i]) ? state : { ...state, dinos };
  const stars = Math.max(next.farm.stars, starsFor(farmStats(next)));
  if (stars > next.farm.stars) {
    const opened = unlockedBy(stars);
    next = {
      ...next,
      farm: { ...next.farm, stars },
      message:
        `⭐ Ферма получила ${stars}-ю звезду!` +
        (opened.length > 0 ? ` Теперь можно строить: ${opened.join(', ')}.` : ''),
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
    return { ...state, message: `${item.emoji} откроется, когда у фермы будет ${item.stars} ⭐.` };
  }
  if (!canPay(state, item.cost)) {
    return { ...state, message: `Для «${item.name}» нужно ${costText(item.cost)}.` };
  }
  const spot = { kind, i, j, rot };
  const problem = placementProblem(plot, state.farm.buildings, spot, hero);
  if (problem) return { ...state, message: PROBLEM_TEXT[problem] };
  const building: FarmBuilding = { id: state.farm.nextId, ...spot, stock: 0, timer: 0 };
  const insidePen = state.farm.buildings.some((b) => isPen(b.kind) && isInside(building, b));
  const hint = item.inPen && !insidePen ? ' Лучше поставь это в загон!' : '';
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
    message: `${item.emoji} Построено: ${item.name}!${hint}`,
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
    message: `🧹 Убрал: ${item.emoji} ${item.name}. Всё вернулось: ${costText(item.cost)}.`,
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
    if (room <= 0) return { ...state, message: `Кормушка полная ${icon}!` };
    if (have <= 0) {
      return {
        ...state,
        message:
          food === 'veg'
            ? 'Нет 🥕! Собери морковку на грядке, ягоды 🍓 в лесу или купи в магазине.'
            : 'Нет 🍖! Налови рыбы в пруду, найди мясо в лесу или купи в магазине.',
      };
    }
    const put = Math.min(have, room);
    return {
      ...replaceBuilding(state, { ...b, stock: b.stock + put }),
      [food]: have - put,
      message: `Положил в кормушку ${icon} ×${put}. Динозавры поедят, когда проголодаются.`,
    };
  }
  if (b.kind === 'garden') {
    if (b.stock <= 0) return { ...state, message: '🥕 Морковка ещё растёт. Загляни попозже!' };
    return {
      ...replaceBuilding(state, { ...b, stock: 0 }),
      veg: state.veg + b.stock,
      message: `Собрал морковку 🥕 ×${b.stock}!`,
    };
  }
  if (b.kind === 'pond') {
    if (b.stock <= 0) return { ...state, message: '🐟 Рыбки ещё не подросли.' };
    return {
      ...replaceBuilding(state, { ...b, stock: 0 }),
      food: state.food + b.stock,
      message: `Поймал рыбу 🐟 ×${b.stock}! Это еда для хищников 🍖.`,
    };
  }
  if (b.kind === 'kassa') {
    if (b.stock <= 0) return { ...state, message: '🎟️ В кассе пока пусто. Ждём посетителей!' };
    return {
      ...replaceBuilding(state, { ...b, stock: 0 }),
      coins: state.coins + b.stock,
      message: `🎟️ Забрал выручку: 🪙${b.stock}! Посетителей всего: ${state.farm.visitors}.`,
    };
  }
  if (b.kind === 'incubator') {
    return {
      ...state,
      message:
        state.eggs.length > 0
          ? `🥚 Инкубатор греет яйца: ${state.eggs.length}. Они вылупятся сами!`
          : '🥚 Инкубатор пустой. Найди яйца в кустах — он их согреет.',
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
  if (rng.next() < RARE_EGG_CHANCE)
    return pick(rng, ['gold', 'white', 'striped'] as const) ?? 'gold';
  return 'normal';
}

const newEgg = (id: number, species: Species, color: DinoColor): Egg => ({
  id,
  species,
  stepsLeft: HATCH_STEPS,
  rare: false,
  color,
});

/** What happy dinosaurs earn with their jobs during these seconds. */
function doJobs(state: GameState, seconds: number, rng: Rng, messages: string[]): GameState {
  let next = state;
  const dinos = state.dinos.map((d) => {
    const job = JOBS[d.species];
    if (job.every === null || !wellOff(d, state, WORK_HAPPY)) return d;
    const work = d.work + seconds;
    if (work < job.every) return { ...d, work };
    const made = { ...d, work: work - job.every, made: d.made + 1 };
    if (d.species === 'longneck') next = { ...next, veg: next.veg + 1 };
    else if (d.species === 'ptero') next = { ...next, coins: next.coins + PTERO_COINS };
    else if (d.species === 'raptor') {
      if (next.eggs.length >= MAX_EGGS) return { ...d, work: job.every };
      const species =
        pick(rng, ['triceratops', 'longneck', 'raptor', 'ankylo'] as const) ?? 'raptor';
      next = {
        ...next,
        eggs: [...next.eggs, newEgg(next.nextId, species, 'normal')],
        nextId: next.nextId + 1,
      };
      messages.push(`🐕 Раптор-пастух нашёл в долине яйцо ${SPECIES[species].emoji}!`);
    }
    return made;
  });
  return { ...next, dinos };
}

/** Two happy grown-ups of one kind in one pen sometimes lay an egg. */
function breed(state: GameState, seconds: number, rng: Rng, messages: string[]): GameState {
  let next = state;
  const buildings = state.farm.buildings.map((pen) => {
    if (!isPen(pen.kind)) return pen;
    const happy = state.dinos.filter((d) => d.pen === pen.id && wellOff(d, state, BREED_HAPPY));
    const bySpecies = new Map<Species, Dino[]>();
    for (const d of happy) bySpecies.set(d.species, [...(bySpecies.get(d.species) ?? []), d]);
    const pair = [...bySpecies.values()].find((list) => list.length >= 2);
    if (!pair) return pen.timer === 0 ? pen : { ...pen, timer: 0 };
    const timer = pen.timer + seconds;
    if (timer < BREED_SECONDS || next.eggs.length >= MAX_EGGS)
      return { ...pen, timer: Math.min(timer, BREED_SECONDS) };
    const [first] = pair;
    if (!first) return pen;
    const color = babyColor(pair, rng);
    next = {
      ...next,
      eggs: [...next.eggs, newEgg(next.nextId, first.species, color)],
      nextId: next.nextId + 1,
    };
    const colorText =
      color === 'normal' ? '' : ` Оно ${COLOR_INFO[color].emoji} ${COLOR_INFO[color].name}!`;
    messages.push(
      `💕 Два ${SPECIES[first.species].emoji} отложили яйцо!${colorText} Оно в гнезде.`,
    );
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
    state.dinos.filter(
      (d) => d.pen !== null && JOBS[d.species].name === 'звезда фермы' && isAdult(d),
    ).length,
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
  const messages: string[] = [];
  const clock = state.farm.clock + seconds;
  const ploughing = state.dinos.some(
    (d) => d.species === 'triceratops' && wellOff(d, state, WORK_HAPPY),
  );
  let buildings = state.farm.buildings.map((b) => {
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
        messages.push(
          `Ура! ${SPECIES[d.species].emoji} ${SPECIES[d.species].name} вырос на ферме!`,
        );
      }
    }
    return next;
  });

  let next: GameState = { ...state, dinos, farm: { ...state.farm, buildings, clock } };
  next = doJobs(next, seconds, rng, messages);
  next = breed(next, seconds, rng, messages);
  next = visitors(next, seconds);
  if (next.farm.buildings.some((b) => b.kind === 'incubator')) {
    const ticks =
      Math.floor(clock / INCUBATOR_STEP_SECONDS) -
      Math.floor(state.farm.clock / INCUBATOR_STEP_SECONDS);
    for (let t = 0; t < ticks && next.eggs.length > 0; t++) {
      const { eggs, hatched } = tickEggs(next.eggs);
      for (const h of hatched)
        messages.push(`🥚 В инкубаторе вылупился малыш ${SPECIES[h.species].emoji}!`);
      const dinopedia = hatched.reduce((p, d) => recordDino(p, d.species, d.color), next.dinopedia);
      next = { ...next, eggs, dinos: [...next.dinos, ...hatched], dinopedia };
    }
  }
  next = refreshFarm(next);
  if (messages.length > 0 && next.message === state.message) {
    next = { ...next, message: messages.join(' ') };
  }
  return next;
}

/** Where a dinosaur lives, in words. */
export function homeText(dino: Dino, farm: FarmState): string {
  const pen = penOf(farm, dino);
  if (!pen) {
    const kind = penFor(SPECIES[dino.species].diet);
    return `ждёт загон ${ITEM[kind].emoji}`;
  }
  return `в загоне ${ITEM[pen.kind].emoji}`;
}

export function speciesOnFarm(dinos: readonly Dino[]): Species[] {
  return [...new Set(dinos.filter((d) => d.pen !== null).map((d) => d.species))];
}

/** Something on the farm the hero can use with E. */
export interface FarmSpot {
  id: number;
  /** The hero must be this close to the rectangle (a point for a gate). */
  area: Rect;
  label: string;
}

/** What the walking simulation needs to know about the farm: walls and things to use. */
export interface FarmLink {
  rects: Rect[];
  spots: FarmSpot[];
}

export const NO_FARM: FarmLink = { rects: [], spots: [] };

const pointArea = (p: Vec2): Rect => ({ minX: p.x, maxX: p.x, minZ: p.z, maxZ: p.z });

function spotLabel(state: GameState, b: FarmBuilding): string | null {
  if (isPen(b.kind)) {
    const food = feederFood(b.kind);
    const icon = food === 'veg' ? '🥕' : '🍖';
    if (b.stock >= FEEDER_MAX) return `Кормушка полная ${icon}`;
    return `E — положить ${icon} в кормушку (в кормушке ${b.stock}, у тебя ${state[food]})`;
  }
  if (b.kind === 'garden')
    return b.stock > 0 ? `E — собрать морковку 🥕 ×${b.stock}` : '🥕 Морковка растёт…';
  if (b.kind === 'pond')
    return b.stock > 0 ? `E — поймать рыбу 🐟 ×${b.stock}` : '🐟 Рыбки растут…';
  if (b.kind === 'incubator') return 'E — заглянуть в инкубатор 🥚';
  if (b.kind === 'kassa')
    return b.stock > 0 ? `E — забрать выручку 🪙${b.stock}` : '🎟️ Касса ждёт посетителей';
  return null;
}

export function farmLink(state: GameState, plot: FarmPlot): FarmLink {
  const rects: Rect[] = [];
  const spots: FarmSpot[] = [];
  for (const b of state.farm.buildings) {
    rects.push(...solidRects(plot, b));
    const label = spotLabel(state, b);
    if (label === null) continue;
    spots.push({
      id: b.id,
      area: isPen(b.kind) ? pointArea(gatePoint(plot, b)) : worldRect(plot, b),
      label,
    });
  }
  return { rects, spots };
}
