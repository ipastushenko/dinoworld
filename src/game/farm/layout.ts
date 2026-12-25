import { isPen, ITEM, type FarmKind } from '@/game/farm/catalog';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';
import type { TextKey } from '@/i18n/msg';

/** The farm is a grid of square cells; buildings snap to it. */
export const CELL = 2;
export const FENCE = 0.24;
export const GATE_WIDTH = 2.6;

/** Quarter turns. 0: a pen's gate looks to +z, 1: to +x, 2: to -z, 3: to -x. */
export type Rot = 0 | 1 | 2 | 3;

export interface FarmBuilding {
  id: number;
  kind: FarmKind;
  i: number;
  j: number;
  rot: Rot;
  /** Food in a pen's feeder, carrots on a garden bed, fish in a pond. */
  stock: number;
  /** Seconds collected towards the next carrot or fish. */
  timer: number;
}

export interface Cells {
  i0: number;
  j0: number;
  /** Exclusive. */
  i1: number;
  j1: number;
}

export interface Spot {
  i: number;
  j: number;
  kind: FarmKind;
  rot: Rot;
}

export const gridSize = (plot: FarmPlot) => Math.round((plot.half * 2) / CELL);

export function sizeOf(kind: FarmKind, rot: Rot): { w: number; d: number } {
  const { w, d } = ITEM[kind];
  return rot % 2 === 0 ? { w, d } : { w: d, d: w };
}

export function cellsOf(b: Spot): Cells {
  const { w, d } = sizeOf(b.kind, b.rot);
  return { i0: b.i, j0: b.j, i1: b.i + w, j1: b.j + d };
}

const overlap = (a: Cells, b: Cells) => a.i0 < b.i1 && b.i0 < a.i1 && a.j0 < b.j1 && b.j0 < a.j1;
const within = (inner: Cells, outer: Cells) =>
  inner.i0 >= outer.i0 && inner.i1 <= outer.i1 && inner.j0 >= outer.j0 && inner.j1 <= outer.j1;
const cellAt = (i: number, j: number): Cells => ({ i0: i, j0: j, i1: i + 1, j1: j + 1 });

/** Unit vector from a pen's middle towards its gate. */
export function gateDirection(rot: Rot): Vec2 {
  return [
    { x: 0, z: 1 },
    { x: 1, z: 0 },
    { x: 0, z: -1 },
    { x: -1, z: 0 },
  ][rot] as Vec2;
}

/**
 * Cells a pen needs to keep free: just inside the gate, the feeder next to it, and just
 * outside the gate (so the hero can always walk in).
 */
export function gateCells(b: Spot): { inside: Cells; feeder: Cells; outside: Cells } {
  const c = cellsOf(b);
  const mi = Math.floor((c.i0 + c.i1) / 2);
  const mj = Math.floor((c.j0 + c.j1) / 2);
  switch (b.rot) {
    case 0:
      return {
        inside: cellAt(mi, c.j1 - 1),
        feeder: cellAt(mi - 1, c.j1 - 1),
        outside: cellAt(mi, c.j1),
      };
    case 1:
      return {
        inside: cellAt(c.i1 - 1, mj),
        feeder: cellAt(c.i1 - 1, mj + 1),
        outside: cellAt(c.i1, mj),
      };
    case 2:
      return {
        inside: cellAt(mi, c.j0),
        feeder: cellAt(mi + 1, c.j0),
        outside: cellAt(mi, c.j0 - 1),
      };
    case 3:
      return {
        inside: cellAt(c.i0, mj),
        feeder: cellAt(c.i0, mj - 1),
        outside: cellAt(c.i0 - 1, mj),
      };
  }
}

export type Problem = 'outside' | 'blocked' | 'gate' | 'hero' | 'way';

export const PROBLEM_KEY = {
  outside: 'problem.outside',
  blocked: 'problem.blocked',
  gate: 'problem.gate',
  hero: 'problem.hero',
  way: 'problem.way',
} as const satisfies Record<Problem, TextKey>;

