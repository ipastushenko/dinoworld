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

/**
 * A note about the code (the guards of the Dark Town dropped them): enough notes together tell
 * the whole code, so it can be worked out without guessing.
 */
export type LockClue =
  | { kind: 'at'; sym: number; pos: number }
  | { kind: 'notAt'; sym: number; pos: number }
  | { kind: 'out'; sym: number }
  | { kind: 'leftOf'; a: number; b: number };

/** The lock as a puzzle: symbols are pressed one by one; a full row is tried at once. */
export interface LockPuzzle {
  kind: 'lock';
  lock: CodeLock;
  /** The symbols picked for the next try. */
  attempt: number[];
  /** Notes that tell the code (only the chief's door has them). */
  clues?: LockClue[];
}

/** Does a code fit a note? */
export function fitsClue(code: readonly number[], c: LockClue): boolean {
  switch (c.kind) {
    case 'at':
      return code[c.pos] === c.sym;
    case 'notAt':
      return code.includes(c.sym) && code[c.pos] !== c.sym;
    case 'out':
      return !code.includes(c.sym);
    case 'leftOf': {
      const a = code.indexOf(c.a);
      const b = code.indexOf(c.b);
      return a >= 0 && b >= 0 && a < b;
    }
  }
}

/** Every code of `length` different symbols. */
function allCodes(length: number): number[][] {
  const out: number[][] = [];
  const walk = (prefix: number[]) => {
    if (prefix.length === length) {
      out.push(prefix);
      return;
    }
    for (let s = 0; s < LOCK_SYMBOLS.length; s++) if (!prefix.includes(s)) walk([...prefix, s]);
  };
  walk([]);
  return out;
}

/** Codes that fit all the notes. */
export const codesFitting = (clues: readonly LockClue[], length = LOCK_LENGTH) =>
  allCodes(length).filter((code) => clues.every((c) => fitsClue(code, c)));

/** All true notes about a code, except the ones that just say it (no "X is in place N" for all). */
function trueClues(code: readonly number[]): LockClue[] {
  const out: LockClue[] = [];
  LOCK_SYMBOLS.forEach((_, sym) => {
    const at = code.indexOf(sym);
    if (at < 0) out.push({ kind: 'out', sym });
    else {
      out.push({ kind: 'at', sym, pos: at });
      code.forEach((_c, pos) => {
        if (pos !== at) out.push({ kind: 'notAt', sym, pos });
      });
    }
  });
  code.forEach((a, i) => {
    code.forEach((b, j) => {
      if (i < j) out.push({ kind: 'leftOf', a, b });
    });
  });
  return out;
}

/**
 * A door lock with notes: random true notes are added until only one code fits them, then
 * notes that are not needed are thrown away (so every note matters).
 */
export function newDoorPuzzle(rng: Rng, length = LOCK_LENGTH): LockPuzzle {
  const base = newLockPuzzle(rng, length);
  const code = base.lock.code;
  // "In place N" notes give too much away: at most one of them.
  const pool = shuffle(trueClues(code), rng);
  const clues: LockClue[] = [];
  let ats = 0;
  for (const c of pool) {
    if (codesFitting(clues, length).length === 1) break;
    if (c.kind === 'at' && ats >= 1) continue;
    const before = codesFitting(clues, length).length;
    if (codesFitting([...clues, c], length).length < before) {
      clues.push(c);
      if (c.kind === 'at') ats++;
    }
  }
  for (let i = clues.length - 1; i >= 0; i--) {
    const without = clues.filter((_, k) => k !== i);
    if (codesFitting(without, length).length === 1) clues.splice(i, 1);
  }
  return { ...base, clues };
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
