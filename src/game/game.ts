import { createArch, fillDigs, leaveDig, openDig } from '@/game/arch';
import { buddySniff, feedBuddy, toggleBuddy } from '@/game/buddy';
import { buy, HOME_PRICE_FACTOR, puzzleReward, type ShopItemId } from '@/game/city';
import { claimCollections } from '@/game/collections';
import { pickPage } from '@/game/diary';
import {
  addMark,
  explore,
  noneExplored,
  removeMark,
  type MapMark,
  type MapSeen,
  type MarkIcon,
} from '@/game/explore';
import { penFor, type FarmKind } from '@/game/farm/catalog';
import {
  build,
  createFarm,
  demolish,
  relocate,
  homeText,
  moveDino,
  refreshFarm,
  tickFarm,
  operateBuilding,
} from '@/game/farm/farm';
import type { Rot } from '@/game/farm/layout';
import type { FindId } from '@/game/finds';
import { closeStudy, createLab, cross, startStudy, studyMove } from '@/game/lab';
import { openFlask, type FlaskInfo } from '@/game/lostLabs';
import { readMap } from '@/game/maps';
import {
  enterMuseum,
  leaveMuseum,
  placeBone,
  repairHall,
  takeTools,
  type HallId,
} from '@/game/museum';
import {
  feastDino,
  feedDino,
  hatchNote,
  isAdult,
  recordDino,
  recordHatched,
  tickEggs,
} from '@/game/nest';
import {
  createOutfit,
  setLook,
  wear,
  type HeroKind,
  type Jacket,
  type OutfitPart,
} from '@/game/outfit';
import { deletePhoto, takePhoto, type Photo, type Shot } from '@/game/photos';
import { visitPlace, type PlaceVisit } from '@/game/places';
import {
  createPoachers,
  fieldMove,
  lockedCrate,
  nightFalls,
  raidArrived,
  raidStopped,
  visitCamp,
} from '@/game/poachers';
import { newPuzzle, puzzleMove, type Difficulty, type PuzzleKind } from '@/game/puzzles';
import { claimQuest, countTally, emptyTally, fillQuests } from '@/game/quests';
import { createRng, type Rng } from '@/game/rng';
import { MEALS_TO_GROW } from '@/game/species';
import type { CityTab, Dino, DinoColor, FarmMenu, GameState, NewKind, Species } from '@/game/types';
import type { DigSpot } from '@/game/world3d/digSpots';
import type { Vec2 } from '@/game/world3d/geometry';
import { CLOUD_DARTS, type Mount } from '@/game/world3d/hunt';
import { createLandmarks, grownPlot, type FarmPlot } from '@/game/world3d/landmarks';
import { joinMsgs, msg, type Msg, type TextKey } from '@/i18n/msg';

