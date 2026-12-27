import { isBonesSolved, newBones, pressBones, type BonesPuzzle } from '@/game/puzzles/bones';
import { isDigOver, newDig, pressDig, type DigPuzzle } from '@/game/puzzles/dig';
import { isDnaSolved, newDna, pressDna, type DnaPuzzle } from '@/game/puzzles/dna';
import { newLockPuzzle, pressLock, type LockPuzzle } from '@/game/puzzles/lock';
import { isOddEggSolved, newOddEgg, pressOddEgg, type OddEggPuzzle } from '@/game/puzzles/oddEgg';
import { flipCard, isPairsSolved, newPairs, type PairsPuzzle } from '@/game/puzzles/pairs';
import { newRiddle, pressRiddle, type RiddlePuzzle } from '@/game/puzzles/riddle';
import { isSlideSolved, newSlide, slideTile, type SlidePuzzle } from '@/game/puzzles/slide';
import {
  isStarsSolved,
  newStars,
  pressStar,
  STAR_SPECIES,
  type StarsPuzzle,
} from '@/game/puzzles/stars';
import {
  isVolcanoSolved,
  newVolcano,
  pressVolcano,
  type VolcanoPuzzle,
} from '@/game/puzzles/volcano';
import { isWiresSolved, newWires, pressWire, type WiresPuzzle } from '@/game/puzzles/wires';
import { pick, type Rng } from '@/game/rng';
import { ALL_SPECIES } from '@/game/species';

export type PuzzleKind =
  | 'slide'
  | 'pairs'
  | 'volcano'
  | 'wires'
  | 'lock'
  | 'dna'
  /** Out at the mystery places (see places.ts). */
  | 'riddle'
  | 'stars'
  | 'bones'
  | 'oddEgg'
  /** A dig (see arch.ts). */
  | 'dig';
export type Difficulty = 'easy' | 'hard';
export type PuzzleBoard =
  | SlidePuzzle
  | PairsPuzzle
  | VolcanoPuzzle
  | WiresPuzzle
  | LockPuzzle
  | DnaPuzzle
  | RiddlePuzzle
  | StarsPuzzle
  | BonesPuzzle
  | OddEggPuzzle
  | DigPuzzle;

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
  riddle: { emoji: '❓' },
  stars: { emoji: '✨' },
  bones: { emoji: '🦴' },
  oddEgg: { emoji: '🥚' },
  dig: { emoji: '⛏️' },
};

/** Up to this many moves earns a bonus. */
const GOOD_MOVES: Record<PuzzleKind, Record<Difficulty, number>> = {
  slide: { easy: 40, hard: 120 },
  pairs: { easy: 9, hard: 16 },
  volcano: { easy: 5, hard: 9 },
  wires: { easy: 14, hard: 30 },
  lock: { easy: 5, hard: 7 },
  dna: { easy: 3, hard: 4 },
  riddle: { easy: 1, hard: 1 },
  stars: { easy: 12, hard: 14 },
  bones: { easy: 14, hard: 30 },
  oddEgg: { easy: 3, hard: 3 },
  dig: { easy: 30, hard: 60 },
};

export function newPuzzle(kind: PuzzleKind, difficulty: Difficulty, rng: Rng): ActivePuzzle {
  const hard = difficulty === 'hard';
  let board: PuzzleBoard;
  if (kind === 'slide') board = newSlide(hard ? 4 : 3, rng);
  else if (kind === 'pairs') board = newPairs(hard ? 10 : 6, rng);
  else if (kind === 'volcano') board = newVolcano(hard ? 4 : 3, hard ? 6 : 3, rng);
  else if (kind === 'wires') board = newWires(hard ? 5 : 4, rng);
  else if (kind === 'dna') board = newDna(hard ? 8 : 6, hard ? 6 : 4, rng);
  else if (kind === 'riddle') board = newRiddle(pick(rng, ALL_SPECIES) ?? 'trex', ALL_SPECIES, rng);
  else if (kind === 'stars')
    board = newStars(pick(rng, STAR_SPECIES) ?? 'longneck', hard ? 5 : 3, rng);
  else if (kind === 'bones') board = newBones('trex', hard ? 4 : 3, rng);
  else if (kind === 'oddEgg') board = newOddEgg(Math.floor(rng.next() * 2 ** 31));
  else if (kind === 'dig') board = newDig(['fossil:ammonite'], hard ? 2 : 1, rng);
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
  else if (board.kind === 'riddle') next = pressRiddle(board, index);
  else if (board.kind === 'bones') next = pressBones(board, index);
  else if (board.kind === 'oddEgg') next = pressOddEgg(board, index);
  else if (board.kind === 'dig') next = pressDig(board, index);
  else if (board.kind === 'stars') {
    const pressed = pressStar(board, index);
    next = pressed?.puzzle ?? null;
    counts = pressed?.tried ?? false;
  } else if (board.kind === 'dna') {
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
  if (board.kind === 'riddle') return board.right;
  if (board.kind === 'stars') return isStarsSolved(board);
  if (board.kind === 'bones') return isBonesSolved(board);
  if (board.kind === 'oddEgg') return isOddEggSolved(board);
  if (board.kind === 'dig') return isDigOver(board);
  return isVolcanoSolved(board);
}

export function isGoodScore(active: ActivePuzzle): boolean {
  return active.moves <= GOOD_MOVES[active.board.kind][active.difficulty];
}
