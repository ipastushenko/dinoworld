import { isDnaSolved, newDna, pressDna, type DnaPuzzle } from '@/game/puzzles/dna';
import { newLockPuzzle, pressLock, type LockPuzzle } from '@/game/puzzles/lock';
import { flipCard, isPairsSolved, newPairs, type PairsPuzzle } from '@/game/puzzles/pairs';
import { isSlideSolved, newSlide, slideTile, type SlidePuzzle } from '@/game/puzzles/slide';
import {
  isVolcanoSolved,
  newVolcano,
  pressVolcano,
  type VolcanoPuzzle,
} from '@/game/puzzles/volcano';
import { isWiresSolved, newWires, pressWire, type WiresPuzzle } from '@/game/puzzles/wires';
import type { Rng } from '@/game/rng';

export type PuzzleKind = 'slide' | 'pairs' | 'volcano' | 'wires' | 'lock' | 'dna';
export type Difficulty = 'easy' | 'hard';
export type PuzzleBoard =
  SlidePuzzle | PairsPuzzle | VolcanoPuzzle | WiresPuzzle | LockPuzzle | DnaPuzzle;

export interface ActivePuzzle {
  difficulty: Difficulty;
  board: PuzzleBoard;
  moves: number;
  solved: boolean;
}

export const PUZZLE_INFO: Record<PuzzleKind, { emoji: string }> = {
  slide: { emoji: '🔢' },
  pairs: { emoji: '🃏' },
  volcano: { emoji: '🌋' },
  wires: { emoji: '🔌' },
  lock: { emoji: '🔒' },
  dna: { emoji: '🧬' },
};

/** Up to this many moves earns a bonus. */
const GOOD_MOVES: Record<PuzzleKind, Record<Difficulty, number>> = {
  slide: { easy: 40, hard: 120 },
  pairs: { easy: 9, hard: 16 },
  volcano: { easy: 5, hard: 9 },
  wires: { easy: 14, hard: 30 },
  lock: { easy: 5, hard: 7 },
  dna: { easy: 3, hard: 4 },
};

export function newPuzzle(kind: PuzzleKind, difficulty: Difficulty, rng: Rng): ActivePuzzle {
  const hard = difficulty === 'hard';
  let board: PuzzleBoard;
  if (kind === 'slide') board = newSlide(hard ? 4 : 3, rng);
  else if (kind === 'pairs') board = newPairs(hard ? 10 : 6, rng);
  else if (kind === 'volcano') board = newVolcano(hard ? 4 : 3, hard ? 6 : 3, rng);
  else if (kind === 'wires') board = newWires(hard ? 5 : 4, rng);
  else if (kind === 'dna') board = newDna(hard ? 8 : 6, hard ? 6 : 4, rng);
  else board = newLockPuzzle(rng, hard ? 4 : 3);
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
  else if (board.kind === 'wires') next = pressWire(board, index);
  else if (board.kind === 'dna') {
    const pressed = pressDna(board, index);
    next = pressed?.puzzle ?? null;
    counts = pressed?.check ?? false;
  } else if (board.kind === 'lock') {
    const pressed = pressLock(board, index);
    next = pressed?.puzzle ?? null;
    counts = pressed?.tried ?? false;
  } else {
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
  if (board.kind === 'wires') return isWiresSolved(board);
  if (board.kind === 'lock') return board.lock.open;
  if (board.kind === 'dna') return isDnaSolved(board);
  return isVolcanoSolved(board);
}

export function isGoodScore(active: ActivePuzzle): boolean {
  return active.moves <= GOOD_MOVES[active.board.kind][active.difficulty];
}
