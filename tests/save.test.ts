import { describe, expect, it } from 'vitest';

import { newGame } from '@/game/game';
import { rescueFromOldLand } from '@/game/rescue';
import {
  clearSave,
  decodeSave,
  encodeSave,
  loadSave,
  OLD_SAVE_KEYS,
  SAVE_KEY,
  SAVE_VERSION,
  writeSave,
  LAND_VERSION,
} from '@/game/save';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const game = { ...newGame(3), coins: 12, planks: 4 };
const sim = { ...createSim(createWorld(3)), time: 77, boxes: { 'a/b0': 200 } };

describe('save game', () => {
  it('round-trips the game and the world changes', () => {
    const back = decodeSave(encodeSave(game, sim, 1000));
    expect(back?.game).toEqual(game);
    expect(back?.sim).toEqual(sim);
    expect(back?.savedAt).toBe(1000);
  });

  it('ignores broken or old saves', () => {
    expect(decodeSave(null)).toBeNull();
    expect(decodeSave('{oops')).toBeNull();
    expect(decodeSave(JSON.stringify({ version: 2, game, sim }))).toBeNull();
    expect(decodeSave(JSON.stringify({ version: 3, game: {}, sim }))).toBeNull();
  });

  it('moves a hunting-version save over to the farm version', () => {
    const old: Partial<typeof game> = { ...game };
    delete old.veg;
    delete old.farm;
    delete old.tally;
    delete old.quests;
    delete old.riding;
    const dinos = [{ id: 1, species: 'raptor', meals: 3, color: 'gold' }];
    const text = JSON.stringify({ version: 4, savedAt: 1, game: { ...old, dinos }, sim });
    const store = new Map([[OLD_SAVE_KEYS[2]!, text]]);
    const back = loadSave({ getItem: (k: string) => store.get(k) ?? null });
    expect(back?.version).toBe(SAVE_VERSION);
    expect(back?.game.farm.buildings).toEqual([]);
    expect(back?.game.veg).toBe(0);
    expect(back?.game.dinos[0]).toMatchObject({ species: 'raptor', color: 'gold', pen: null });
    // A gift for the first pen.
    expect(back?.game.coins).toBe(game.coins + 10);
    expect(back?.sim).toEqual(sim);
  });

  it('moves a farm-version save over to farm life', () => {
    const old: Partial<typeof game> = { ...game };
    delete old.tally;
    delete old.quests;
    delete old.riding;
    const dinos = [{ id: 1, species: 'raptor', meals: 3, color: 'gold', pen: 4, fullness: 0.5 }];
    const eggs = [{ id: 2, species: 'trex', stepsLeft: 3, rare: true }];
    const farm = { buildings: [], nextId: 5, stars: 2, clock: 100 };
    const text = JSON.stringify({
      version: 5,
      savedAt: 1,
      game: { ...old, dinos, eggs, farm },
      sim,
    });
    const store = new Map([[OLD_SAVE_KEYS[1]!, text]]);
    const back = loadSave({ getItem: (k: string) => store.get(k) ?? null });
    expect(back?.version).toBe(SAVE_VERSION);
    expect(back?.game.dinos[0]).toMatchObject({ pen: 4, fullness: 0.5, work: 0, made: 0 });
    expect(back?.game.eggs[0]).toMatchObject({ rare: true, color: 'normal' });
    expect(back?.game.farm).toMatchObject({ stars: 2, visitors: 0, visitAt: 0 });
    expect(back?.game.quests).toHaveLength(3);
    expect(back?.game.riding).toBeNull();
    expect(back?.game.tally.puzzles).toBe(0);
  });

  it('moves a save with Russian texts over to the language-free version', () => {
    const quests = game.quests.map((q, i) => ({
      ...q,
      from: i === 0 ? '👧 Маша' : '👴 Дедушка Миша',
    }));
    const text = JSON.stringify({
      version: 6,
      savedAt: 1,
      game: { ...game, quests, message: 'Ура! Поймал раптора' },
      sim,
    });
    const store = new Map([[OLD_SAVE_KEYS[0]!, text]]);
    const back = loadSave({ getItem: (k: string) => store.get(k) ?? null });
    expect(back?.version).toBe(SAVE_VERSION);
    expect(back?.game.message).toBeNull();
    expect(back?.game.quests.map((q) => q.from)).toEqual(['masha', 'misha', 'misha']);
    expect(back?.game.coins).toBe(game.coins);
  });

  it('a current save with stray texts still opens', () => {
    const quests = game.quests.map((q) => ({ ...q, from: '👵 Бабушка Зоя' }));
    const broken = { ...game, quests, message: 'Привет' };
    const back = decodeSave(
      JSON.stringify({ version: SAVE_VERSION, savedAt: 1, game: broken, sim }),
    );
    expect(back?.game.message).toBeNull();
    expect(back?.game.quests.every((q) => q.from === 'zoya')).toBe(true);
    expect(decodeSave(encodeSave(game, sim, 1))?.game.message).toEqual(game.message);
  });

  it('moves a language-version save over to the poachers version', () => {
    const old: Partial<typeof game> = { ...game };
    delete old.poachers;
    delete old.field;
    const text = JSON.stringify({
      version: 7,
      savedAt: 1,
      game: { ...old, tally: { ...game.tally, freed: undefined } },
      sim: { ...sim, hunt: { ...sim.hunt, raidSeen: undefined } },
    });
    const store = new Map([['dinoworld:save:v7', text]]);
    const back = loadSave({ getItem: (k: string) => store.get(k) ?? null });
    expect(back?.version).toBe(SAVE_VERSION);
    expect(back?.game.poachers).toEqual(game.poachers);
    expect(back?.game.field).toBeNull();
    expect(back?.game.tally.freed).toBe(0);
    expect(back?.sim.hunt.raidSeen).toBe(0);
    expect(back?.game.coins).toBe(game.coins);
  });

  it('writes to and clears storage', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };
    expect(writeSave(storage, game, sim, 5)).toBe(true);
    expect(store.has(SAVE_KEY)).toBe(true);
    expect(loadSave(storage)?.game.coins).toBe(12);
    clearSave(storage);
    expect(loadSave(storage)).toBeNull();
  });

  it('survives a full storage', () => {
    const full = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(writeSave(full, game, sim, 5)).toBe(false);
  });
});

describe('the land grew (v12)', () => {
  it('a save from before stands the hero by the camp gate; a new save keeps the hero in place', () => {
    const game = newGame(7919);
    const world = createWorld(game.worldSeed);
    const far = { ...createSim(world), hero: { ...createSim(world).hero, x: 900, z: -700 } };
    const old = decodeSave(JSON.stringify({ version: SAVE_VERSION, savedAt: 1, game, sim: far }));
    expect(old?.land).toBeUndefined();
    const moved = rescueFromOldLand(game, far, old?.land);
    const { gate } = world.landmarks.home;
    expect(moved.hero.x).toBeCloseTo(gate.x + 9);
    expect(moved.hero.z).toBeCloseTo(gate.z);
    const now = decodeSave(encodeSave(game, far, 2));
    expect(now?.land).toBe(LAND_VERSION);
    expect(rescueFromOldLand(game, far, now?.land).hero.x).toBe(900);
  });
});