/** Why a building cannot stand here, or null if it can. */
export function placementProblem(
  plot: FarmPlot,
  buildings: readonly FarmBuilding[],
  spot: Spot,
  hero?: Vec2,
): Problem | null {
  const n = gridSize(plot);
  const c = cellsOf(spot);
  if (c.i0 < 0 || c.j0 < 0 || c.i1 > n || c.j1 > n) return 'outside';
  const item = ITEM[spot.kind];
  const pen = isPen(spot.kind);
  for (const b of buildings) {
    const bc = cellsOf(b);
    if (isPen(b.kind)) {
      const g = gateCells(b);
      if (pen) {
        if (overlap(c, bc)) return 'blocked';
        if (overlap(c, g.outside)) return 'gate';
      } else if (overlap(c, bc)) {
        // Water and toys may stand inside a pen, away from its gate and feeder.
        if (!item.inPen || !within(c, bc)) return 'blocked';
        if (overlap(c, g.inside) || overlap(c, g.feeder)) return 'gate';
      } else if (item.solid && overlap(c, g.outside)) return 'gate';
    } else if (overlap(c, bc)) return 'blocked';
  }
  if (pen) {
    const g = gateCells(spot);
    for (const b of buildings) {
      if (!isPen(b.kind) && ITEM[b.kind].solid && overlap(g.outside, cellsOf(b))) return 'gate';
    }
  }
  if (hero && item.solid) {
    const r = worldRect(plot, spot);
    const m = 0.6;
    if (hero.x > r.minX - m && hero.x < r.maxX + m && hero.z > r.minZ - m && hero.z < r.maxZ + m) {
      // Inside a pen is fine as long as the hero is not on the fence.
      const inner = { minX: r.minX + m, maxX: r.maxX - m, minZ: r.minZ + m, maxZ: r.maxZ - m };
      const insidePen =
        pen &&
        hero.x > inner.minX &&
        hero.x < inner.maxX &&
        hero.z > inner.minZ &&
        hero.z < inner.maxZ;
      if (!insidePen) return 'hero';
    }
  }
  if (cutsOffWay(plot, buildings, spot, hero)) return 'way';
  return null;
}

export function worldRect(plot: FarmPlot, b: Spot): Rect {
  const c = cellsOf(b);
  return {
    minX: plot.rect.minX + c.i0 * CELL,
    maxX: plot.rect.minX + c.i1 * CELL,
    minZ: plot.rect.minZ + c.j0 * CELL,
    maxZ: plot.rect.minZ + c.j1 * CELL,
  };
}

export function centerOf(plot: FarmPlot, b: Spot): Vec2 {
  const r = worldRect(plot, b);
  return { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 };
}

export const cellCenter = (plot: FarmPlot, c: Cells): Vec2 => ({
  x: plot.rect.minX + ((c.i0 + c.i1) / 2) * CELL,
  z: plot.rect.minZ + ((c.j0 + c.j1) / 2) * CELL,
});

/** The middle of a pen's gate, on the fence line. */
export function gatePoint(plot: FarmPlot, b: Spot): Vec2 {
  const r = worldRect(plot, b);
  const g = gateDirection(b.rot);
  const mid = cellCenter(plot, gateCells(b).inside);
  return g.x !== 0
    ? { x: g.x > 0 ? r.maxX : r.minX, z: mid.z }
    : { x: mid.x, z: g.z > 0 ? r.maxZ : r.minZ };
}

/** Fence pieces of a pen, leaving a gap for the gate. */
function fence(plot: FarmPlot, b: Spot): Rect[] {
  const r = worldRect(plot, b);
  const gate = gatePoint(plot, b);
  const g = gateDirection(b.rot);
  const t = FENCE / 2;
  const half = GATE_WIDTH / 2;
  const sides: { rect: Rect; gate: boolean; alongX: boolean }[] = [
    {
      rect: { minX: r.minX, maxX: r.maxX, minZ: r.maxZ - t, maxZ: r.maxZ + t },
      gate: g.z > 0,
      alongX: true,
    },
    {
      rect: { minX: r.minX, maxX: r.maxX, minZ: r.minZ - t, maxZ: r.minZ + t },
      gate: g.z < 0,
      alongX: true,
    },
    {
      rect: { minX: r.maxX - t, maxX: r.maxX + t, minZ: r.minZ, maxZ: r.maxZ },
      gate: g.x > 0,
      alongX: false,
    },
    {
      rect: { minX: r.minX - t, maxX: r.minX + t, minZ: r.minZ, maxZ: r.maxZ },
      gate: g.x < 0,
      alongX: false,
    },
  ];
  const out: Rect[] = [];
  for (const s of sides) {
    if (!s.gate) {
      out.push(s.rect);
    } else if (s.alongX) {
      out.push({ ...s.rect, maxX: gate.x - half }, { ...s.rect, minX: gate.x + half });
    } else {
      out.push({ ...s.rect, maxZ: gate.z - half }, { ...s.rect, minZ: gate.z + half });
    }
  }
  return out;
}

/** Fence pieces, for drawing: each with its two ends. */
export function fenceRects(plot: FarmPlot, b: Spot): Rect[] {
  return fence(plot, b);
}

/** What the hero bumps into. */
export function solidRects(plot: FarmPlot, b: Spot): Rect[] {
  const item = ITEM[b.kind];
  if (isPen(b.kind)) return fence(plot, b);
  if (!item.solid) return [];
  const r = worldRect(plot, b);
  const inset = b.kind === 'tree' ? 0.65 : b.kind === 'lantern' ? 0.8 : 0.2;
  return [
    { minX: r.minX + inset, maxX: r.maxX - inset, minZ: r.minZ + inset, maxZ: r.maxZ - inset },
  ];
}

