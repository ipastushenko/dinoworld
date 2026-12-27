/**
 * A dig: a square of earth, each cell under 1–3 layers. Finds lie under some cells, rocks sit
 * on others (two shovel strokes each, one with the strong shovel). The shovel takes two layers
 * at once but breaks a find it reaches; the brush takes
 * one and never breaks anything. Each stroke costs strength, and there is not enough to brush
 * the whole square: a cleared cell shows how many find cells are around it (like the mine
 * game, but nothing explodes), so the clever digger brushes near the finds and shovels the
 * rest. The dig ends when every find is out (or broken), or the strength is gone.
 */
import { findShape, type FindId } from '@/game/finds';
import { randomInt, type Rng } from '@/game/rng';

export type DigTool = 'shovel' | 'brush' | 'lens';

export interface DigFind {
  id: FindId;
  cells: number[];
  broken: boolean;
}

export interface DigPuzzle {
  kind: 'dig';
  size: number;
  /** Earth left on each cell (0 = open). */
  layers: number[];
  /** A rock: only the shovel moves it, and nothing lies under it. */
  rock: boolean[];
  finds: DigFind[];
  tool: DigTool;
  strength: number;
  strengthMax: number;
  /** Looks with the magnifier left: it shows what lies under a cell, for free. */
  lens: number;
  /** The strong shovel moves a rock in one stroke (the plain one needs two). */
  strongShovel: boolean;
  /** Cells looked at with the magnifier. */
  peeked: number[];
  /** What the last stroke did, for the picture and the message. */
  last: { cell: number; what: 'dug' | 'broke' | 'hard' | 'peek' | 'out' } | null;
}

/** Board size and earth by difficulty: 1 near home, 3 far away. */
export const DIG_TIERS = {
  1: { size: 5, rocks: 0, deep: 2 },
  2: { size: 6, rocks: 3, deep: 3 },
  3: { size: 7, rocks: 5, deep: 3 },
} as const;
export type DigTier = keyof typeof DIG_TIERS;

/** Extra strength over the least the dig needs, so a few wrong strokes are fine. */
const SLACK = 1.3;

export const toolIndex = (size: number, tool: DigTool) =>
  size * size + (tool === 'shovel' ? 0 : tool === 'brush' ? 1 : 2);

/** Lays the finds into the square: each in a free place, turned at random. */
function layFinds(size: number, finds: readonly FindId[], rng: Rng): DigFind[] {
  const taken = new Set<number>();
  const out: DigFind[] = [];
  for (const id of finds) {
    const shape = findShape(id);
    for (let tries = 0; tries < 200; tries++) {
      const turned = rng.next() < 0.5;
      const cells = shape.map(([a, b]): [number, number] => (turned ? [b, a] : [a, b]));
      const w = Math.max(...cells.map((x) => x[0])) + 1;
      const h = Math.max(...cells.map((x) => x[1])) + 1;
      const c0 = randomInt(rng, size - w + 1);
      const r0 = randomInt(rng, size - h + 1);
      const at = cells.map(([c, r]) => (r0 + r) * size + c0 + c);
      if (at.some((i) => taken.has(i))) continue;
      for (const i of at) taken.add(i);
      out.push({ id, cells: at, broken: false });
      break;
    }
  }
  return out;
}

