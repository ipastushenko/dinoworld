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

/** How far a point is from a solid box (0 inside). */
function fromBox(p: { x: number; z: number }, b: SolidsT['boxes'][number]) {
  const dx = p.x - b.x;
  const dz = p.z - b.z;
  const c = Math.cos(b.a);
  const sn = Math.sin(b.a);
  const lx = dx * c - dz * sn;
  const lz = dx * sn + dz * c;
  return Math.hypot(Math.max(0, Math.abs(lx) - b.hx), Math.max(0, Math.abs(lz) - b.hz));
}

/**
 * The exhibits that cannot be walked up to from the way in (none, all being well); with
 * `wide`, by someone that wide round (ways at least twice that).
 */
function reachable(r: RoomT, s: SolidsT | undefined, wide = 0): string[] {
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
    if (!onFloor(plan, open, r.id, p, Math.max(0.45, wide))) return false;
    if (wide) {
      if (s?.boxes.some((b) => fromBox(p, b) < wide)) return false;
      if (s?.discs.some((d) => Math.hypot(p.x - d.x, p.z - d.z) < d.r + wide)) return false;
    }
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
          (q) => Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(p.len, p.wide) / 2 + 1.6 + wide,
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
  it('every exhibit has its podium, clear of everything else and on the floor', async () => {
    const { figureSpots, podiumBox } = await import('@/components/three/museum/figures');
    const props = propSolids(plan.rooms);
    for (const r of plan.rooms) {
      const spots = figureSpots(r);
      expect(spots.size, r.id).toBe(r.pedestals.length);
      const others = [
        ...r.pedestals.map((p) => ({
          x: p.x,
          z: p.z,
          hx: p.len / 2 + 0.2,
          hz: p.wide / 2 + 0.2,
          a: p.angle,
        })),
        ...r.showcases.map((c) => ({ x: c.x, z: c.z, hx: 0.9, hz: 0.6, a: c.angle })),
        ...(props[r.id]?.boxes ?? []),
      ];
      const discs = props[r.id]?.discs ?? [];
      for (const p of r.pedestals) {
        const b = podiumBox(p.figure, p.angle);
        const c = Math.cos(b.a);
        const sn = Math.sin(b.a);
        for (let lx = -b.hx; lx <= b.hx + 1e-6; lx += b.hx / 4)
          for (let lz = -b.hz; lz <= b.hz + 1e-6; lz += b.hz / 2) {
            const q = { x: b.x + lx * c + lz * sn, z: b.z - lx * sn + lz * c };
            expect(onFloor(plan, open, r.id, q, 0.2), `${p.species} on the floor`).toBe(true);
            expect(
              others.some((o) => fromBox(q, o) < 0.05),
              `${p.species}'s podium clear`,
            ).toBe(false);
            expect(discs.some((d) => Math.hypot(q.x - d.x, q.z - d.z) < d.r)).toBe(false);
          }
      }
    }
  });

  it('with every figure standing, each exhibit is reached by a wide way (2 m)', () => {
    for (const r of plan.rooms) expect(reachable(r, solids[r.id], 1), r.id).toEqual([]);
  });
});
