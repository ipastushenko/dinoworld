import { describe, expect, it } from 'vitest';

import { laterReward, newQuest, NO_EGG, type Quest } from '@/game/quests';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

import { openForest } from './helpers';

const withStars = (stars: number) => {
  const s = openForest();
  return { ...s, farm: { ...s.farm, stars } };
};

/** Many quests the board could offer to a farm with this many stars. */
function offers(stars: number): Quest[] {
  const state = withStars(stars);
  const rng = createRng(7);
  return Array.from({ length: 300 }, (_, i) => newQuest(state, rng, [], i));
}

describe('quests without eggs', () => {
  it('from the second star a quest pays half the coins and twice the rest', () => {
    expect(laterReward({ coins: 20, planks: 0, metal: 2, darts: 6 })).toEqual({
      coins: 10,
      planks: 2,
      metal: 4,
      darts: 12,
    });
    expect(laterReward({ coins: 15, planks: 3, metal: 0, darts: 0 })).toEqual({
      coins: 8,
      planks: 6,
      metal: 2,
      darts: 3,
    });
  });

  it('before the second star the rewards stay as they were', () => {
    // A catch quest at the start: coins 10–15, 4 darts, 1 metal.
    const catches = offers(0).filter((q) => q.kind === 'catch');
    expect(catches.length).toBeGreaterThan(0);
    for (const q of catches) expect(q.reward).toMatchObject({ darts: 4, metal: 1, planks: 0 });
  });

  it('every quest from the second star brings planks, metal and darts', () => {
    for (const stars of [2, 3, 5]) {
      for (const q of offers(stars)) {
        expect(q.reward.planks).toBeGreaterThanOrEqual(2);
        expect(q.reward.metal).toBeGreaterThanOrEqual(2);
        expect(q.reward.darts).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('no quest asks to hatch an egg any more', () => {
    for (const stars of [0, 1, 2, 4]) {
      expect(offers(stars).some((q) => q.kind === 'hatch')).toBe(false);
    }
  });
});

describe('an old save', () => {
  it('forgets searched bushes and the glowing egg, and turns a promised egg into materials', () => {
    const world = createWorld(7919);
    const game = openForest();
    const quest: Quest = {
      id: 500,
      kind: 'free',
      from: 'zoya',
      species: null,
      building: null,
      amount: 1,
      start: 0,
      reward: { coins: 20, planks: 0, metal: 3, darts: 0 },
    };
    const text = encodeSave({ ...game, quests: [quest] }, createSim(world), 0);
    // As an older version wrote it: an egg in the reward, bushes searched, a glowing egg out.
    const old = JSON.parse(text) as {
      game: { quests: { reward: Record<string, unknown> }[] };
      sim: Record<string, unknown>;
    };
    const saved = old.game.quests[0];
    if (saved) saved.reward.egg = true;
    old.sim.searched = { 'a/u1': true };
    old.sim.glow = { x: 1, z: 2, until: 30 };
    old.sim.nextGlowAt = 360;
    const data = decodeSave(JSON.stringify(old));
    expect(data).not.toBeNull();
    expect(data?.sim).not.toHaveProperty('searched');
    expect(data?.sim).not.toHaveProperty('glow');
    expect(data?.sim).not.toHaveProperty('nextGlowAt');
    expect(data?.game.quests[0]?.reward).toEqual({
      coins: 20,
      planks: NO_EGG.planks,
      metal: 3 + (NO_EGG.metal ?? 0),
      darts: NO_EGG.darts,
    });
  });
});
