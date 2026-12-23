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

export function newLock(rng: Rng): CodeLock {
  const code = shuffle(
    LOCK_SYMBOLS.map((_, i) => i),
    rng,
  ).slice(0, LOCK_LENGTH);
  return { code, guesses: [], open: false };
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
  if (lock.open || attempt.length !== LOCK_LENGTH) return lock;
  const score = scoreGuess(lock.code, attempt);
  return {
    ...lock,
    guesses: [...lock.guesses, { attempt: [...attempt], ...score }],
    open: score.exact === LOCK_LENGTH,
  };
}