export type GameAction =
  | { type: 'walk'; steps: number }
  | { type: 'pickupDarts'; amount: number }
  | { type: 'pickupFood'; kind: 'berry' | 'meat' }
  | { type: 'pickupMaterials'; planks: number; metal: number }
  /** A tree cut down, or a vein dug in a mine. */
  | { type: 'chopped'; planks: number }
  | { type: 'dugOre'; metal: number; coins: number; gold: boolean }
  | { type: 'dartFired' }
  | { type: 'cloudThrown' }
  | { type: 'trapPlaced' }
  | { type: 'caught'; species: Species; color: DinoColor; baby: boolean }
  | { type: 'goldCrate' }
  | { type: 'build'; kind: FarmKind; i: number; j: number; rot: Rot; hero?: Vec2 }
  | { type: 'demolish'; id: number }
  | { type: 'relocate'; id: number; i: number; j: number; rot: Rot; hero?: Vec2 }
  | { type: 'farmUse'; id: number }
  | { type: 'farmTick'; seconds: number }
  | { type: 'enterCity'; tab?: CityTab }
  | { type: 'note'; message: Msg }
  | { type: 'cityTab'; tab: CityTab }
  | { type: 'leaveCity' }
  | { type: 'feed'; dinoId: number }
  | { type: 'feast'; dinoId: number }
  | { type: 'buy'; item: ShopItemId }
  | { type: 'wear'; part: OutfitPart; id: string }
  | { type: 'look'; kind?: HeroKind; jacket?: Jacket }
  | { type: 'startPuzzle'; kind: PuzzleKind; difficulty: Difficulty }
  | { type: 'puzzleMove'; index: number }
  | { type: 'labStudy'; species: Species }
  | { type: 'labMove'; index: number }
  | { type: 'labClose' }
  | { type: 'labCross'; body: Species; parts: Species; name: string }
  | { type: 'closePuzzle' }
  | { type: 'claimQuest'; id: number }
  | { type: 'ride'; id?: number }
  | { type: 'farmMenu'; menu: FarmMenu | null }
  | { type: 'moveDino'; id: number; pen: number }
  | { type: 'campVisit'; camp: number; guards: number }
  | { type: 'crateLocked'; id: string }
  | { type: 'openFlask'; flask: FlaskInfo }
  /** A photo was taken (its picture is stored under `id`), or deleted from the album. */
  | { type: 'photo'; id: number; shot: Shot }
  | { type: 'deletePhoto'; id: number }
  /** The big map: the hero walked here and saw these; own marks put or taken away. */
  | { type: 'explore'; at: Vec2; seen: (MapSeen & { id: string })[] }
  | { type: 'addMark'; at: Vec2; icon: MarkIcon }
  | { type: 'removeMark'; id: number }
  /** Take a farm dinosaur along (or bring it back), feed it, and what it smelled. */
  | { type: 'buddy'; id: number }
  | { type: 'feedBuddy' }
  | { type: 'buddySniff'; at: GameState['sniff'] }
  /** E at the start of tracks in the wild: a 🎯 at the herd they lead to. */
  | { type: 'studyTrail'; species: Species; at: { x: number; z: number } }
  /** E at a mystery place: its puzzle opens (or the camp's stash). */
  | { type: 'visitPlace'; place: PlaceVisit }
  /** Dig sites open where the game finds room (spots from the world: see digSpots.ts). */
  | { type: 'fillDigs'; spots: readonly DigSpot[] }
  | { type: 'openDig'; id: number }
  | { type: 'enterMuseum' }
  | { type: 'leaveMuseum' }
  | { type: 'repairHall'; hall: HallId }
  | { type: 'takeTools' }
  | { type: 'placeBone'; id: FindId }
  | { type: 'volcanoSeen' }
  | { type: 'pickPage'; id: string }
  | { type: 'readMap'; id: string }
  | { type: 'fieldMove'; index: number }
  | { type: 'closeField' }
  | { type: 'nightfall' }
  | { type: 'raidStopped'; id: number }
  | { type: 'raidArrived'; id: number }
  | { type: 'closeFinale' }
  /** The big "new kind!" card was looked at. */
  | { type: 'seenNewKind' }
  | { type: 'restart'; seed: number };

export const START_DARTS = 20;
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

/** The farm as big as it has grown. */
export const farmPlotOf = (state: Pick<GameState, 'worldSeed' | 'farm'>): FarmPlot =>
  grownPlot(farmPlot(state.worldSeed), state.farm.grow);

/** The parts of the game added after the first saves: what an old save gets when loaded. */
export const newParts = () => ({
  newKinds: [] as NewKind[],
  solvedPlaces: {} as Record<string, true>,
  skeletons: {} as Partial<Record<Species, true>>,
  hint: null as Species | null,
  track: null as GameState['track'],
  buddy: null as number | null,
  sniff: null as GameState['sniff'],
  photos: [] as Photo[],
  explored: noneExplored(),
  exploredFar: {} as Record<string, string>,
  mapSeen: {} as GameState['mapSeen'],
  marks: [] as MapMark[],
  seen: {} as Partial<Record<Species, true>>,
});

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
    cityTab: 'quests',
    puzzle: null,
    lab: createLab(),
    poachers: createPoachers(seed),
    field: null,
    farmMenu: null,
    outfit: createOutfit(),
    flasks: {},
    diary: {},
    maps: {},
    arch: createArch(),
    collections: [],
    ...newParts(),
    screen: 'forest',
    message: msg('msg.welcome'),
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
  const messages: Msg[] = [];
  for (let i = 0; i < steps; i++) {
    const { eggs, hatched } = tickEggs(next.eggs);
    for (const h of hatched) messages.push(hatchNote(next, h, 'msg.hatched'));
    const dinopedia = recordHatched(next.dinopedia, hatched);
    next = { ...next, steps: next.steps + 1, eggs, dinos: [...next.dinos, ...hatched], dinopedia };
  }
  if (messages.length === 0) return next;
  return refreshFarm({ ...next, message: joinMsgs(...messages) });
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
    message: msg('msg.puzzleSolved', { moves: puzzle.moves, coins: reward }),
  };
}

