import { archFromSkeletons, createArch } from '@/game/arch';
import { cleanCollections } from '@/game/collections';
import { createFarm } from '@/game/farm/farm';
import { newParts, START_COINS, START_PLANKS } from '@/game/game';
import { createLab } from '@/game/lab';
import { cleanOutfit } from '@/game/outfit';
import { createPoachers } from '@/game/poachers';
import { emptyTally, fillQuests, NO_EGG, PEOPLE, PERSON_IDS, type Quest } from '@/game/quests';
import { createRng } from '@/game/rng';
import type { CityTab, Dino, Egg, GameState } from '@/game/types';
import type { SimState } from '@/game/world3d/sim';
import { EN_TEXT } from '@/i18n/en';
import { msg } from '@/i18n/msg';

export const SAVE_KEY = 'dinoworld:save:v8';
export const SAVE_VERSION = 8;
/** Saves of older versions (hunting, farm, farm life, languages); they are moved over. */
export const OLD_SAVE_KEYS = [
  'dinoworld:save:v7',
  'dinoworld:save:v6',
  'dinoworld:save:v5',
  'dinoworld:save:v4',
];

/**
 * The shape of the land the save was made in. 2: the biomes grew twice as big (v12), so the
 * same world seed makes different land; the hero of an older save starts again at the camp.
 */
export const LAND_VERSION = 3;

export interface SaveData {
  version: number;
  savedAt: number;
  game: GameState;
  sim: SimState;
  /** The land's shape (see LAND_VERSION); missing in saves from before v12. */
  land?: number;
}

