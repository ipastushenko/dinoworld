import { describe, expect, it } from 'vitest';

import { chunkOf, landmarkZones } from '@/game/world3d/chunk';
import { dist, distToSegment, type Circle, type Vec2 } from '@/game/world3d/geometry';
import {
  MYSTERY_RADIUS,
  mysteryPage,
  mysteryPageId,
  mysterySolids,
  type MysteryKind,
} from '@/game/world3d/mystery';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const HERO = 0.3;

/** Can the hero walk from outside the place to this spot, between its solids? */
function reachable(solids: readonly Circle[], center: Vec2, goal: Vec2): boolean {
  const step = 0.2;
  const half = MYSTERY_RADIUS + 3;
  const n = Math.ceil((half * 2) / step);
  const at = (i: number, j: number) => ({
    x: center.x - half + i * step,
    z: center.z - half + j * step,
  });
  const free = (i: number, j: number) => !solids.some((c) => dist(c, at(i, j)) < c.r + HERO);
  const seen = new Uint8Array(n * n);
  const stack: [number, number][] = [[0, 0]];
  seen[0] = 1;
  while (stack.length > 0) {
    const [i, j] = stack.pop()!;
    if (dist(at(i, j), goal) < step) return true;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= n || b >= n || seen[a * n + b] || !free(a, b)) continue;
      seen[a * n + b] = 1;
      stack.push([a, b]);
    }
  }
  return false;
}

describe('mystery places', () => {
  const kinds = new Set<MysteryKind>();
  for (const seed of [7919, 101, 2024]) {
    it(`stand on dry open land, away from home, roads, camps and labs (world ${seed})`, () => {
      const world = createWorld(seed);
      const sites = world.mysteries();
      expect(sites.length).toBeGreaterThan(8);
      expect(createWorld(seed).mysteries()).toEqual(sites);
      const zones = landmarkZones(world.landmarks);
      const labs = world.labs();
      for (const m of sites) {
        kinds.add(m.kind);
        expect(world.height(m.x, m.z)).toBeGreaterThan(WATER_LEVEL + 0.5);
        expect(Math.hypot(m.x, m.z)).toBeGreaterThan(100);
        for (const z of zones) expect(dist(z, m)).toBeGreaterThan(z.r + MYSTERY_RADIUS);
        for (const [a, b] of world.landmarks.segments)
          expect(distToSegment(m, a, b)).toBeGreaterThan(MYSTERY_RADIUS);
        for (const l of labs) expect(dist(l, m)).toBeGreaterThan(20);
      }
    });
  }

  it('come in all four kinds, and most hold a diary page', () => {
    expect([...kinds].sort()).toEqual(['bones', 'camp', 'nest', 'stones']);
    const sites = createWorld(7919).mysteries();
    const withPage = sites.filter((m) => m.page).length / sites.length;
    expect(withPage).toBeGreaterThan(0.4);
  });

  it('are in their chunk: solid stones and bones, and a page the hero can walk up to', () => {
    const world = createWorld(7919);
    for (const m of world.mysteries()) {
      const chunk = world.chunk(chunkOf(m.x), chunkOf(m.z));
      expect(chunk.mystery.map((x) => x.id)).toContain(m.id);
      const solids = mysterySolids(m);
      for (const s of solids) expect(chunk.solidCircles).toContainEqual(s);
      // No tree grows inside the place.
      for (const t of chunk.trees) expect(dist(t, m)).toBeGreaterThan(MYSTERY_RADIUS - 0.5);
      if (!m.page) continue;
      const page = chunk.pages.find((p) => p.id === mysteryPageId(m));
      expect(page).toBeDefined();
      expect(page).toMatchObject(mysteryPage(m));
      expect(reachable(solids, m, mysteryPage(m)), `${m.kind} ${m.id}`).toBe(true);
    }
  });
});
