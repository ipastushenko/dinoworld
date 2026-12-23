import { buy, HOME_PRICE_FACTOR, puzzleReward, type ShopItemId } from '@/game/city';
import { ITEM, penFor, type FarmKind } from '@/game/farm/catalog';
import {
  build,
  createFarm,
  demolish,
  homeText,
  refreshFarm,
  tickFarm,
  operateBuilding,
} from '@/game/farm/farm';
import type { Rot } from '@/game/farm/layout';
import { addEgg, feastDino, feedDino, isAdult, recordDino, tickEggs } from '@/game/nest';
import { newPuzzle, puzzleMove, type Difficulty, type PuzzleKind } from '@/game/puzzles';
import { claimQuest, countTally, emptyTally, fillQuests } from '@/game/quests';
import { createRng, type Rng } from '@/game/rng';
import { COLOR_INFO, MEALS_TO_GROW, SPECIES } from '@/game/species';
import type { CityTab, DinoColor, GameState, Species } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import { CLOUD_DARTS, type Mount } from '@/game/world3d/hunt';
import { createLandmarks, type FarmPlot } from '@/game/world3d/landmarks';

export type GameAction =
  | { type: 'walk'; steps: number }
  | { type: 'foundEgg'; rare: boolean }
  | { type: 'pickupDarts'; amount: number }
  | { type: 'pickupFood'; kind: 'berry' | 'meat' }
  | { type: 'pickupMaterials'; planks: number; metal: number }
  | { type: 'dartFired' }
  | { type: 'cloudThrown' }
  | { type: 'trapPlaced' }
  | { type: 'caught'; species: Species; color: DinoColor; baby: boolean }
  | { type: 'goldCrate' }
  | { type: 'build'; kind: FarmKind; i: number; j: number; rot: Rot; hero?: Vec2 }
  | { type: 'demolish'; id: number }
  | { type: 'farmUse'; id: number }
  | { type: 'farmTick'; seconds: number }
  | { type: 'enterCity' }
  | { type: 'note'; message: string }
  | { type: 'cityTab'; tab: CityTab }
  | { type: 'leaveCity' }
  | { type: 'feed'; dinoId: number }
  | { type: 'feast'; dinoId: number }
  | { type: 'buy'; item: ShopItemId }
  | { type: 'startPuzzle'; kind: PuzzleKind; difficulty: Difficulty }
  | { type: 'puzzleMove'; index: number }
  | { type: 'closePuzzle' }
  | { type: 'claimQuest'; id: number }
  | { type: 'ride' }
  | { type: 'restart'; seed: number };

export const START_DARTS = 10;
/** Enough for the first pen, so the farm can start right away. */
export const START_COINS = 10;
export const START_PLANKS = 8;

const plots = new Map<number, FarmPlot>();
/** The farm plot of a world (it only depends on the world seed). */
export function farmPlot(worldSeed: number): FarmPlot {
  let plot = plots.get(worldSeed);
  if (!plot) {
    plot = createLandmarks(worldSeed).farm;
    plots.set(worldSeed, plot);
  }
  return plot;
}

export function newGame(seed: number): GameState {
  const state: GameState = {
    seed: createRng(seed).seed,
    worldSeed: seed,
    steps: 0,
    eggs: [],
    dinos: [],
    food: 0,
    veg: 0,
    feasts: 0,
    coins: START_COINS,
    darts: START_DARTS,
    nets: 0,
    upgrades: { range: false, cloud: false, net: false },
    dinopedia: {},
    planks: START_PLANKS,
    metal: 0,
    farm: createFarm(),
    tally: emptyTally(),
    quests: [],
    riding: null,
    cityTab: 'farm',
    puzzle: null,
    screen: 'forest',
    message:
      'Ты — хранитель долины! Построй загон на ферме рядом с домом (B), а потом поймай динозавра: усыпи дротиком (пробел) и забери (E).',
    nextId: 1,
  };
  return withRng(state, (rng) => fillQuests(state, rng));
}

function withRng(state: GameState, update: (rng: Rng) => GameState): GameState {
  const rng = createRng(state.seed);
  const next = update(rng);
  return { ...next, seed: rng.seed };
}

function walk(state: GameState, steps: number): GameState {
  let next = state;
  const messages: string[] = [];
  for (let i = 0; i < steps; i++) {
    const { eggs, hatched } = tickEggs(next.eggs);
    for (const h of hatched) {
      messages.push(`Из яйца вылупился малыш ${SPECIES[h.species].emoji}! Покорми его в гнезде.`);
    }
    const dinopedia = hatched.reduce((p, d) => recordDino(p, d.species, d.color), next.dinopedia);
    next = { ...next, steps: next.steps + 1, eggs, dinos: [...next.dinos, ...hatched], dinopedia };
  }
  if (messages.length === 0) return next;
  return refreshFarm({ ...next, message: messages.join(' ') });
}

