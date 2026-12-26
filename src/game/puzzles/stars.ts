import { randomInt, type Rng } from '@/game/rng';
import type { Species } from '@/game/types';

/** Star map size: x 0…STARS_W, y 0…STARS_H (y goes down). */
export const STARS_W = 12;
export const STARS_H = 6;

interface Shape {
  points: [number, number][];
  lines: [number, number][];
}

/** Dinosaur constellations: the stars and the lines between them. */
export const CONSTELLATIONS: Partial<Record<Species, Shape>> = {
  longneck: {
    points: [
      [0, 5],
      [3, 3],
      [6, 3],
      [8, 2],
      [9, 0],
      [11, 0],
      [4, 6],
      [7, 6],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [1, 6],
      [2, 7],
    ],
  },
  trex: {
    points: [
      [0, 3],
      [4, 2],
      [7, 1],
      [9, 0],
      [11, 1],
      [9, 2],
      [7, 3],
      [4, 6],
      [8, 6],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 1],
      [1, 7],
      [6, 8],
    ],
  },
  stegosaurus: {
    points: [
      [0, 5],
      [3, 3],
      [6, 2],
      [9, 3],
      [11, 5],
      [3, 1],
      [6, 0],
      [9, 1],
      [3, 6],
      [9, 6],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [1, 5],
      [2, 6],
      [3, 7],
      [1, 8],
      [3, 9],
    ],
  },
  triceratops: {
    points: [
      [0, 4],
      [3, 2],
      [7, 2],
      [9, 1],
      [11, 3],
      [9, 4],
      [3, 6],
      [8, 6],
      [10, 0],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 8],
      [3, 4],
      [4, 5],
      [5, 2],
      [1, 6],
      [2, 7],
    ],
  },
  ptero: {
    points: [
      [0, 2],
      [3, 1],
      [6, 3],
      [9, 1],
      [12, 2],
      [6, 5],
      [7, 1],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [2, 5],
      [2, 6],
    ],
  },
};

export const STAR_SPECIES = Object.keys(CONSTELLATIONS) as Species[];

/**
 * Connect the stars into a dinosaur: press one star, then the next one along a line of the
 * shape. A pale picture of the lines helps; a few stray stars are not part of it.
 */
export interface StarsPuzzle {
  kind: 'stars';
  species: Species;
  /** The shape's stars first, then stray ones. */
  stars: [number, number][];
  lines: [number, number][];
  drawn: boolean[];
  /** The star the line starts from. */
  from: number | null;
}

export function newStars(species: Species, strays: number, rng: Rng): StarsPuzzle {
  const shape = CONSTELLATIONS[species] ?? CONSTELLATIONS.longneck;
  if (!shape) throw new Error('no constellations');
  const stars: [number, number][] = shape.points.map(([x, y]) => [x, y]);
  for (let tries = 0; stars.length < shape.points.length + strays && tries < 200; tries++) {
    const p: [number, number] = [randomInt(rng, STARS_W + 1), randomInt(rng, STARS_H + 1)];
    if (stars.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) > 1.5)) stars.push(p);
  }
  return {
    kind: 'stars',
    species,
    stars,
    lines: shape.lines.map(([a, b]) => [a, b]),
    drawn: shape.lines.map(() => false),
    from: null,
  };
}

const lineOf = (p: StarsPuzzle, a: number, b: number) =>
  p.lines.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** Presses star `index`. `tried` is true when a line was tried (that counts as a move). */
export function pressStar(
  p: StarsPuzzle,
  index: number,
): { puzzle: StarsPuzzle; tried: boolean } | null {
  if (!p.stars[index] || p.drawn.every(Boolean)) return null;
  if (p.from === null) return { puzzle: { ...p, from: index }, tried: false };
  if (p.from === index) return { puzzle: { ...p, from: null }, tried: false };
  const line = lineOf(p, p.from, index);
  if (line < 0 || p.drawn[line]) return { puzzle: { ...p, from: index }, tried: line < 0 };
  const drawn = p.drawn.map((d, i) => d || i === line);
  return { puzzle: { ...p, drawn, from: drawn.every(Boolean) ? null : index }, tried: true };
}

export const isStarsSolved = (p: StarsPuzzle) => p.drawn.every(Boolean);
