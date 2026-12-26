import { createRng, randomInt } from '@/game/rng';

export const EGG_COLORS = ['#efe3c8', '#a5d68f', '#93c6f0', '#f4b9c9', '#f2d06b', '#c9a9f0'];
export const EGG_PATTERNS = ['plain', 'spots', 'stripes'] as const;
export type EggPattern = (typeof EGG_PATTERNS)[number];

export interface OddEgg {
  color: number;
  pattern: EggPattern;
  big: boolean;
}

/** What makes the odd egg different, round by round. */
const ROUND_TRAIT = ['color', 'pattern', 'big'] as const;

/**
 * Old nests: "which egg is not like the others?" Three rounds; in each all eggs are alike but
 * one, first by colour, then by pattern, then (the hardest) by size.
 */
export interface OddEggPuzzle {
  kind: 'oddEgg';
  seed: number;
  round: number;
  rounds: number;
  eggs: OddEgg[];
  odd: number;
  wrong: number[];
}

function roundOf(seed: number, round: number): { eggs: OddEgg[]; odd: number } {
  const rng = createRng((seed + round * 7919) >>> 0);
  const base: OddEgg = {
    color: randomInt(rng, EGG_COLORS.length),
    pattern: EGG_PATTERNS[randomInt(rng, EGG_PATTERNS.length)] ?? 'plain',
    big: false,
  };
  const trait = ROUND_TRAIT[round % ROUND_TRAIT.length] ?? 'color';
  const other: OddEgg =
    trait === 'color'
      ? {
          ...base,
          color: (base.color + 1 + randomInt(rng, EGG_COLORS.length - 1)) % EGG_COLORS.length,
        }
      : trait === 'pattern'
        ? {
            ...base,
            pattern:
              EGG_PATTERNS[
                (EGG_PATTERNS.indexOf(base.pattern) + 1 + randomInt(rng, 2)) % EGG_PATTERNS.length
              ] ?? 'plain',
          }
        : { ...base, big: true };
  const count = 4 + round;
  const odd = randomInt(rng, count);
  return { eggs: Array.from({ length: count }, (_, i) => (i === odd ? other : base)), odd };
}

export function newOddEgg(seed: number, rounds = 3): OddEggPuzzle {
  return { kind: 'oddEgg', seed, round: 0, rounds, ...roundOf(seed, 0), wrong: [] };
}

/** Picks egg `index`: the odd one opens the next round. Null when nothing changes. */
export function pressOddEgg(p: OddEggPuzzle, index: number): OddEggPuzzle | null {
  if (isOddEggSolved(p) || !p.eggs[index] || p.wrong.includes(index)) return null;
  if (index !== p.odd) return { ...p, wrong: [...p.wrong, index] };
  const round = p.round + 1;
  if (round >= p.rounds) return { ...p, round, wrong: [] };
  return { ...p, round, ...roundOf(p.seed, round), wrong: [] };
}

export const isOddEggSolved = (p: OddEggPuzzle) => p.round >= p.rounds;