/** The cell grid position for a building held in front of the hero. */
export function spotAhead(
  plot: FarmPlot,
  kind: FarmKind,
  rot: Rot,
  hero: Vec2 & { angle: number },
): Spot {
  const { w, d } = sizeOf(kind, rot);
  // Far enough that the hero stands clear of it in any direction (not "step back").
  const s = Math.abs(Math.sin(hero.angle));
  const c = Math.abs(Math.cos(hero.angle));
  const hw = (w * CELL) / 2;
  const hd = (d * CELL) / 2;
  const edge = Math.min(s > 0.01 ? hw / s : Infinity, c > 0.01 ? hd / c : Infinity);
  const reach = edge + 1.9;
  const cx = hero.x + Math.sin(hero.angle) * reach;
  const cz = hero.z + Math.cos(hero.angle) * reach;
  return {
    kind,
    rot,
    i: Math.round((cx - plot.rect.minX) / CELL - w / 2),
    j: Math.round((cz - plot.rect.minZ) / CELL - d / 2),
  };
}

/** The building right in front of the hero (things inside a pen come before the pen). */
export function buildingAhead(
  plot: FarmPlot,
  buildings: readonly FarmBuilding[],
  hero: Vec2 & { angle: number },
): FarmBuilding | null {
  for (const reach of [1.6, 2.6, 3.6]) {
    const p = {
      x: hero.x + Math.sin(hero.angle) * reach,
      z: hero.z + Math.cos(hero.angle) * reach,
    };
    const hits = buildings.filter((b) => {
      const r = worldRect(plot, b);
      return p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ;
    });
    const best = hits.find((b) => !isPen(b.kind)) ?? hits[0];
    if (best) return best;
  }
  return null;
}

/** Distance in cells between two footprints (0 when they touch or overlap). */
export function cellGap(a: Spot, b: Spot): number {
  const ca = cellsOf(a);
  const cb = cellsOf(b);
  const di = Math.max(0, ca.i0 - cb.i1, cb.i0 - ca.i1);
  const dj = Math.max(0, ca.j0 - cb.j1, cb.j0 - ca.j1);
  return Math.max(di, dj);
}

export const isInside = (inner: Spot, pen: Spot) => within(cellsOf(inner), cellsOf(pen));

const inCells = (c: Cells, i: number, j: number) => i >= c.i0 && i < c.i1 && j >= c.j0 && j < c.j1;

/**
 * Which farm cells the hero can reach walking in from outside the farm. Solid buildings fill
 * their cells; a pen's fence can be crossed only at its gate. The farm itself is open on
 * every side. Returns a check for one cell (cells outside the grid always count as reached).
 */
export function reachableCells(
  plot: FarmPlot,
  buildings: readonly Spot[],
): (i: number, j: number) => boolean {
  const n = gridSize(plot);
  const pens = buildings
    .filter((b) => isPen(b.kind))
    .map((b) => ({ c: cellsOf(b), g: gateCells(b) }));
  const solid = new Uint8Array(n * n);
  for (const b of buildings) {
    if (isPen(b.kind) || !ITEM[b.kind].solid) continue;
    const c = cellsOf(b);
    for (let i = Math.max(0, c.i0); i < Math.min(n, c.i1); i++)
      for (let j = Math.max(0, c.j0); j < Math.min(n, c.j1); j++) solid[i * n + j] = 1;
  }
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n;
  // Crossing from one cell to the next goes through a fence unless it is a pen's gate.
  const fenced = (a: [number, number], b: [number, number]) =>
    pens.some(({ c, g }) => {
      const ina = inCells(c, a[0], a[1]);
      if (ina === inCells(c, b[0], b[1])) return false;
      const [inner, outer] = ina ? [a, b] : [b, a];
      return !(inCells(g.inside, inner[0], inner[1]) && inCells(g.outside, outer[0], outer[1]));
    });
  const seen = new Uint8Array(n * n);
  const queue: [number, number][] = [];
  // Every cell along the edge can be entered from the open ground around the farm.
  for (let k = 0; k < n; k++) {
    for (const [i, j, oi, oj] of [
      [k, 0, k, -1],
      [k, n - 1, k, n],
      [0, k, -1, k],
      [n - 1, k, n, k],
    ] as const) {
      if (solid[i * n + j] || seen[i * n + j] || fenced([oi, oj], [i, j])) continue;
      seen[i * n + j] = 1;
      queue.push([i, j]);
    }
  }
  // (for-of also visits the cells pushed while it runs)
  for (const [i, j] of queue) {
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const ni = i + di;
      const nj = j + dj;
      if (!inside(ni, nj) || seen[ni * n + nj] || solid[ni * n + nj]) continue;
      if (fenced([i, j], [ni, nj])) continue;
      seen[ni * n + nj] = 1;
      queue.push([ni, nj]);
    }
  }
  return (i, j) => !inside(i, j) || seen[i * n + j] === 1;
}

