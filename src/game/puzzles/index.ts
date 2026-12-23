import { flipCard, isPairsSolved, newPairs, type PairsPuzzle } from '@/game/puzzles/pairs';
import { isSlideSolved, newSlide, slideTile, type SlidePuzzle } from '@/game/puzzles/slide';
import {
  isVolcanoSolved,
  newVolcano,
  pressVolcano,
  type VolcanoPuzzle,
} from '@/game/puzzles/volcano';
import type { Rng } from '@/game/rng';

export type PuzzleKind = 'slide' | 'pairs' | 'volcano';
export type Difficulty = 'easy' | 'hard';
export type PuzzleBoard = SlidePuzzle | PairsPuzzle | VolcanoPuzzle;

export interface ActivePuzzle {
  difficulty: Difficulty;
  board: PuzzleBoard;
  moves: number;
  solved: boolean;
}

export const PUZZLE_INFO: Record<PuzzleKind, { name: string; emoji: string; goal: string }> = {
  slide: { name: 'Пятнашки', emoji: '🔢', goal: 'Расставь числа по порядку: 1, 2, 3…' },
  pairs: { name: 'Найди пары', emoji: '🃏', goal: 'Открывай по две карточки и найди одинаковые.' },
  volcano: {
    name: 'Вулканы',
    emoji: '🌋',
    goal: 'Нажатие меняет вулкан и соседей рядом. Потуши все вулканы!',
  },
};

/** Up to this many moves earns a bonus. */
const GOOD_MOVES: Record<PuzzleKind, Record<Difficulty, number>> = {
  slide: { easy: 40, hard: 120 },
  pairs: { easy: 9, hard: 16 },
  volcano: { easy: 5, hard: 9 },
};

export function newPuzzle(kind: PuzzleKind, difficulty: Difficulty, rng: Rng): ActivePuzzle {
  const hard = difficulty === 'hard';
  let board: PuzzleBoard;
  if (kind === 'slide') board = newSlide(hard ? 4 : 3, rng);
  else if (kind === 'pairs') board = newPairs(hard ? 10 : 6, rng);
  else board = newVolcano(hard ? 4 : 3, hard ? 6 : 3, rng);
  return { difficulty, board, moves: 0, solved: false };
}

/** Applies a click on cell/card `index`. Returns the same object when nothing changes. */
export function puzzleMove(active: ActivePuzzle, index: number): ActivePuzzle {
  if (active.solved) return active;
  const { board } = active;
  let next: PuzzleBoard | null;
  let counts = true;
  if (board.kind === 'slide') next = slideTile(board, index);
  else if (board.kind === 'volcano') next = pressVolcano(board, index);
  else {
    const flipped = flipCard(board, index);
    next = flipped?.puzzle ?? null;
    counts = flipped?.turn ?? false;
  }
  if (!next) return active;
  return {
    ...active,
    board: next,
    moves: active.moves + (counts ? 1 : 0),
    solved: isBoardSolved(next),
  };
}

export function isBoardSolved(board: PuzzleBoard): boolean {
  if (board.kind === 'slide') return isSlideSolved(board);
  if (board.kind === 'pairs') return isPairsSolved(board);
  return isVolcanoSolved(board);
}

export function isGoodScore(active: ActivePuzzle): boolean {
  return active.moves <= GOOD_MOVES[active.board.kind][active.difficulty];
}
