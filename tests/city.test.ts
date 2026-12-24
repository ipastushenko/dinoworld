import { describe, expect, it } from 'vitest';

import { buy, PUZZLE_BONUS, PUZZLE_REWARD, puzzleReward } from '@/game/city';
import { newPuzzle } from '@/game/puzzles';
import { createRng } from '@/game/rng';
import { WILD_RARE_COLORS } from '@/game/species';

import { openForest } from './helpers';

describe('shop', () => {
  it('sells food for coins', () => {
    const next = buy(openForest({ coins: 10 }), 'meat', 1, createRng(1));
    expect(next.coins).toBe(6);
    expect(next.food).toBe(3);
    const veg = buy(openForest({ coins: 3 }), 'veg', 1, createRng(1));
    expect(veg).toMatchObject({ coins: 0, veg: 3 });
  });

  it('refuses when there are not enough coins', () => {
    const state = openForest({ coins: 2 });
    const next = buy(state, 'meat', 1, createRng(1));
    expect(next.coins).toBe(2);
    expect(next.food).toBe(0);
  });

  it('sells feasts and rare eggs; a price factor makes things dearer', () => {
    expect(buy(openForest({ coins: 8 }), 'feast', 1, createRng(1)).feasts).toBe(1);
    const egg = buy(openForest({ coins: 60 }), 'rareEgg', 1, createRng(1));
    expect(egg.eggs[0]?.rare).toBe(true);
    // A rare egg keeps its promise: a rare colour, whatever the luck.
    for (let seed = 1; seed < 30; seed++) {
      const e = buy(openForest({ coins: 60 }), 'rareEgg', 1, createRng(seed)).eggs[0];
      expect(WILD_RARE_COLORS).toContain(e?.color);
    }
    expect(buy(openForest({ coins: 5 }), 'meat', 1.5, createRng(1)).coins).toBe(5);
    expect(buy(openForest({ coins: 6 }), 'meat', 1.5, createRng(1)).coins).toBe(0);
  });
});

describe('puzzle reward', () => {
  it('pays more for hard puzzles and for few moves', () => {
    const easy = { ...newPuzzle('pairs', 'easy', createRng(1)), solved: true };
    expect(puzzleReward({ ...easy, moves: 6 })).toBe(PUZZLE_REWARD.easy + PUZZLE_BONUS);
    expect(puzzleReward({ ...easy, moves: 50 })).toBe(PUZZLE_REWARD.easy);
    const hard = { ...newPuzzle('pairs', 'hard', createRng(1)), solved: true, moves: 99 };
    expect(puzzleReward(hard)).toBe(PUZZLE_REWARD.hard);
  });
});
