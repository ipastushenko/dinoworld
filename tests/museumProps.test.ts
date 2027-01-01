import { describe, expect, it } from 'vitest';

import { propsOf, propSolids } from '@/components/three/museum/rooms/props';
import { onFloor, pushOut, solidsOf } from '@/components/three/museumWalk';
import { HALLS } from '@/game/museum';
import { museumPlan, PASSAGE } from '@/game/museumLayout';

const plan = museumPlan();
const open = [...HALLS];
const solids = solidsOf(plan, true, propSolids(plan.rooms));

type RoomT = (typeof plan.rooms)[number];
type SolidsT = NonNullable<(typeof solids)[keyof typeof solids]>;

/** The exhibits that cannot be walked up to from the way in (none, all being well). */
function reachable(r: RoomT, s: SolidsT | undefined): string[] {
  const step = 0.3;
  const fl = r.floor;
  const [minX, maxX, minZ, maxZ] =
    fl.kind === 'disc'
      ? [fl.x - fl.r, fl.x + fl.r, fl.z - fl.r, fl.z + fl.r]
      : [fl.x - fl.hx, fl.x + fl.hx, fl.z - fl.hz, fl.z + fl.hz];
  const nx = Math.ceil((maxX - minX) / step) + 1;
  const nz = Math.ceil((maxZ - minZ) / step);
  const free = (i: number, j: number) => {
    const p = { x: minX + i * step, z: minZ + j * step };
    if (!onFloor(plan, open, r.id, p, 0.45)) return false;
    const q = pushOut(p, s);
    return Math.hypot(q.x - p.x, q.z - p.z) < 1e-6;
  };
  const si = Math.round((0 - minX) / step);
  const sj = Math.round((PASSAGE + 2 - minZ) / step);
  if (!free(si, sj)) return ['the way in'];
  const seen = new Set<number>([sj * nx + si]);
  const reached: { x: number; z: number }[] = [];
  const queue: [number, number][] = [[si, sj]];
  while (queue.length) {
    const [i, j] = queue.pop() ?? [0, 0];
    reached.push({ x: minX + i * step, z: minZ + j * step });
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b > nz || seen.has(b * nx + a)) continue;
      seen.add(b * nx + a);
      if (free(a, b)) queue.push([a, b]);
    }
  }
  return r.pedestals
    .filter(
      (p) =>
        !reached.some(
          (q) => Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(p.len, p.wide) / 2 + 1.6,
        ),
    )
    .map((p) => p.species);
}

describe('the themed halls: palms, trees, boulders and bushes', () => {
  it('some halls have them, and they stand on the floor', () => {
    const rooms = plan.rooms.filter((r) => propsOf(r).length > 0);
    expect(rooms.map((r) => r.id)).toEqual(
      expect.arrayContaining(['longnecks', 'horned', 'duckbills', 'small']),
    );
    for (const r of rooms)
      for (const p of propsOf(r)) expect(onFloor(plan, open, r.id, p, 0.2)).toBe(true);
  });

  it('every exhibit can still be walked up to from the way in', () => {
    for (const r of plan.rooms) expect(reachable(r, solids[r.id]), r.id).toEqual([]);
  });
});

describe('the figures of finished skeletons', () => {
  it('most exhibits get one, and with all of them standing every exhibit is still reached', async () => {
    const { figureSpots, figureSolids } = await import('@/components/three/museum/figures');
    let all = 0;
    let got = 0;
    for (const r of plan.rooms) {
      const spots = figureSpots(r, solids[r.id]);
      all += r.pedestals.length;
      got += spots.size;
      for (const f of spots.values()) {
        expect(f.scale).toBeGreaterThanOrEqual(0.5);
        expect(onFloor(plan, open, r.id, f, 0.2)).toBe(true);
      }
      const more = figureSolids(spots.values());
      const s = solids[r.id] ?? { boxes: [], discs: [] };
      const withFigures = { boxes: [...s.boxes, ...more.boxes], discs: s.discs };
      expect(reachable(r, withFigures), r.id).toEqual([]);
    }
    expect(got / all).toBeGreaterThan(0.85);
  });
});
