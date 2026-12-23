import { shuffle } from '@/game/puzzles/pairs';
import type { Rng } from '@/game/rng';

export const LOCK_SYMBOLS = ['🦖', '🦕', '🐉', '🦏', '🦅', '🐢'];
export const LOCK_LENGTH = 3;

export interface LockGuess {
  attempt: number[];
  /** Right symbol in the right place. */
  exact: number;
  /** Right symbol in the wrong place. */
  present: number;
}

/** A code of LOCK_LENGTH different symbols (indexes into LOCK_SYMBOLS). */
export interface CodeLock {
  code: number[];
  guesses: LockGuess[];
  open: boolean;
}

export function newLock(rng: Rng, length = LOCK_LENGTH): CodeLock {
  const code = shuffle(
    LOCK_SYMBOLS.map((_, i) => i),
    rng,
  ).slice(0, length);
  return { code, guesses: [], open: false };
}

/** The lock as a puzzle: symbols are pressed one by one; a full row is tried at once. */
export interface LockPuzzle {
  kind: 'lock';
  lock: CodeLock;
  /** The symbols picked for the next try. */
  attempt: number[];
}

/** Index of the "erase" button after the symbols. */
export const LOCK_ERASE = LOCK_SYMBOLS.length;

export const newLockPuzzle = (rng: Rng, length = LOCK_LENGTH): LockPuzzle => ({
  kind: 'lock',
  lock: newLock(rng, length),
  attempt: [],
});

/** A press on symbol `index` (or on erase). Returns null when nothing changes. */
export function pressLock(
  p: LockPuzzle,
  index: number,
): { puzzle: LockPuzzle; tried: boolean } | null {
  if (p.lock.open) return null;
  if (index === LOCK_ERASE) {
    return p.attempt.length > 0
      ? { puzzle: { ...p, attempt: p.attempt.slice(0, -1) }, tried: false }
      : null;
  }
  if (index < 0 || index >= LOCK_SYMBOLS.length || p.attempt.includes(index)) return null;
  const attempt = [...p.attempt, index];
  if (attempt.length < p.lock.code.length) return { puzzle: { ...p, attempt }, tried: false };
  return { puzzle: { ...p, lock: guessLock(p.lock, attempt), attempt: [] }, tried: true };
}

export function scoreGuess(code: readonly number[], attempt: readonly number[]) {
  const exact = attempt.filter((s, i) => code[i] === s).length;
  let common = 0;
  for (const s of new Set(attempt)) {
    common += Math.min(code.filter((c) => c === s).length, attempt.filter((a) => a === s).length);
  }
  return { exact, present: common - exact };
}

export function guessLock(lock: CodeLock, attempt: readonly number[]): CodeLock {
  if (lock.open || attempt.length !== lock.code.length) return lock;
  const score = scoreGuess(lock.code, attempt);
  return {
    ...lock,
    guesses: [...lock.guesses, { attempt: [...attempt], ...score }],
    open: score.exact === lock.code.length,
  };
}