function materialsMessage(planks: number, metal: number): Msg {
  const parts = [planks > 0 ? `🪵 ${planks}` : '', metal > 0 ? `🔩 ${metal}` : ''].filter(Boolean);
  return msg('msg.materials', { found: parts.join(' + ') });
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
      message: msg('msg.gold.range'),
    };
  }
  if (!upgrades.cloud) {
    return {
      ...state,
      upgrades: { ...upgrades, cloud: true },
      message: msg('msg.gold.cloud', { darts: CLOUD_DARTS }),
    };
  }
  if (!upgrades.net) {
    return {
      ...state,
      upgrades: { ...upgrades, net: true },
      nets: state.nets + GOLD_NETS,
      message: msg('msg.gold.nets', { n: GOLD_NETS }),
    };
  }
  return {
    ...state,
    nets: state.nets + GOLD_NETS,
    darts: state.darts + GOLD_DARTS,
    message: msg('msg.gold.more', { nets: GOLD_NETS, darts: GOLD_DARTS }),
  };
}

function caughtMessage(species: Species, color: DinoColor, baby: boolean): Msg {
  const colorTag = color === 'normal' ? '' : msg('msg.colorTag', { color });
  return msg(baby ? 'msg.caughtBaby' : 'msg.caught', { species, colorTag });
}

/** Dinosaurs you can ride, best first: the two that fly, then the two that run. */
export const MOUNTS: readonly Mount[] = ['quetzal', 'ptero', 'raptor', 'longneck'];

const isMount = (s: Species): s is Mount => (MOUNTS as readonly Species[]).includes(s);

/** The kind of dinosaur the hero rides, if any. */
export function mountOf(state: Pick<GameState, 'riding' | 'dinos'>): Mount | null {
  if (state.riding === null) return null;
  const d = state.dinos.find((x) => x.id === state.riding);
  return d && isMount(d.species) ? d.species : null;
}

const RIDE_MSG: Record<Mount, TextKey> = {
  raptor: 'msg.ride.raptor',
  longneck: 'msg.ride.longneck',
  quetzal: 'msg.ride.quetzal',
  ptero: 'msg.ride.ptero',
};

/** A farm dinosaur the hero could climb on. */
export const canRide = (d: Dino) => isMount(d.species) && d.pen !== null && isAdult(d);

/** Why this dinosaur cannot carry the hero, or null if it can. */
export function noRideReason(d: Dino): 'species' | 'young' | 'pen' | null {
  if (!isMount(d.species)) return 'species';
  if (!isAdult(d)) return 'young';
  if (d.pen === null) return 'pen';
  return null;
}

/**
 * R: climb on the best grown-up mount from the farm (a flyer first), or climb down. With an id
 * (the dinosaur's card): climb on that one.
 */
function ride(state: GameState, id?: number): GameState {
  if (state.riding !== null && (id === undefined || id === state.riding)) {
    return { ...state, riding: null, message: msg('msg.ride.off') };
  }
  const mount =
    id === undefined
      ? MOUNTS.map((s) => state.dinos.find((d) => d.species === s && canRide(d))).find(
          (d) => d !== undefined,
        )
      : state.dinos.find((d) => d.id === id && canRide(d));
  if (!mount || !isMount(mount.species)) {
    return {
      ...state,
      message: msg('msg.ride.none'),
    };
  }
  return {
    ...state,
    riding: mount.id,
    message: msg(RIDE_MSG[mount.species], {
      species: mount.species,
    }),
  };
}

/** Opens the farm board or a dinosaur's card (only for a dinosaur that lives on the farm). */
function openFarmMenu(state: GameState, menu: FarmMenu | null): GameState {
  if (menu?.kind === 'dino' && !state.dinos.some((d) => d.id === menu.id && d.pen !== null)) {
    return state;
  }
  return { ...state, farmMenu: menu };
}

const sameMsg = (a: Msg | null, b: Msg | null) => JSON.stringify(a) === JSON.stringify(b);

