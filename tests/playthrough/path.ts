import { dist, type Circle, type Rect, type Vec2 } from '@/game/world3d/geometry';
import { hillMiddle, MINE_HILL, mineAllows, mineRect } from '@/game/world3d/mines';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { HERO_RADIUS } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

/** Grid cell for path finding, in metres. */
const CELL = 0.5;
/** The robot plans at most this far ahead; longer trips go leg by leg. */
const LEG = 60;
const MARGIN = 14;
const PAD = HERO_RADIUS + 0.03;

/**
 * A walkable way from `from` to `to` (A* on a grid): around trees, rocks, walls, fences.
 * Deep water may be crossed but costs more (swimming is slow). Returns the points to walk
 * through, or a straight line when no way is found.
 */
/** Whether the last search found no way at all (the hero is walled in). */
export const pathState = { failed: false };

export interface PathDebug {
  w: number;
  h: number;
  minX: number;
  minZ: number;
  cost: Float32Array;
  best: Float64Array;
  start: number;
}

export function findPath(
  world: World,
  from: Vec2,
  to: Vec2,
  extra: readonly Rect[],
  debug?: (d: PathDebug) => void,
): Vec2[] {
  // Most ways are close to the straight line; a maze of pens may need a wider look.
  const found =
    search(world, from, to, extra, MARGIN, debug) ?? search(world, from, to, extra, 45, debug);
  pathState.failed = found === null;
  return found ?? [to];
}

