import { randomInt, type Rng } from '@/game/rng';

/** Sliding tiles: numbers 1..n-1 and an empty cell (0); goal is 1, 2, 3, ... with the gap last. */
export interface SlidePuzzle {
  kind: 'slide';
  size: number;
  tiles: number[];
}

function neighbourIndexes(size: number, index: number): number[] {
  const x = index % size;
  const y = Math.floor(index / size);
  const result: number[] = [];
  if (x > 0) result.push(index - 1);
  if (x < size - 1) result.push(index + 1);
  if (y > 0) result.push(index - size);
  if (y < size - 1) result.push(index + size);
  return result;
}

export function isSlideSolved(p: SlidePuzzle): boolean {
  return p.tiles.every((t, i) => t === (i + 1) % p.tiles.length);
}

/** Moves the tile at `index` into the gap if they touch; returns null if it cannot move. */
export function slideTile(p: SlidePuzzle, index: number): SlidePuzzle | null {
  const gap = p.tiles.indexOf(0);
  if (!neighbourIndexes(p.size, gap).includes(index)) return null;
  const tiles = [...p.tiles];
  tiles[gap] = tiles[index] ?? 0;
  tiles[index] = 0;
  return { ...p, tiles };
}

/** Shuffles by legal moves only, so the puzzle can always be solved. */
export function newSlide(size: number, rng: Rng): SlidePuzzle {
  const solved = Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
  let p: SlidePuzzle = { kind: 'slide', size, tiles: solved };
  let previousGap = -1;
  const shuffleMoves = size * size * 6;
  for (let i = 0; i < shuffleMoves || isSlideSolved(p); i++) {
    const gap = p.tiles.indexOf(0);
    const options = neighbourIndexes(size, gap).filter((n) => n !== previousGap);
    const index = options[randomInt(rng, options.length)] ?? gap;
    p = slideTile(p, index) ?? p;
    previousGap = gap;
  }
  return p;
}
