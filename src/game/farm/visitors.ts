import { isPen, ITEM } from '@/game/farm/catalog';
import {
  cellCenter,
  cellsOf,
  CELL,
  gateCells,
  gridSize,
  type Cells,
  type FarmBuilding,
} from '@/game/farm/layout';
import type { Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';

/** Walking on grass costs this much more than walking on a path. */
export const GRASS_COST = 3;

export interface RoutePoint extends Vec2 {
  /** A place to stop and look: the ticket booth or a pen. */
  stop: { kind: 'kassa' } | { kind: 'pen'; id: number } | null;
}

type Cell = [number, number];

/** The farm grid: which cells are walls and which are paths. */
function grid(plot: FarmPlot, buildings: readonly FarmBuilding[]) {
  const n = gridSize(plot);
  const blocked = new Uint8Array(n * n);
  const path = new Uint8Array(n * n);
  for (const b of buildings) {
    const c = cellsOf(b);
    const wall = isPen(b.kind) || ITEM[b.kind].solid;
    for (let i = c.i0; i < c.i1; i++)
      for (let j = c.j0; j < c.j1; j++) {
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        if (wall) blocked[i * n + j] = 1;
        if (b.kind === 'path') path[i * n + j] = 1;
      }
  }
  return { n, blocked, path };
}

/** Cheapest way between two cells (paths are cheap, grass dearer); null if there is none. */
function findWay(g: ReturnType<typeof grid>, from: Cell, to: Cell): Cell[] | null {
  const { n, blocked, path } = g;
  const key = (i: number, j: number) => i * n + j;
  const cost = new Float64Array(n * n).fill(Infinity);
  const prev = new Int32Array(n * n).fill(-1);
  const start = key(...from);
  const goal = key(...to);
  cost[start] = 0;
  const open: number[] = [start];
  while (open.length > 0) {
    // The grid is small (≤ 600 cells): a plain search for the cheapest is fast enough.
    let best = 0;
    for (let k = 1; k < open.length; k++) {
      const a = open[k] ?? 0;
      const b = open[best] ?? 0;
      if ((cost[a] ?? 0) < (cost[b] ?? 0)) best = k;
    }
    const cur = open.splice(best, 1)[0] ?? start;
    if (cur === goal) break;
    const ci = Math.floor(cur / n);
    const cj = cur % n;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const i = ci + di;
      const j = cj + dj;
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const k = key(i, j);
      if (blocked[k] && k !== goal) continue;
      const step = path[k] ? 1 : GRASS_COST;
      const c = (cost[cur] ?? 0) + step;
      if (c < (cost[k] ?? Infinity)) {
        if (cost[k] === Infinity) open.push(k);
        cost[k] = c;
        prev[k] = cur;
      }
    }
  }
  if (cost[goal] === Infinity) return null;
  const way: Cell[] = [];
  for (let k = goal; k !== -1; k = prev[k] ?? -1) way.unshift([Math.floor(k / n), k % n]);
  return way;
}

const asCell = (c: Cells): Cell => [c.i0, c.j0];

function cellOf(plot: FarmPlot, p: Vec2, n: number): Cell {
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
  return [
    clamp(Math.floor((p.x - plot.rect.minX) / CELL)),
    clamp(Math.floor((p.z - plot.rect.minZ) / CELL)),
  ];
}

/**
 * A visitor's walk: from the farm entrance to the ticket booth, past every pen's gate, and
 * back out. Returns an empty route when there is no ticket booth.
 */
export function visitorRoute(plot: FarmPlot, buildings: readonly FarmBuilding[]): RoutePoint[] {
  const kassa = buildings.find((b) => b.kind === 'kassa');
  if (!kassa) return [];
  const g = grid(plot, buildings);
  const gate = cellOf(plot, plot.entrance, g.n);
  if (g.blocked[gate[0] * g.n + gate[1]]) return [];
  const targets: { cell: Cell; stop: RoutePoint['stop'] }[] = [
    { cell: asCell(gateCells(kassa).outside), stop: { kind: 'kassa' } },
    ...buildings
      .filter((b) => isPen(b.kind))
      .map((b) => ({
        cell: asCell(gateCells(b).outside),
        stop: { kind: 'pen' as const, id: b.id },
      })),
    { cell: gate, stop: null },
  ];
  const route: RoutePoint[] = [{ ...plot.entrance, stop: null }];
  let at = gate;
  for (const t of targets) {
    const [ti, tj] = t.cell;
    if (ti < 0 || tj < 0 || ti >= g.n || tj >= g.n || g.blocked[ti * g.n + tj]) continue;
    const way = findWay(g, at, t.cell);
    if (!way) continue;
    way.forEach(([i, j], k) => {
      const c = cellCenter(plot, { i0: i, j0: j, i1: i + 1, j1: j + 1 });
      route.push({ ...c, stop: k === way.length - 1 ? t.stop : null });
    });
    at = t.cell;
  }
  route.push({ ...plot.entrance, stop: null });
  return route;
}