export function encodeSave(game: GameState, sim: SimState, now: number): string {
  const data: SaveData = { version: SAVE_VERSION, savedAt: now, game, sim, land: LAND_VERSION };
  return JSON.stringify(data);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** A game from the hunting version gets a farm, two kinds of food, and a gift to start building. */
function fromVersion4(game: GameState): GameState {
  const dinos = (game.dinos as Partial<Dino>[]).map(
    (d) => ({ ...d, pen: null, fullness: 1 }) as Dino,
  );
  return {
    ...game,
    dinos,
    veg: 0,
    coins: game.coins + START_COINS,
    planks: game.planks + START_PLANKS,
    farm: createFarm(),
    cityTab: 'quests',
    message: msg('msg.farmGift'),
  };
}

/** A game from the farm version gets jobs, quests and riding. */
function fromVersion5(game: GameState): GameState {
  const dinos = (game.dinos as Partial<Dino>[]).map((d) => ({ work: 0, made: 0, ...d }) as Dino);
  const eggs = (game.eggs as Partial<Egg>[]).map((e) => ({ color: 'normal', ...e }) as Egg);
  const old: GameState = {
    ...game,
    dinos,
    eggs,
    farm: { ...game.farm, visitors: 0, visitAt: 0 },
    tally: emptyTally(),
    quests: [],
    riding: null,
    // New quests look at the poachers' camps.
    poachers: createPoachers(game.worldSeed),
  };
  const rng = createRng(game.seed);
  return { ...fillQuests(old, rng), seed: rng.seed };
}

/** A quest saved with an egg in its reward gets planks, metal and darts in its place. */
function noEggReward(q: unknown): unknown {
  if (!isObject(q) || !isObject(q.reward) || !('egg' in q.reward)) return q;
  const { egg, ...reward } = q.reward;
  if (egg !== true) return { ...q, reward };
  const add = (k: keyof typeof NO_EGG) =>
    (typeof reward[k] === 'number' ? reward[k] : 0) + (NO_EGG[k] ?? 0);
  return {
    ...q,
    reward: { ...reward, planks: add('planks'), metal: add('metal'), darts: add('darts') },
  };
}

/** Before languages, texts were kept in the save: the message is dropped, quest givers get ids. */
function fromVersion6(game: GameState): GameState {
  const quests = (game.quests as (Omit<Quest, 'from'> & { from: string })[]).map((q) => {
    const from =
      PERSON_IDS.find((id) => id === q.from) ??
      PERSON_IDS.find((id) => q.from.startsWith(PEOPLE[id].emoji)) ??
      'zoya';
    return { ...q, from };
  });
  const m: unknown = game.message;
  const message =
    isObject(m) && typeof m.key === 'string' && m.key in EN_TEXT ? game.message : null;
  return { ...game, quests, message };
}

/** The poachers come: camps with cages, golden crates with power, a counter for freed camps. */
function fromVersion7(game: GameState): GameState {
  return {
    ...game,
    poachers: createPoachers(game.worldSeed),
    field: null,
    tally: { ...game.tally, freed: 0 },
  };
}

/** Reads a save; returns null for anything broken or from an unknown version. */
const CITY_TABS: readonly CityTab[] = ['quests', 'nest', 'shop', 'work', 'pedia', 'lab'];

export function decodeSave(text: string | null): SaveData | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (!isObject(data)) return null;
    if (data.version === 4 && isObject(data.game)) {
      data.game = fromVersion4(data.game as unknown as GameState);
      data.version = 5;
    }
    if (data.version === 5 && isObject(data.game)) {
      data.game = fromVersion5(data.game as unknown as GameState);
      data.version = 6;
    }
    if (data.version === 6) data.version = 7;
    if (data.version === 7 && isObject(data.game) && isObject(data.sim)) {
      data.game = fromVersion7(data.game as unknown as GameState);
      data.sim = { ...data.sim, hunt: { raidSeen: 0, ...(data.sim.hunt as object) } };
      data.version = SAVE_VERSION;
    }
    // Texts from before languages (or from an unfinished build) become meta information.
    if (data.version === SAVE_VERSION && isObject(data.game) && Array.isArray(data.game.quests)) {
      data.game = fromVersion6(data.game as unknown as GameState);
    }
    if (data.version !== SAVE_VERSION) return null;
    // Saves from before the lab get an empty one.
    if (isObject(data.game) && !isObject(data.game.lab))
      data.game = { ...data.game, lab: createLab() };
    // Saves from before the three-part Dark Town start at its gate.
    if (isObject(data.game) && isObject(data.game.poachers) && !('dark' in data.game.poachers))
      data.game = { ...data.game, poachers: { ...data.game.poachers, dark: 'gate' } };
    // Saves from before the farm grew: it has not grown yet.
    if (isObject(data.game) && isObject(data.game.farm) && !('grow' in data.game.farm))
      data.game = { ...data.game, farm: { ...data.game.farm, grow: 0 } };
    // Saves from before the lost labs have no flask opened.
    if (isObject(data.game) && !isObject(data.game.flasks))
      data.game = { ...data.game, flasks: {} };
    // Saves from before the expedition diary have no page found.
    if (isObject(data.game) && !isObject(data.game.diary)) data.game = { ...data.game, diary: {} };
    // Saves from before Tom's maps have no map read.
    if (isObject(data.game) && !isObject(data.game.maps)) data.game = { ...data.game, maps: {} };
    // Saves from before the farm board have no menu open.
    if (isObject(data.game) && !('farmMenu' in data.game))
      data.game = { ...data.game, farmMenu: null };
    // Saves from before the research camp may stand on the old farm tab.
    if (isObject(data.game) && !CITY_TABS.includes(data.game.cityTab as CityTab))
      data.game = { ...data.game, cityTab: 'quests' };
    // Saves from before the wardrobe get the plain hat and backpack.
    if (isObject(data.game))
      data.game = {
        ...data.game,
        outfit: cleanOutfit(data.game.outfit),
        collections: cleanCollections(data.game.collections),
      };
    // Saves from before archaeology: each skeleton of the giant bones gives its skull.
    if (isObject(data.game) && !isObject(data.game.arch))
      data.game = {
        ...data.game,
        arch: archFromSkeletons(isObject(data.game.skeletons) ? data.game.skeletons : {}),
      };
    // Saves from before the museum get its closed halls and the new tool flags.
    if (isObject(data.game) && isObject(data.game.arch) && !isObject(data.game.arch.museum))
      data.game = { ...data.game, arch: { ...createArch(), ...data.game.arch } };
    // The giant bones' tile puzzle is gone (the digs took its place): an open one just closes.
    if (
      isObject(data.game) &&
      isObject(data.game.field) &&
      isObject(data.game.field.puzzle) &&
      isObject(data.game.field.puzzle.board) &&
      data.game.field.puzzle.board.kind === 'bones'
    )
      data.game = { ...data.game, field: null };
    // Eggs no longer lie about (bushes, the glowing egg): their marks in the world are dropped,
    // and a quest that promised an egg pays in planks, metal and darts instead.
    if (isObject(data.sim))
      data.sim = Object.fromEntries(
        Object.entries(data.sim).filter(([k]) => !['searched', 'glow', 'nextGlowAt'].includes(k)),
      );
    if (isObject(data.game) && Array.isArray(data.game.quests))
      data.game = { ...data.game, quests: data.game.quests.map(noEggReward) };
    // Saves from before a newer part of the game get its empty start.
    if (isObject(data.game)) {
      const fresh = newParts();
      data.game = {
        ...fresh,
        ...data.game,
      };
    }
    const { game, sim } = data;
    if (!isObject(game) || !isObject(sim) || !isObject(sim.hero)) return null;
    if (typeof game.worldSeed !== 'number' || typeof sim.time !== 'number') return null;
    return data as unknown as SaveData;
  } catch {
    return null;
  }
}

export function loadSave(storage: Pick<Storage, 'getItem'>): SaveData | null {
  try {
    for (const key of [SAVE_KEY, ...OLD_SAVE_KEYS]) {
      const data = decodeSave(storage.getItem(key));
      if (data) return data;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeSave(
  storage: Pick<Storage, 'setItem'>,
  game: GameState,
  sim: SimState,
  now: number,
): boolean {
  try {
    storage.setItem(SAVE_KEY, encodeSave(game, sim, now));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage: Pick<Storage, 'removeItem'>): void {
  try {
    for (const key of [SAVE_KEY, ...OLD_SAVE_KEYS]) storage.removeItem(key);
  } catch {
    // Nothing to do: storage is not available.
  }
}