/** The grid cell under a point of the farm (may be outside the grid). */
export function cellAtPoint(plot: FarmPlot, p: Vec2): { i: number; j: number } {
  return {
    i: Math.floor((p.x - plot.rect.minX) / CELL),
    j: Math.floor((p.z - plot.rect.minZ) / CELL),
  };
}

/**
 * Would this building cut off a pen's gate or the hero from the way out? (Each pen's gate
 * must stay reachable from outside the farm, and so must the hero.)
 */
export function cutsOffWay(
  plot: FarmPlot,
  buildings: readonly Spot[],
  spot: Spot,
  hero?: Vec2,
): boolean {
  if (!isPen(spot.kind) && !ITEM[spot.kind].solid) return false;
  const all = [...buildings, spot];
  const reached = reachableCells(plot, all);
  for (const b of all) {
    if (!isPen(b.kind)) continue;
    const o = gateCells(b).outside;
    if (!reached(o.i0, o.j0)) return true;
  }
  if (hero) {
    const h = cellAtPoint(plot, hero);
    // Standing inside the new pen is fine: its gate is checked above.
    if (!inCells(cellsOf(spot), h.i, h.j) && !reached(h.i, h.j)) return true;
  }
  return false;
}

/** A quarter turn of a thing inside a square pen of `size` cells (gate +z turns to +x). */
function turnInside(b: FarmBuilding, size: number): FarmBuilding {
  const { w } = sizeOf(b.kind, b.rot);
  return { ...b, i: b.j, j: size - (b.i + w), rot: ((b.rot + 1) % 4) as Rot };
}

/**
 * A building put down at `spot`, and what moves along with it: water and toys inside a pen
 * keep their places in it (turned with it). `rest` is every other building.
 */
export function movedTogether(
  buildings: readonly FarmBuilding[],
  carry: FarmBuilding,
  spot: Spot,
): { moved: FarmBuilding[]; rest: FarmBuilding[] } {
  const inside = isPen(carry.kind)
    ? buildings.filter((b) => b.id !== carry.id && !isPen(b.kind) && isInside(b, carry))
    : [];
  const size = ITEM[carry.kind].w;
  const turns = (spot.rot - carry.rot + 4) % 4;
  const contents = inside.map((b) => {
    let local: FarmBuilding = { ...b, i: b.i - carry.i, j: b.j - carry.j };
    for (let k = 0; k < turns; k++) local = turnInside(local, size);
    return { ...local, i: local.i + spot.i, j: local.j + spot.j };
  });
  const moved = [{ ...carry, i: spot.i, j: spot.j, rot: spot.rot }, ...contents];
  const ids = new Set(moved.map((b) => b.id));
  return { moved, rest: buildings.filter((b) => !ids.has(b.id)) };
}

/** The farm board: just outside the farm, beside the entrance sign. */
export function boardPoint(plot: FarmPlot): Vec2 {
  const { entrance } = plot;
  const out = { x: Math.sign(entrance.x - plot.x), z: Math.sign(entrance.z - plot.z) };
  const alongX = out.x === 0;
  return {
    x: entrance.x + out.x * 1.5 + (alongX ? 5 : 0),
    z: entrance.z + out.z * 1.5 + (alongX ? 0 : 5),
  };
}

const roomCache = new WeakMap<readonly FarmBuilding[], Map<string, boolean>>();

/** Whether a building of this kind fits anywhere on the farm as it is now. */
export function hasRoomFor(
  plot: FarmPlot,
  buildings: readonly FarmBuilding[],
  kind: FarmKind,
): boolean {
  const key = `${kind}/${plot.half}`;
  let byKind = roomCache.get(buildings);
  if (!byKind) {
    byKind = new Map();
    roomCache.set(buildings, byKind);
  }
  const known = byKind.get(key);
  if (known !== undefined) return known;
  const n = gridSize(plot);
  let room = false;
  search: for (const rot of [0, 1, 2, 3] as Rot[]) {
    const { w, d } = sizeOf(kind, rot);
    for (let i = 0; i + w <= n; i++) {
      for (let j = 0; j + d <= n; j++) {
        if (!placementProblem(plot, buildings, { kind, rot, i, j })) {
          room = true;
          break search;
        }
      }
    }
  }
  byKind.set(key, room);
  return room;
}
