import { createFarm } from '@/game/farm/farm';
import { START_COINS, START_PLANKS } from '@/game/game';
import { emptyTally, fillQuests } from '@/game/quests';
import { createRng } from '@/game/rng';
import type { Dino, Egg, GameState } from '@/game/types';
import type { SimState } from '@/game/world3d/sim';

export const SAVE_KEY = 'dinoworld:save:v6';
export const SAVE_VERSION = 6;
/** Saves of older versions (hunting, farm); they are moved over to this one. */
export const OLD_SAVE_KEYS = ['dinoworld:save:v5', 'dinoworld:save:v4'];

export interface SaveData {
  version: number;
  savedAt: number;
  game: GameState;
  sim: SimState;
}

export function encodeSave(game: GameState, sim: SimState, now: number): string {
  const data: SaveData = { version: SAVE_VERSION, savedAt: now, game, sim };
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
    cityTab: 'farm',
    message:
      '🏡 У тебя теперь есть ферма рядом с домом! Подарок на первый загон: 🪙10 и 🪵8. Нажми B, чтобы строить.',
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
  };
  const rng = createRng(game.seed);
  return { ...fillQuests(old, rng), seed: rng.seed };
}

/** Reads a save; returns null for anything broken or from an unknown version. */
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
      data.version = SAVE_VERSION;
    }
    if (data.version !== SAVE_VERSION) return null;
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
