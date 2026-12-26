import { randomInt, type Rng } from '@/game/rng';
import type { Species } from '@/game/types';

/**
 * The giant bones: a picture of the skeleton cut into square tiles, each turned. A press turns
 * a tile a quarter round; the skeleton is found when every tile stands straight.
 */
export interface BonesPuzzle {
  kind: 'bones';
  species: Species;
  size: number;
  /** Quarter turns of each tile (0 = straight). */
  turns: number[];
}

export function newBones(species: Species, size: number, rng: Rng): BonesPuzzle {
  const n = size * size;
  const turns = Array.from({ length: n }, () => randomInt(rng, 4));
  // At least half the tiles are turned, so it is a real puzzle.
  for (let i = 0; turns.filter((t) => t !== 0).length < Math.ceil(n / 2); i = (i + 1) % n) {
    if (turns[i] === 0) turns[i] = 1 + randomInt(rng, 3);
  }
  return { kind: 'bones', species, size, turns };
}

export function pressBones(p: BonesPuzzle, index: number): BonesPuzzle | null {
  const t = p.turns[index];
  if (t === undefined || isBonesSolved(p)) return null;
  return { ...p, turns: p.turns.map((x, i) => (i === index ? (x + 1) % 4 : x)) };
}

export const isBonesSolved = (p: BonesPuzzle) => p.turns.every((t) => t === 0);
