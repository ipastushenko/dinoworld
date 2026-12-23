import { describe, expect, it } from 'vitest';

import { newPuzzle, puzzleMove } from '@/game/puzzles';
import { guessLock, newLock, scoreGuess } from '@/game/puzzles/lock';
import { flipCard, isPairsSolved, newPairs } from '@/game/puzzles/pairs';
import { isSlideSolved, newSlide, slideTile } from '@/game/puzzles/slide';
import { isVolcanoSolved, newVolcano, pressVolcano } from '@/game/puzzles/volcano';
import { createRng } from '@/game/rng';

/** Counts inversions to check that a sliding puzzle can be solved. */
function slideSolvable(tiles: number[], size: number): boolean {
  const nums = tiles.filter((t) => t !== 0);
  let inversions = 0;
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) if (nums[i]! > nums[j]!) inversions++;
  }
  if (size % 2 === 1) return inversions % 2 === 0;
  const gapRowFromBottom = size - Math.floor(tiles.indexOf(0) / size);
  return (inversions + gapRowFromBottom) % 2 === 1;
}

describe('slide puzzle', () => {
  it('starts shuffled and solvable', () => {
    for (const size of [3, 4]) {
      for (let seed = 1; seed <= 20; seed++) {
        const p = newSlide(size, createRng(seed));
        expect(isSlideSolved(p)).toBe(false);
        expect(slideSolvable(p.tiles, size)).toBe(true);
      }
    }
  });

  it('only moves tiles next to the gap and recognises the solution', () => {
    const almost = { kind: 'slide' as const, size: 2, tiles: [1, 2, 0, 3] };
    expect(slideTile(almost, 1)).toBeNull();
    const done = slideTile(almost, 3)!;
    expect(done.tiles).toEqual([1, 2, 3, 0]);
    expect(isSlideSolved(done)).toBe(true);
  });
});

describe('pairs puzzle', () => {
  it('keeps matching cards open and counts a move per pair of flips', () => {
    let p = newPairs(2, createRng(5));
    const first = 0;
    const twin = p.cards.findIndex((c, i) => i !== first && c.symbol === p.cards[first]!.symbol);
    const r1 = flipCard(p, first)!;
    expect(r1.turn).toBe(false);
    const r2 = flipCard(r1.puzzle, twin)!;
    expect(r2.turn).toBe(true);
    p = r2.puzzle;
    expect(p.cards[first]!.matched).toBe(true);
    expect(flipCard(p, first)).toBeNull();
    const rest = p.cards.map((_, i) => i).filter((i) => !p.cards[i]!.matched);
    p = flipCard(flipCard(p, rest[0]!)!.puzzle, rest[1]!)!.puzzle;
    expect(isPairsSolved(p)).toBe(true);
  });
});

describe('volcano puzzle', () => {
  it('pressing flips the cell and neighbours, pressing again undoes it', () => {
    const calm = { kind: 'volcano' as const, size: 3, lit: Array.from({ length: 9 }, () => false) };
    const once = pressVolcano(calm, 4)!;
    expect(once.lit.filter(Boolean)).toHaveLength(5);
    expect(isVolcanoSolved(pressVolcano(once, 4)!)).toBe(true);
    const corner = pressVolcano(calm, 0)!;
    expect(corner.lit.filter(Boolean)).toHaveLength(3);
  });

  it('starts with eruptions', () => {
    expect(isVolcanoSolved(newVolcano(3, 3, createRng(1)))).toBe(false);
  });
});

describe('active puzzle', () => {
  it('counts moves and marks solved', () => {
    const active = newPuzzle('volcano', 'easy', createRng(2));
    const board = active.board;
    if (board.kind !== 'volcano') throw new Error('expected volcano');
    // Solve by brute force over all press combinations (3x3 = 512).
    let solution: number[] = [];
    for (let mask = 0; mask < 512; mask++) {
      let b = board;
      const presses = [...Array(9).keys()].filter((i) => mask & (1 << i));
      for (const i of presses) b = pressVolcano(b, i)!;
      if (isVolcanoSolved(b)) {
        solution = presses;
        break;
      }
    }
    let current = active;
    for (const i of solution) current = puzzleMove(current, i);
    expect(current.solved).toBe(true);
    expect(current.moves).toBe(solution.length);
    expect(puzzleMove(current, 0)).toBe(current);
  });
});

describe('code lock', () => {
  it('scores exact and present symbols', () => {
    expect(scoreGuess([0, 1, 2], [0, 1, 2])).toEqual({ exact: 3, present: 0 });
    expect(scoreGuess([0, 1, 2], [2, 0, 1])).toEqual({ exact: 0, present: 3 });
    expect(scoreGuess([0, 1, 2], [0, 2, 5])).toEqual({ exact: 1, present: 1 });
  });

  it('opens on the right code', () => {
    const lock = newLock(createRng(9));
    expect(new Set(lock.code).size).toBe(3);
    const wrong = guessLock(lock, [lock.code[1]!, lock.code[0]!, lock.code[2]!]);
    expect(wrong.open).toBe(false);
    expect(wrong.guesses).toHaveLength(1);
    expect(guessLock(wrong, lock.code).open).toBe(true);
  });
});