export function gameReducer(state: GameState, action: GameAction): GameState {
  const reduced = reduce(state, action);
  // A fuller Dinopedia may complete a collection.
  const next = reduced.dinopedia === state.dinopedia ? reduced : claimCollections(reduced);
  const caught = action.type === 'caught' && next !== state ? action.species : null;
  const tallied = countTally(state, withNewKinds(state, next), caught);
  // The tracks led to this herd: the 🎯 goes once one of that kind is caught.
  return caught && tallied.track?.species === caught ? { ...tallied, track: null } : tallied;
}

/** Kinds that came into the Dinopedia (or out of the lab) just now wait for their big card. */
function withNewKinds(before: GameState, after: GameState): GameState {
  const fresh: NewKind[] = [];
  if (after.dinopedia !== before.dinopedia) {
    for (const [s, colors] of Object.entries(after.dinopedia) as [Species, DinoColor[]][]) {
      if (colors.length > 0 && (before.dinopedia[s] ?? []).length === 0) {
        fresh.push({ species: s, color: colors[0] ?? 'normal' });
      }
    }
  }
  for (const h of after.lab.hybrids) {
    if (!before.lab.hybrids.some((b) => b.id === h.id)) fresh.push({ hybrid: h.id });
  }
  return fresh.length > 0 ? { ...after, newKinds: [...after.newKinds, ...fresh] } : after;
}

