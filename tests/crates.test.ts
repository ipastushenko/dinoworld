import { describe, expect, it } from 'vitest';

import { brazierSpots, rubble, STONES } from '@/components/three/ancientParts';
import { crateGeometry, crateLook, type CratePlace } from '@/components/three/crateShapes';
import { mergeParts } from '@/components/three/mergeParts';
import { designRuin } from '@/components/three/ruinDesign';
import type { BoxSpot, Building } from '@/game/world3d/chunk';
import { createWorld } from '@/game/world3d/world';

const spot = (id: string, gold = false): BoxSpot => ({ id, x: 0, z: 0, darts: 3, gold });
const PLACES: CratePlace[] = ['ruin', 'expedition', 'wild'];

function finite(g: ReturnType<typeof mergeParts>) {
  const a = g.getAttribute('position').array;
  const n = g.getAttribute('normal').array;
  return Array.from(a).every(Number.isFinite) && Array.from(n).every(Number.isFinite);
}

describe('crates', () => {
  it('the same crate always looks the same', () => {
    for (const place of PLACES)
      for (let i = 0; i < 40; i++) {
        const s = spot(`c${i}/b${i % 3}`);
        expect(crateLook(s, place)).toEqual(crateLook({ ...s }, place));
      }
  });

  it('golden crates are iron-bound chests; ruins mostly hold stone caskets', () => {
    for (let i = 0; i < 20; i++) expect(crateLook(spot(`g${i}`, true), 'ruin').kind).toBe('chest');
    const ruin = Array.from({ length: 100 }, (_, i) => crateLook(spot(`r${i}`), 'ruin').kind);
    expect(ruin.filter((k) => k === 'casket').length).toBeGreaterThan(50);
  });

  it('there are at least 8 different crates', () => {
    const seen = new Set<string>();
    for (const place of PLACES)
      for (let i = 0; i < 200; i++)
        for (const gold of [false, true]) {
          const { kind, build } = crateLook(spot(`k${i}`, gold), place);
          seen.add(`${kind}/${build}`);
        }
    expect(seen.size).toBeGreaterThanOrEqual(8);
  });

  it('full and empty crates differ, and every shape is sound', () => {
    for (const kind of ['crate', 'case', 'casket', 'bundle', 'chest'] as const)
      for (const build of [0, 1]) {
        const full = crateGeometry(kind, build, true);
        const empty = crateGeometry(kind, build, false);
        expect(full).toBe(crateGeometry(kind, build, true));
        expect(finite(full) && finite(empty)).toBe(true);
        full.computeBoundingBox();
        empty.computeBoundingBox();
        const top = (g: typeof full) => g.boundingBox?.max.y ?? 0;
        // An open crate has its lid up (or off, or the bundle lies flat): never the same outline.
        expect(top(full)).not.toBeCloseTo(top(empty), 2);
      }
  });
});

describe('worn stone', () => {
  it('worn blocks keep inside their box and have sound normals', () => {
    for (let b = 0; b < 8; b++) {
      const g = mergeParts([{ size: [2, 1, 0.5], position: [0, 0, 0], color: '#888', block: b }]);
      expect(finite(g)).toBe(true);
      g.computeBoundingBox();
      const box = g.boundingBox;
      expect(box?.max.x).toBeLessThanOrEqual(1.0001);
      expect(box?.max.x).toBeGreaterThan(0.7);
      expect(box?.max.y).toBeLessThanOrEqual(0.5001);
    }
  });

  it('rubble and brazier fires stay outside the walls and by the door', () => {
    const world = createWorld(2024);
    const houses: Building[] = [];
    for (let cx = -20; cx <= 20 && houses.length < 30; cx++)
      for (let cz = -20; cz <= 20; cz++)
        houses.push(...world.chunk(cx, cz).buildings.filter((b) => b.kind === 'house'));
    expect(houses.length).toBeGreaterThan(5);
    let fires = 0;
    for (const b of houses) {
      for (const p of rubble(b, STONES[b.style])) {
        const [x, , z] = p.position;
        const inside = Math.abs(x - b.x) < b.w / 2 - 0.2 && Math.abs(z - b.z) < b.d / 2 - 0.2;
        expect(inside).toBe(false);
        // Never in front of the door.
        expect((z - b.z) * b.doorSide > b.d / 2 + 0.1 && Math.abs(x - b.x) < b.w / 2).toBe(false);
      }
      const spots = brazierSpots(b, designRuin(b.id, b.style, b.decay));
      fires += spots.length;
      for (const [x, , z] of spots) {
        expect(Math.abs(x - b.x)).toBeCloseTo(1.9, 5);
        expect((z - b.z) * b.doorSide).toBeGreaterThan(b.d / 2);
      }
    }
    expect(fires).toBeGreaterThan(0);
  });
});