function solvePuzzleStep(state: GameState, index: number): GameState {
  if (!state.puzzle) return state;
  const puzzle = puzzleMove(state.puzzle, index);
  if (puzzle === state.puzzle) return state;
  if (!puzzle.solved) return { ...state, puzzle };
  const reward = puzzleReward(puzzle);
  return {
    ...state,
    puzzle,
    coins: state.coins + reward,
    message: `🎉 Решено за ${puzzle.moves} ходов! Ты заработал 🪙${reward}.`,
  };
}

function materialsMessage(planks: number, metal: number): string {
  const parts = [planks > 0 ? `🪵 ${planks}` : '', metal > 0 ? `🔩 ${metal}` : ''].filter(Boolean);
  return `Разобрал обломки: ${parts.join(' и ')}!`;
}

export const GOLD_NETS = 3;
export const GOLD_DARTS = 10;

/** A golden crate holds the next upgrade; after all three, nets and darts. */
function openGoldCrate(state: GameState): GameState {
  const { upgrades } = state;
  if (!upgrades.range) {
    return {
      ...state,
      upgrades: { ...upgrades, range: true },
      message: '🎁 Золотой ящик! 🎯 Дальнобойное ружьё: дротики летят дальше!',
    };
  }
  if (!upgrades.cloud) {
    return {
      ...state,
      upgrades: { ...upgrades, cloud: true },
      message: `🎁 Золотой ящик! 🌫️ Сонное облако: нажми F — усыпляет всех рядом (${CLOUD_DARTS} дротика).`,
    };
  }
  if (!upgrades.net) {
    return {
      ...state,
      upgrades: { ...upgrades, net: true },
      nets: state.nets + GOLD_NETS,
      message: `🎁 Золотой ящик! 🪤 Сетки-ловушки ×${GOLD_NETS}: нажми T — поставь у тропы.`,
    };
  }
  return {
    ...state,
    nets: state.nets + GOLD_NETS,
    darts: state.darts + GOLD_DARTS,
    message: `🎁 Золотой ящик! 🪤 ×${GOLD_NETS} и 💉 ×${GOLD_DARTS}.`,
  };
}

function caughtMessage(species: Species, color: DinoColor, baby: boolean): string {
  const info = SPECIES[species];
  const colorText =
    color === 'normal' ? '' : ` ${COLOR_INFO[color].emoji} ${COLOR_INFO[color].name}`;
  const who = baby ? `малыш ${info.name.toLowerCase()}` : info.name;
  return `${info.emoji} Ура! ${who}${colorText} теперь живёт у тебя!`;
}

/** Dinosaurs you can ride, best first. */
export const MOUNTS: readonly Species[] = ['raptor', 'longneck'];

/** The kind of dinosaur the hero rides, if any. */
export function mountOf(state: Pick<GameState, 'riding' | 'dinos'>): Mount | null {
  if (state.riding === null) return null;
  const d = state.dinos.find((x) => x.id === state.riding);
  return d?.species === 'raptor' || d?.species === 'longneck' ? d.species : null;
}