export function newDig(
  finds: readonly FindId[],
  tier: DigTier,
  rng: Rng,
  opts: { lens?: number; extra?: number; strongShovel?: boolean } = {},
): DigPuzzle {
  const { size, rocks, deep } = DIG_TIERS[tier];
  const n = size * size;
  const laid = layFinds(size, finds, rng);
  const findCell = new Set(laid.flatMap((f) => f.cells));
  const layers = Array.from({ length: n }, () => 1 + randomInt(rng, deep));
  const rock = Array.from({ length: n }, () => false);
  for (let k = 0, tries = 0; k < rocks && tries < 100; tries++) {
    const i = randomInt(rng, n);
    if (findCell.has(i) || rock[i]) continue;
    rock[i] = true;
    layers[i] = 2;
    k++;
  }
  // The least strength: brush every find cell, one shovel stroke per two layers elsewhere.
  let least = 0;
  let brushAll = 0;
  for (let i = 0; i < n; i++) {
    const l = layers[i] ?? 0;
    if (findCell.has(i)) least += l;
    else least += rock[i] ? (opts.strongShovel ? 1 : 2) : Math.ceil(l / 2);
    brushAll += rock[i] ? 1 : l;
  }
  const want = Math.ceil(least * SLACK) + 2 + (opts.extra ?? 0);
  // Never enough to brush the whole square: the numbers have to be used.
  const strength = Math.max(least + 1, Math.min(want, brushAll - 2));
  return {
    kind: 'dig',
    size,
    layers,
    rock,
    finds: laid,
    tool: 'brush',
    strength,
    strengthMax: strength,
    lens: opts.lens ?? 0,
    strongShovel: opts.strongShovel ?? false,
    peeked: [],
    last: null,
  };
}

const findAt = (p: DigPuzzle, cell: number) => p.finds.find((f) => f.cells.includes(cell));

/** A find is out when all its cells are open and it is whole. */
export const isOut = (p: DigPuzzle, f: DigFind) =>
  !f.broken && f.cells.every((i) => (p.layers[i] ?? 0) === 0);

/** How many find cells are next to an open cell (8 around); null while it is covered. */
export function cellNumber(p: DigPuzzle, cell: number): number | null {
  if ((p.layers[cell] ?? 0) > 0 || findAt(p, cell)) return null;
  const c = cell % p.size;
  const r = Math.floor(cell / p.size);
  let n = 0;
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const cc = c + dc;
      const rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= p.size || rr >= p.size) continue;
      if (findAt(p, rr * p.size + cc)) n++;
    }
  return n;
}

export const isDigOver = (p: DigPuzzle) =>
  p.strength <= 0 || p.finds.every((f) => f.broken || isOut(p, f));

/** A press: a tool button (after the cells) or a cell. Null when nothing happens. */
export function pressDig(p: DigPuzzle, index: number): DigPuzzle | null {
  if (isDigOver(p)) return null;
  const n = p.size * p.size;
  if (index >= n) {
    const tool: DigTool = index === n ? 'shovel' : index === n + 1 ? 'brush' : 'lens';
    if (tool === 'lens' && p.lens <= 0) return null;
    return tool === p.tool ? null : { ...p, tool };
  }
  const left = p.layers[index];
  if (left === undefined || left === 0) return null;
  if (p.tool === 'lens') {
    if (p.peeked.includes(index)) return null;
    return {
      ...p,
      lens: p.lens - 1,
      peeked: [...p.peeked, index],
      tool: p.lens - 1 > 0 ? 'lens' : 'brush',
      last: { cell: index, what: 'peek' },
    };
  }
  if (p.tool === 'brush' && p.rock[index]) return { ...p, last: { cell: index, what: 'hard' } };
  const take = p.tool === 'shovel' ? (p.rock[index] ? (p.strongShovel ? left : 1) : 2) : 1;
  const layers = p.layers.map((l, i) => (i === index ? Math.max(0, l - take) : l));
  const find = findAt(p, index);
  const reached = find !== undefined && (layers[index] ?? 0) === 0;
  const breaks = reached && p.tool === 'shovel' && !find.broken;
  const finds = breaks ? p.finds.map((f) => (f === find ? { ...f, broken: true } : f)) : p.finds;
  const next: DigPuzzle = {
    ...p,
    layers,
    finds,
    strength: p.strength - 1,
    last: { cell: index, what: breaks ? 'broke' : 'dug' },
  };
  if (!breaks && find && isOut(next, find)) next.last = { cell: index, what: 'out' };
  return next;
}

/** What the dig gave: whole finds out of the ground, broken ones, and ones left in it. */
export function digResult(p: DigPuzzle): { found: FindId[]; broken: FindId[]; left: FindId[] } {
  return {
    found: p.finds.filter((f) => isOut(p, f)).map((f) => f.id),
    broken: p.finds.filter((f) => f.broken).map((f) => f.id),
    left: p.finds.filter((f) => !f.broken && !isOut(p, f)).map((f) => f.id),
  };
}
