import { randomInt, type Rng } from '@/game/rng';

import { shuffle } from './pairs';

export const DNA_SYMBOLS = ['🔴', '🔵', '🟡', '🟢', '🟣', '🟠'];
/** The index of the "check" button (any index past the strand). */
export const DNA_CHECK = 99;

/**
 * A DNA ladder: every symbol has exactly one partner, but nobody says which. Fill the lower
 * strand and press "check": each rung shows ✅ or ❌. The same symbol above always wants the
 * same partner below, so every check teaches something for the whole ladder.
 */
export interface DnaPuzzle {
  kind: 'dna';
  /** The upper strand: symbol indices. */
  top: number[];
  /** The lower strand the child fills in (null: empty). */
  bottom: (number | null)[];
  /** partner[s]: the symbol that goes with s. */
  partner: number[];
  /** How many symbols are in play. */
  symbols: number;
  /** After a check: was each rung right? (null: not checked since it changed). */
  marks: (boolean | null)[];
}

export function newDna(length: number, symbols: number, rng: Rng): DnaPuzzle {
  // Pairs of symbols: a random perfect matching.
  const order = shuffle(
    Array.from({ length: symbols }, (_, i) => i),
    rng,
  );
  const partner = Array.from({ length: symbols }, () => 0);
  for (let i = 0; i + 1 < order.length; i += 2) {
    const a = order[i] ?? 0;
    const b = order[i + 1] ?? 0;
    partner[a] = b;
    partner[b] = a;
  }
  // Every symbol shows up at least once, the rest at random.
  const top = shuffle(
    [
      ...Array.from({ length: symbols }, (_, i) => i),
      ...Array.from({ length: Math.max(0, length - symbols) }, () => randomInt(rng, symbols)),
    ],
    rng,
  ).slice(0, length);
  return {
    kind: 'dna',
    top,
    bottom: top.map(() => null),
    partner,
    symbols,
    marks: top.map(() => null),
  };
}

export const isDnaSolved = (p: DnaPuzzle) => p.marks.every((m) => m === true);

/**
 * A press on a lower cell turns its symbol to the next one; DNA_CHECK checks the ladder.
 * Returns null when nothing changes; `check` is true for a check (that counts as a move).
 */
export function pressDna(
  p: DnaPuzzle,
  index: number,
): { puzzle: DnaPuzzle; check: boolean } | null {
  if (index === DNA_CHECK) {
    if (p.bottom.some((b) => b === null)) return null;
    const marks = p.bottom.map((b, i) => b === p.partner[p.top[i] ?? 0]);
    return { puzzle: { ...p, marks }, check: true };
  }
  if (index < 0 || index >= p.bottom.length || p.marks[index] === true) return null;
  const now = p.bottom[index];
  const bottom = p.bottom.map((b, i) => (i === index ? ((now ?? -1) + 1) % p.symbols : b));
  const marks = p.marks.map((m, i) => (i === index ? null : m));
  return { puzzle: { ...p, bottom, marks }, check: false };
}
