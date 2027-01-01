import { describe, expect, it } from 'vitest';

import { propsOf, propSolids } from '@/components/three/museum/rooms/props';
import { onFloor, pushOut, solidsOf } from '@/components/three/museumWalk';
import { HALLS } from '@/game/museum';
import { museumPlan, PASSAGE } from '@/game/museumLayout';

const plan = museumPlan();
const open = [...HALLS];
const solids = solidsOf(plan, true, propSolids(plan.rooms));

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
    const step = 0.3;
    for (const r of plan.rooms) {
      const s = solids[r.id];
      const fl = r.floor;
      const [minX, maxX, minZ, maxZ] =
        fl.kind === 'disc'
          ? [fl.x - fl.r, fl.x + fl.r, fl.z - fl.r, fl.z + fl.r]
          : [fl.x - fl.hx, fl.x + fl.hx, fl.z - fl.hz, fl.z + fl.hz];
      const nx = Math.ceil((maxX - minX) / step);
      const nz = Math.ceil((maxZ - minZ) / step);
      const free = (i: number, j: number) => {
        const p = { x: minX + i * step, z: minZ + j * step };
        if (!onFloor(plan, open, r.id, p, 0.45)) return false;
        const q = pushOut(p, s);
        return Math.hypot(q.x - p.x, q.z - p.z) < 1e-6;
      };
      const seen = new Set<number>();
      const start = [
        Math.round((0 - minX) / step),
        Math.round((PASSAGE + 2 - minZ) / step),
      ] as const;
      const queue: [number, number][] = [[start[0], start[1]]];
      expect(free(start[0], start[1])).toBe(true);
      seen.add(start[1] * nx + start[0]);
      while (queue.length) {
        const [i, j] = queue.pop() ?? [0, 0];
        for (const [di, dj] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const a = i + di;
          const b = j + dj;
          if (a < 0 || b < 0 || a > nx || b > nz || seen.has(b * nx + a)) continue;
          seen.add(b * nx + a);
          if (!free(a, b)) continue;
          queue.push([a, b]);
        }
      }
      const reached = [...seen]
        .map((k) => ({ i: k % nx, j: Math.floor(k / nx) }))
        .filter(({ i, j }) => free(i, j))
        .map(({ i, j }) => ({ x: minX + i * step, z: minZ + j * step }));
      for (const p of r.pedestals) {
        const near = reached.some(
          (q) => Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(p.len, p.wide) / 2 + 1.6,
        );
        expect(near, `${r.id}: ${p.species}`).toBe(true);
      }
    }
  });
});
