import { randomInt, type Rng } from '@/game/rng';

/** Sides of a tile as bits: north, east, south, west. */
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

/**
 * "Fix the power": every tile is a piece of wire; a press turns it a quarter clockwise.
 * The current comes from the battery on the left of the top-left tile and must reach the
 * door on the right of the bottom-right tile.
 */
export interface WiresPuzzle {
  kind: 'wires';
  size: number;
  /** Which sides each tile connects (bits N, E, S, W). */
  tiles: number[];
}

export const turnTile = (mask: number) => ((mask << 1) | (mask >> 3)) & 15;

const STEPS: { bit: number; back: number; dx: number; dz: number }[] = [
  { bit: N, back: S, dx: 0, dz: -1 },
  { bit: E, back: W, dx: 1, dz: 0 },
  { bit: S, back: N, dx: 0, dz: 1 },
  { bit: W, back: E, dx: -1, dz: 0 },
];

export function pressWire(p: WiresPuzzle, index: number): WiresPuzzle | null {
  if (index < 0 || index >= p.tiles.length) return null;
  return { ...p, tiles: p.tiles.map((t, i) => (i === index ? turnTile(t) : t)) };
}

/** Tiles the current reaches from the battery. */
export function poweredTiles(p: WiresPuzzle): Set<number> {
  const lit = new Set<number>();
  if (((p.tiles[0] ?? 0) & W) === 0) return lit;
  const queue = [0];
  lit.add(0);
  while (queue.length > 0) {
    const i = queue.shift() ?? 0;
    const x = i % p.size;
    const z = Math.floor(i / p.size);
    const mask = p.tiles[i] ?? 0;
    for (const s of STEPS) {
      if ((mask & s.bit) === 0) continue;
      const nx = x + s.dx;
      const nz = z + s.dz;
      if (nx < 0 || nz < 0 || nx >= p.size || nz >= p.size) continue;
      const j = nz * p.size + nx;
      if (lit.has(j) || ((p.tiles[j] ?? 0) & s.back) === 0) continue;
      lit.add(j);
      queue.push(j);
    }
  }
  return lit;
}

export function isWiresSolved(p: WiresPuzzle): boolean {
  const last = p.tiles.length - 1;
  return poweredTiles(p).has(last) && ((p.tiles[last] ?? 0) & E) !== 0;
}

/** A wandering path from the top-left to the bottom-right corner (no cell twice). */
function randomPath(size: number, rng: Rng): number[] {
  const last = size * size - 1;
  for (;;) {
    const path = [0];
    const seen = new Set(path);
    while (path.length < size * size) {
      const at = path[path.length - 1] ?? 0;
      if (at === last) return path;
      const x = at % size;
      const z = Math.floor(at / size);
      const options = STEPS.map((s) => ({ x: x + s.dx, z: z + s.dz }))
        .filter((c) => c.x >= 0 && c.z >= 0 && c.x < size && c.z < size)
        .map((c) => c.z * size + c.x)
        .filter((c) => !seen.has(c));
      if (options.length === 0) break;
      const next = options[randomInt(rng, options.length)] ?? 0;
      path.push(next);
      seen.add(next);
    }
  }
}

const SHAPES = [N | S, N | E, N | E | S, N | E | S | W];

/** Lays a working path, fills the rest with random pieces, then turns every tile at random. */
export function newWires(size: number, rng: Rng): WiresPuzzle {
  const path = randomPath(size, rng);
  const tiles = Array.from(
    { length: size * size },
    () => SHAPES[randomInt(rng, SHAPES.length)] ?? N | S,
  );
  const on = new Map<number, number>();
  path.forEach((cell, k) => {
    let mask = 0;
    const link = (other: number | undefined) => {
      if (other === undefined) return;
      const dx = (other % size) - (cell % size);
      const dz = Math.floor(other / size) - Math.floor(cell / size);
      mask |= STEPS.find((s) => s.dx === dx && s.dz === dz)?.bit ?? 0;
    };
    link(path[k - 1]);
    link(path[k + 1]);
    if (k === 0) mask |= W;
    if (k === path.length - 1) mask |= E;
    on.set(cell, mask);
  });
  for (const [cell, mask] of on) tiles[cell] = mask;
  for (;;) {
    const turned: WiresPuzzle = {
      kind: 'wires',
      size,
      tiles: tiles.map((t) => {
        let m = t;
        for (let r = randomInt(rng, 4); r > 0; r--) m = turnTile(m);
        return m;
      }),
    };
    if (!isWiresSolved(turned)) return turned;
  }
}
