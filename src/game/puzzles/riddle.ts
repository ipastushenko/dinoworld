import type { Rng } from '@/game/rng';
import type { Species } from '@/game/types';

import { shuffle } from './pairs';

/**
 * A riddle at the old stones: the stones tell about a dinosaur (its riddle from the
 * Dinopedia) and the child picks who it is out of three.
 */
export interface RiddlePuzzle {
  kind: 'riddle';
  answer: Species;
  options: Species[];
  /** Options already tried that were wrong. */
  wrong: number[];
  right: boolean;
}

export function newRiddle(answer: Species, pool: readonly Species[], rng: Rng): RiddlePuzzle {
  const others = shuffle(
    pool.filter((s) => s !== answer),
    rng,
  ).slice(0, 2);
  return {
    kind: 'riddle',
    answer,
    options: shuffle([answer, ...others], rng),
    wrong: [],
    right: false,
  };
}

/** Picks option `index`. Returns null when nothing changes. */
export function pressRiddle(p: RiddlePuzzle, index: number): RiddlePuzzle | null {
  const s = p.options[index];
  if (s === undefined || p.right || p.wrong.includes(index)) return null;
  if (s === p.answer) return { ...p, right: true };
  return { ...p, wrong: [...p.wrong, index] };
}