/** R: climb on a grown-up raptor or longneck from the farm, or climb down. */
function ride(state: GameState): GameState {
  if (state.riding !== null) {
    return { ...state, riding: null, message: 'Слез с динозавра. Он сам вернётся в загон 🏡' };
  }
  const mount = MOUNTS.map((s) =>
    state.dinos.find((d) => d.species === s && d.pen !== null && isAdult(d)),
  ).find((d) => d !== undefined);
  if (!mount) {
    return {
      ...state,
      message: 'Кататься можно на взрослом 🐉 рапторе или 🦕 длинношее, который живёт на ферме.',
    };
  }
  const info = SPECIES[mount.species];
  const how =
    mount.species === 'raptor'
      ? 'на рапторе! Он очень быстрый!'
      : 'на длинношее! Он высокий и легко идёт по воде!';
  return {
    ...state,
    riding: mount.id,
    message: `${info.emoji} Ты едешь верхом ${how} Хищники тебя не пугают. R — слезть.`,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const next = reduce(state, action);
  const caught = action.type === 'caught' && next !== state ? action.species : null;
  return countTally(state, next, caught);
}

function reduce(state: GameState, action: GameAction): GameState {
  const inForest = state.screen === 'forest';
  const inCity = state.screen === 'city';
  switch (action.type) {
    case 'walk':
      return inForest && action.steps > 0 ? walk(state, action.steps) : state;
    case 'foundEgg':
      if (!inForest) return state;
      return withRng(state, (rng) => ({
        ...addEgg(state, rng, action.rare),
        message: action.rare
          ? '✨ Поймал светящееся яйцо! Внутри редкий динозавр!'
          : 'Нашёл яйцо 🥚! Оно уже в гнезде.',
      }));
    case 'pickupDarts':
      return inForest
        ? {
            ...state,
            darts: state.darts + action.amount,
            message: `📦 В коробке ${action.amount} дротиков!`,
          }
        : state;
    case 'pickupFood':
      if (!inForest) return state;
      return action.kind === 'berry'
        ? { ...state, veg: state.veg + 1, message: 'Нашёл ягоды 🍓 — еда для травоядных 🥕' }
        : { ...state, food: state.food + 1, message: 'Нашёл мясо 🍖 — еда для хищников' };
    case 'pickupMaterials':
      return inForest
        ? {
            ...state,
            planks: state.planks + action.planks,
            metal: state.metal + action.metal,
            message: materialsMessage(action.planks, action.metal),
          }
        : state;
    case 'dartFired':
      return inForest ? { ...state, darts: Math.max(0, state.darts - 1) } : state;
    case 'cloudThrown':
      return inForest ? { ...state, darts: Math.max(0, state.darts - CLOUD_DARTS) } : state;
    case 'trapPlaced':
      return inForest
        ? {
            ...state,
            nets: Math.max(0, state.nets - 1),
            message: '🪤 Сетка поставлена. Жди, когда травоядный пройдёт рядом!',
          }
        : state;
    case 'caught': {
      if (!inForest) return state;
      const dino = {
        id: state.nextId,
        species: action.species,
        meals: action.baby ? 0 : MEALS_TO_GROW,
        color: action.color,
        pen: null,
        fullness: 1,
        work: 0,
        made: 0,
      };
      const next = refreshFarm({
        ...state,
        dinos: [...state.dinos, dino],
        nextId: state.nextId + 1,
        dinopedia: recordDino(state.dinopedia, action.species, action.color),
      });
      const settled = next.dinos.find((d) => d.id === dino.id) ?? dino;
      const penItem = ITEM[penFor(SPECIES[action.species].diet)];
      const where =
        settled.pen === null
          ? ` Построй ${penItem.name.toLowerCase()} ${penItem.emoji} на ферме (B).`
          : ` Он живёт ${homeText(settled, next.farm)}.`;
      const caught = caughtMessage(action.species, action.color, action.baby) + where;
      // A new star is bigger news than the catch.
      return { ...next, message: next.message === state.message ? caught : next.message };
    }
    case 'goldCrate':
      return inForest ? openGoldCrate(state) : state;
    case 'build':
      return inForest
        ? build(
            state,
            farmPlot(state.worldSeed),
            action.kind,
            action.i,
            action.j,
            action.rot,
            action.hero,
          )
        : state;
    case 'demolish':
      return inForest ? demolish(state, action.id) : state;
    case 'farmUse':
      return inForest ? operateBuilding(state, action.id) : state;
    case 'farmTick':
      return inForest ? withRng(state, (rng) => tickFarm(state, action.seconds, rng)) : state;
    case 'enterCity':
      return inForest
        ? {
            ...state,
            screen: 'city',
            cityTab: 'farm',
            message: '🏘️ Ты дома! Тут ферма, гнездо, магазин и работа.',
          }
        : state;
    case 'note':
      return inForest && action.message !== state.message
        ? { ...state, message: action.message }
        : state;
    case 'cityTab':
      return inCity ? { ...state, cityTab: action.tab, message: '' } : state;
    case 'leaveCity':
      return inCity ? { ...state, screen: 'forest', message: '' } : state;
    case 'feed':
      return inCity ? feedDino(state, action.dinoId) : state;
    case 'feast':
      return inCity ? feastDino(state, action.dinoId) : state;
    case 'buy':
      if (!inCity) return state;
      return withRng(state, (rng) => buy(state, action.item, HOME_PRICE_FACTOR, rng));
    case 'startPuzzle':
      if (!inCity) return state;
      return withRng(state, (rng) => ({
        ...state,
        puzzle: newPuzzle(action.kind, action.difficulty, rng),
        message: '',
      }));
    case 'puzzleMove':
      return inCity ? solvePuzzleStep(state, action.index) : state;
    case 'closePuzzle':
      return inCity ? { ...state, puzzle: null, message: '' } : state;
    case 'claimQuest':
      return inCity ? withRng(state, (rng) => claimQuest(state, action.id, rng)) : state;
    case 'ride':
      return inForest ? ride(state) : state;
    case 'restart':
      return newGame(action.seed);
  }
}
