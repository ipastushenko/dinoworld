import { describe, expect, it } from 'vitest';

import { decayOf, hasRoof, type Building, type ChunkData } from '@/game/world3d/chunk';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7919);
const chunks: ChunkData[] = [];
for (let cx = -7; cx <= 7; cx++) for (let cz = -7; cz <= 7; cz++) chunks.push(world.chunk(cx, cz));
const buildings = chunks.flatMap((c) => c.buildings);
const HERO = 0.3;

const inRect = (p: Vec2, r: Rect, pad: number) =>
  p.x > r.minX - pad && p.x < r.maxX + pad && p.z > r.minZ - pad && p.z < r.maxZ + pad;

/** Can the hero walk from outside the building to this spot? A flood fill on a fine grid. */
function reachable(b: Building, goal: Vec2): boolean {
  const step = 0.2;
  const margin = 3;
  const x0 = b.rect.minX - margin;
  const z0 = b.rect.minZ - margin;
  const nx = Math.ceil((b.rect.maxX - b.rect.minX + margin * 2) / step);
  const nz = Math.ceil((b.rect.maxZ - b.rect.minZ + margin * 2) / step);
  const free = (i: number, j: number) => {
    const p = { x: x0 + i * step, z: z0 + j * step };
    return !b.walls.some((w) => inRect(p, w, HERO));
  };
  const seen = new Uint8Array(nx * nz);
  const stack: [number, number][] = [[0, 0]];
  seen[0] = 1;
  while (stack.length > 0) {
    const [i, j] = stack.pop() ?? [0, 0];
    const p = { x: x0 + i * step, z: z0 + j * step };
    // Close enough to pick it up (E works from about a metre away).
    if (Math.hypot(p.x - goal.x, p.z - goal.z) < 0.9) return true;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
      const k = ni * nz + nj;
      if (seen[k] || !free(ni, nj)) continue;
      seen[k] = 1;
      stack.push([ni, nj]);
    }
  }
  return false;
}

describe('wild old buildings', () => {
  it('fall apart in three ways, the same every time', () => {
    const houses = buildings.filter((b) => b.kind === 'house');
    const kinds = new Set(houses.map((b) => b.decay));
    expect([...kinds].sort()).toEqual(['half', 'ruin', 'wild']);
    for (const b of buildings) expect(decayOf(b.kind, b.id)).toBe(b.decay);
    // Centres keep room for their crates; lost labs keep their own look.
    for (const b of buildings.filter((x) => x.kind === 'center')) expect(b.decay).not.toBe('ruin');
    for (const b of buildings.filter((x) => x.kind === 'lab')) {
      expect(b.decay).toBe('wild');
      expect(b.walls).toHaveLength(6);
    }
    const share = houses.filter((b) => b.decay === 'ruin').length / houses.length;
    expect(share).toBeGreaterThan(0.1);
    expect(share).toBeLessThan(0.45);
  });

  it('a ruin has no roof, the others keep some of theirs', () => {
    for (const b of buildings) expect(hasRoof(b)).toBe(b.decay !== 'ruin');
  });

  it('broken walls have real gaps: fewer walls than a whole house', () => {
    const whole = buildings.find((b) => b.kind === 'house' && b.decay === 'wild');
    const ruin = buildings.find((b) => b.kind === 'house' && b.decay === 'ruin');
    expect(whole && ruin).toBeTruthy();
    if (!whole || !ruin) return;
    const length = (b: Building) =>
      b.walls.reduce((sum, w) => sum + Math.max(w.maxX - w.minX, w.maxZ - w.minZ), 0);
    expect(length(ruin)).toBeLessThan(length(whole) * 0.8);
  });

  it('crates, debris and diary pages stay out of the walls, and the hero can walk up to each', () => {
    for (const c of chunks) {
      for (const b of c.buildings) {
        const inside = [...c.boxes, ...c.debris, ...c.pages].filter((x) => inRect(x, b.rect, 0.5));
        for (const thing of inside) {
          expect(
            b.walls.some((w) => inRect(thing, w, 0.2)),
            `${thing.id} in a wall`,
          ).toBe(false);
          expect(reachable(b, thing), `${thing.id} (${b.decay})`).toBe(true);
        }
      }
    }
  });
});