function search(
  world: World,
  from: Vec2,
  to: Vec2,
  extra: readonly Rect[],
  margin: number,
  debug?: (d: PathDebug) => void,
): Vec2[] | null {
  const full = Math.hypot(to.x - from.x, to.z - from.z);
  // A long trip: plan the first leg only, towards the goal.
  const goal =
    full > LEG
      ? { x: from.x + ((to.x - from.x) * LEG) / full, z: from.z + ((to.z - from.z) * LEG) / full }
      : to;
  const minX = Math.min(from.x, goal.x) - margin;
  const minZ = Math.min(from.z, goal.z) - margin;
  const w = Math.ceil((Math.max(from.x, goal.x) + margin - minX) / CELL);
  const h = Math.ceil((Math.max(from.z, goal.z) + margin - minZ) / CELL);
  const centre = { x: (from.x + goal.x) / 2, z: (from.z + goal.z) / 2 };
  const reach = Math.hypot(w, h) * CELL * 0.5 + 2;
  const solids = world.solidsNear(centre, reach);
  const circles: Circle[] = solids.circles;
  const rects: Rect[] = [
    ...solids.rects,
    ...extra.filter(
      (r) => r.maxX > minX && r.minX < minX + w * CELL && r.maxZ > minZ && r.minZ < minZ + h * CELL,
    ),
  ];
  const at = (i: number, j: number) => ({ x: minX + (i + 0.5) * CELL, z: minZ + (j + 0.5) * CELL });
  const cost = new Float32Array(w * h).fill(1);
  // Water first (slow), then every solid thing painted onto the grid.
  for (let jj = 0; jj < h; jj += 2)
    for (let ii = 0; ii < w; ii += 2) {
      const p = at(ii, jj);
      if (world.height(p.x, p.z) >= WATER_LEVEL - 0.6) continue;
      for (const [di, dj] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const)
        if (ii + di < w && jj + dj < h) cost[(jj + dj) * w + ii + di] = 4;
    }
  const paint = (x0: number, z0: number, x1: number, z1: number, inside: (p: Vec2) => boolean) => {
    const i0 = Math.max(0, Math.floor((x0 - minX) / CELL));
    const i1 = Math.min(w - 1, Math.floor((x1 - minX) / CELL));
    const j0 = Math.max(0, Math.floor((z0 - minZ) / CELL));
    const j1 = Math.min(h - 1, Math.floor((z1 - minZ) / CELL));
    for (let jj = j0; jj <= j1; jj++)
      for (let ii = i0; ii <= i1; ii++) if (inside(at(ii, jj))) cost[jj * w + ii] = Infinity;
  };
  for (const c of circles) {
    const r = c.r + PAD;
    paint(c.x - r, c.z - r, c.x + r, c.z + r, (p) => Math.hypot(p.x - c.x, p.z - c.z) < r);
  }
  for (const r of rects)
    paint(
      r.minX - PAD,
      r.minZ - PAD,
      r.maxX + PAD,
      r.maxZ + PAD,
      (p) => p.x > r.minX - PAD && p.x < r.maxX + PAD && p.z > r.minZ - PAD && p.z < r.maxZ + PAD,
    );
  // A mine's hill is rock but for its tunnel (and the cart in its hall).
  const mines = world.mines.filter((m) => dist(hillMiddle(m), centre) < reach + MINE_HILL.r + 2);
  for (const m of mines) {
    const r = mineRect(m);
    paint(r.minX, r.minZ, r.maxX, r.maxZ, (p) => !mineAllows(m, p, PAD));
  }
  const cellOf = (p: Vec2) => ({
    i: Math.max(0, Math.min(w - 1, Math.floor((p.x - minX) / CELL))),
    j: Math.max(0, Math.min(h - 1, Math.floor((p.z - minZ) / CELL))),
  });
  const s = cellOf(from);
  const g = cellOf(goal);
  const start = s.j * w + s.i;
  const end = g.j * w + g.i;
  // The goal itself may be inside something (a box on a shelf, a pen's gate): allow it.
  cost[end] = 1;
  // The hero may stand right against a wall: near the hero, only the solid thing itself
  // blocks (not the margin around it), so the hero can always step away. A thin wall or
  // fence is made at least a cell thick across, or it could slip between two cell centres.
  const across = (size: number) => Math.max(0.1, (CELL - size) / 2 + 0.1);
  const solidAt = (p: Vec2) =>
    mines.some((m) => !mineAllows(m, p, 0.1)) ||
    circles.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.1) ||
    rects.some((r) => {
      const ex = across(r.maxX - r.minX);
      const ez = across(r.maxZ - r.minZ);
      return p.x > r.minX - ex && p.x < r.maxX + ex && p.z > r.minZ - ez && p.z < r.maxZ + ez;
    });
  for (let dj = -3; dj <= 3; dj++)
    for (let di = -3; di <= 3; di++) {
      const i = s.i + di;
      const j = s.j + dj;
      if (i < 0 || j < 0 || i >= w || j >= h) continue;
      const p = at(i, j);
      if (Math.hypot(p.x - from.x, p.z - from.z) < 1.3 && !solidAt(p)) cost[j * w + i] = 1;
    }
  cost[start] = 1;
  const best = new Float64Array(w * h).fill(Infinity);
  const done = new Uint8Array(w * h);
  const prev = new Int32Array(w * h).fill(-1);
  const open = new MinHeap();
  best[start] = 0;
  const hdist = (k: number) => Math.hypot((k % w) - g.i, Math.floor(k / w) - g.j);
  open.push(start, hdist(start));
  const steps = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ] as const;
  let found = false;
  // If the goal cannot be reached, walk to the reachable cell closest to it.
  let closest = start;
  let closestH = hdist(start);
  while (open.size > 0) {
    const k = open.pop();
    if (done[k]) continue;
    done[k] = 1;
    if (k === end) {
      found = true;
      break;
    }
    const hk = hdist(k);
    if (hk < closestH) {
      closestH = hk;
      closest = k;
    }
    const i = k % w;
    const j = Math.floor(k / w);
    for (const [di, dj, len] of steps) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const n = nj * w + ni;
      const c = cost[n] ?? Infinity;
      if (c === Infinity) continue;
      // No cutting corners between two blocked cells.
      if (di !== 0 && dj !== 0) {
        if ((cost[j * w + ni] ?? Infinity) === Infinity) continue;
        if ((cost[nj * w + i] ?? Infinity) === Infinity) continue;
      }
      const d = (best[k] ?? 0) + len * c;
      if (d < (best[n] ?? Infinity)) {
        best[n] = d;
        prev[n] = k;
        open.push(n, d + hdist(n));
      }
    }
  }
  debug?.({ w, h, minX, minZ, cost, best, start });
  if (!found && (margin === MARGIN || closest === start)) return null;
  const cells: number[] = [];
  for (let k = found ? end : closest; k !== -1; k = prev[k] ?? -1) cells.unshift(k);
  // Keep every third point: enough to steer by.
  const points = cells
    .filter((_, n) => n % 3 === 0 || n === cells.length - 1)
    .map((k) => at(k % w, Math.floor(k / w)));
  points.shift();
  if (found && full <= LEG) points[points.length - 1] = to;
  return points.length > 0 ? points : [to];
}

/** A small binary heap of grid cells by priority. */
class MinHeap {
  private keys: number[] = [];
  private prio: number[] = [];

  get size() {
    return this.keys.length;
  }

  push(key: number, p: number) {
    this.keys.push(key);
    this.prio.push(p);
    let i = this.keys.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if ((this.prio[up] ?? 0) <= p) break;
      this.swap(i, up);
      i = up;
    }
  }

  pop(): number {
    const top = this.keys[0] ?? -1;
    const lastKey = this.keys.pop() ?? -1;
    const lastPrio = this.prio.pop() ?? 0;
    if (this.keys.length > 0) {
      this.keys[0] = lastKey;
      this.prio[0] = lastPrio;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.keys.length && (this.prio[l] ?? 0) < (this.prio[m] ?? 0)) m = l;
        if (r < this.keys.length && (this.prio[r] ?? 0) < (this.prio[m] ?? 0)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number) {
    [this.keys[a], this.keys[b]] = [this.keys[b] ?? 0, this.keys[a] ?? 0];
    [this.prio[a], this.prio[b]] = [this.prio[b] ?? 0, this.prio[a] ?? 0];
  }
}