function reduce(state: GameState, action: GameAction): GameState {
  const inForest = state.screen === 'forest';
  const inCity = state.screen === 'city';
  switch (action.type) {
    case 'walk':
      return inForest && action.steps > 0 ? walk(state, action.steps) : state;
    case 'pickupDarts':
      return inForest
        ? {
            ...state,
            darts: state.darts + action.amount,
            message: msg('msg.darts.box', { n: action.amount }),
          }
        : state;
    case 'pickupFood':
      if (!inForest) return state;
      return action.kind === 'berry'
        ? { ...state, veg: state.veg + 1, message: msg('msg.berry') }
        : { ...state, food: state.food + 1, message: msg('msg.meat') };
    case 'pickupMaterials':
      return inForest
        ? {
            ...state,
            planks: state.planks + action.planks,
            metal: state.metal + action.metal,
            message: materialsMessage(action.planks, action.metal),
          }
        : state;
    case 'chopped':
      return inForest
        ? {
            ...state,
            planks: state.planks + action.planks,
            message: msg('msg.chop', { n: action.planks }),
          }
        : state;
    case 'dugOre':
      return inForest
        ? {
            ...state,
            metal: state.metal + action.metal,
            coins: state.coins + action.coins,
            message: msg(action.gold ? 'msg.ore.gold' : 'msg.ore', {
              n: action.metal,
              coins: action.coins,
            }),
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
            message: msg('msg.trap.placed'),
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
      const where =
        settled.pen === null
          ? msg('msg.caught.build', { item: penFor(action.species) })
          : msg('msg.caught.home', { home: homeText(settled, next.farm) });
      const caught = joinMsgs(caughtMessage(action.species, action.color, action.baby), where);
      // A new star is bigger news than the catch.
      return { ...next, message: next.message === state.message ? caught : next.message };
    }
    case 'goldCrate':
      return inForest ? openGoldCrate(state) : state;
    case 'build':
      return inForest
        ? build(state, farmPlotOf(state), action.kind, action.i, action.j, action.rot, action.hero)
        : state;
    case 'demolish':
      return inForest ? demolish(state, action.id) : state;
    case 'relocate':
      return inForest
        ? relocate(state, farmPlotOf(state), action.id, action.i, action.j, action.rot, action.hero)
        : state;
    case 'farmUse':
      return inForest ? operateBuilding(state, action.id) : state;
    case 'farmTick':
      return inForest ? withRng(state, (rng) => tickFarm(state, action.seconds, rng)) : state;
    case 'enterCity':
      return inForest
        ? {
            ...state,
            screen: 'city',
            cityTab: action.tab ?? 'quests',
            message: msg(action.tab === 'lab' ? 'msg.lab.enter' : 'msg.city.enter'),
          }
        : state;
    case 'note':
      return inForest && !sameMsg(action.message, state.message)
        ? { ...state, message: action.message }
        : state;
    case 'cityTab':
      return inCity ? { ...state, cityTab: action.tab, message: null } : state;
    case 'leaveCity':
      return inCity ? { ...state, screen: 'forest', message: null } : state;
    case 'feed':
      return inCity ? feedDino(state, action.dinoId) : state;
    case 'feast':
      return inCity ? feastDino(state, action.dinoId) : state;
    case 'buy':
      if (!inCity) return state;
      return buy(state, action.item, HOME_PRICE_FACTOR);
    case 'wear':
      if (!inCity) return state;
      return wear(state, action.part, action.id);
    case 'look':
      return setLook(state, action);
    case 'startPuzzle':
      if (!inCity) return state;
      return withRng(state, (rng) => ({
        ...state,
        puzzle: newPuzzle(action.kind, action.difficulty, rng),
        message: null,
      }));
    case 'puzzleMove':
      return inCity ? solvePuzzleStep(state, action.index) : state;
    case 'closePuzzle':
      return inCity ? { ...state, puzzle: null, message: null } : state;
    case 'labStudy':
      return inCity ? withRng(state, (rng) => startStudy(state, action.species, rng)) : state;
    case 'labMove':
      return inCity ? studyMove(state, action.index) : state;
    case 'labClose':
      return inCity ? closeStudy(state) : state;
    case 'labCross':
      return inCity
        ? refreshFarm(
            withRng(state, (rng) => cross(state, action.body, action.parts, action.name, rng)),
          )
        : state;
    case 'claimQuest':
      return inCity ? withRng(state, (rng) => claimQuest(state, action.id, rng)) : state;
    case 'ride':
      return inForest ? ride(state, action.id) : state;
    case 'farmMenu':
      return inForest ? openFarmMenu(state, action.menu) : state;
    case 'moveDino':
      return moveDino(state, action.id, action.pen);
    case 'campVisit':
      if (!inForest || state.field) return state;
      return withRng(state, (rng) => visitCamp(state, action.camp, action.guards, rng));
    case 'crateLocked':
      if (!inForest || state.field) return state;
      return withRng(state, (rng) => lockedCrate(state, action.id, rng));
    case 'pickPage':
      return inForest ? pickPage(state, action.id) : state;
    case 'readMap':
      return inForest ? readMap(state, action.id) : state;
    case 'openFlask':
      if (!inForest || state.field) return state;
      return withRng(state, (rng) => openFlask(state, action.flask, rng));
    case 'photo':
      return inForest ? takePhoto(state, action.id, action.shot) : state;
    case 'deletePhoto':
      return deletePhoto(state, action.id);
    case 'explore':
      return explore(state, action.at, action.seen);
    case 'addMark':
      return addMark(state, action.at, action.icon);
    case 'removeMark':
      return removeMark(state, action.id);
    case 'buddy':
      return inForest ? toggleBuddy(state, action.id) : state;
    case 'feedBuddy':
      return inForest ? feedBuddy(state) : state;
    case 'buddySniff':
      return inForest ? buddySniff(state, action.at) : state;
    case 'studyTrail':
      if (!inForest) return state;
      return {
        ...state,
        track: { species: action.species, x: action.at.x, z: action.at.z },
        message: msg('msg.trail', { species: action.species }),
      };
    case 'volcanoSeen':
      return state.volcanoSeen
        ? state
        : { ...state, volcanoSeen: true, message: msg('msg.volcano.awake') };
    case 'visitPlace':
      if (!inForest || state.field) return state;
      return withRng(state, (rng) => visitPlace(state, action.place, rng));
    case 'fieldMove':
      return inForest ? fieldMove(state, action.index) : state;
    case 'closeField':
      return state.field ? { ...leaveDig(state), field: null } : state;
    case 'fillDigs':
      return fillDigs(state, action.spots);
    case 'enterMuseum':
      return enterMuseum(state);
    case 'leaveMuseum':
      return leaveMuseum(state);
    case 'repairHall':
      return repairHall(state, action.hall);
    case 'takeTools':
      return takeTools(state);
    case 'placeBone':
      return placeBone(state, action.id);
    case 'openDig':
      if (!inForest || state.field) return state;
      return openDig(state, action.id);
    case 'nightfall':
      return withRng(state, (rng) => nightFalls(state, rng));
    case 'raidStopped':
      return raidStopped(state, action.id);
    case 'raidArrived':
      return raidArrived(state, action.id);
    case 'seenNewKind':
      return state.newKinds.length > 0 ? { ...state, newKinds: state.newKinds.slice(1) } : state;
    case 'closeFinale':
      return state.poachers.finale
        ? { ...state, poachers: { ...state.poachers, finale: false } }
        : state;
    case 'restart':
      return newGame(action.seed);
  }
}
