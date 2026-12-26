import { describe, expect, it } from 'vitest';

import {
  fieldCapacity,
  fieldRows,
  forEachTuft,
  type GrassField,
  type Tuft,
  type TuftCache,
  tuftAt,
} from '@/components/three/grassCells';
import { WATER_LEVEL } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7);
const field: GrassField = { cell: 1.1, scale: 1.35, near: 26, radius: 70, step: 6 };

function tufts(center: { x: number; z: number }, cache?: TuftCache) {
  const out: { t: Tuft; far: boolean }[] = [];
  forEachTuft(
    world,
    field,
    center,
    [],
    -fieldRows(field),
    fieldRows(field),
    (t, far) => out.push({ t, far }),
    cache,
  );
  return out;
}

const key = (t: Tuft) => `${t.x.toFixed(3)},${t.z.toFixed(3)}`;

/** A spot on a meadow, away from roads and water. */
function meadowSpot() {
  for (let i = 0; i < 4000; i++) {
    const x = (i % 63) * 37 - 1100;
    const z = Math.floor(i / 63) * 41 - 1300;
    const y = world.height(x, z);
    if (y > WATER_LEVEL + 2 && world.biome(x, z, y) === 'meadow') return { x, z };
  }
  throw new Error('no meadow');
}

describe('even grass', () => {
  const road = world.landmarks.roads[0] ?? [];
  const spot = road[Math.floor(road.length / 2)] ?? { x: 0, z: 0 };

  it('is equally thick near the hero and far away: every grassy cell has its tuft', () => {
    // Whether a cell has grass depends only on the ground there, never on the distance.
    const m = meadowSpot();
    const got = new Set(tufts(m).map(({ t }) => key(t)));
    const rows = fieldRows(field);
    const ci = Math.round(m.x / field.cell);
    const cj = Math.round(m.z / field.cell);
    const near = { all: 0, grass: 0 };
    const far = { all: 0, grass: 0 };
    for (let i = -rows; i <= rows; i++)
      for (let j = -rows; j <= rows; j++) {
        const t = tuftAt(world, field, ci + i, cj + j);
        if (!t) continue;
        const d = Math.hypot(t.x - m.x, t.z - m.z);
        if (d > field.radius) continue;
        expect(got.has(key(t))).toBe(true);
        const ring = d < 10 ? near : d > 55 ? far : null;
        if (ring) ring.grass++;
      }
    expect(near.grass).toBeGreaterThan(100);
    expect(far.grass).toBeGreaterThan(1000);
  });

  it('a world cell always gets the same tuft, wherever the hero stands', () => {
    const a = new Map(tufts(spot).map(({ t }) => [key(t), t]));
    const b = tufts({ x: spot.x + 6, z: spot.z });
    let shared = 0;
    for (const { t } of b) {
      const same = a.get(key(t));
      if (!same) continue;
      shared++;
      expect(same).toEqual(t);
    }
    expect(shared).toBeGreaterThan(1000);
  });

  it('moving does not change any tuft inside the circle — only at the far edge', () => {
    const m = meadowSpot();
    const before = new Set(tufts(m).map(({ t }) => key(t)));
    const moved = { x: m.x + 6, z: m.z };
    for (const { t } of tufts(moved)) {
      const d = Math.hypot(t.x - m.x, t.z - m.z);
      // Anything well inside the old circle was already there.
      if (d < field.radius - 1) expect(before.has(key(t))).toBe(true);
    }
  });

  it('the cache gives the very same grass', () => {
    const cache: TuftCache = new Map();
    const plain = tufts(spot).map(({ t }) => key(t));
    expect(tufts(spot, cache).map(({ t }) => key(t))).toEqual(plain);
    expect(tufts(spot, cache).map(({ t }) => key(t))).toEqual(plain);
  });

  it('no grass on roads, in water or in houses; it reaches the radius', () => {
    const all = tufts(spot);
    for (const { t } of all) {
      expect(world.roadDistance(t)).toBeGreaterThanOrEqual(2.3);
      expect(t.y).toBeGreaterThanOrEqual(WATER_LEVEL + 0.9);
      expect(world.buildingAt(t)).toBeFalsy();
      expect(Math.hypot(t.x - spot.x, t.z - spot.z)).toBeLessThanOrEqual(field.radius);
    }
    const farthest = Math.max(...all.map(({ t }) => Math.hypot(t.x - spot.x, t.z - spot.z)));
    expect(farthest).toBeGreaterThan(65);
  });

  it('near tufts are within `near`, far ones beyond; the buffers are big enough', () => {
    const all = tufts(meadowSpot());
    for (const { t, far } of all) {
      const d = Math.hypot(t.x - meadowSpot().x, t.z - meadowSpot().z);
      expect(far).toBe(d > field.near);
    }
    expect(all.filter((x) => !x.far).length).toBeLessThanOrEqual(fieldCapacity(field, 'near'));
    expect(all.filter((x) => x.far).length).toBeLessThanOrEqual(fieldCapacity(field, 'far'));
  });

  it('a farm building keeps its ground bare', () => {
    const bare = [{ minX: spot.x - 5, maxX: spot.x + 5, minZ: spot.z - 5, maxZ: spot.z + 5 }];
    const inside: Tuft[] = [];
    forEachTuft(world, field, spot, bare, -fieldRows(field), fieldRows(field), (t) => {
      if (Math.abs(t.x - spot.x) < 5 && Math.abs(t.z - spot.z) < 5) inside.push(t);
    });
    expect(inside).toEqual([]);
  });
});

describe('grass of each biome', () => {
  it(
    'is dark in the jungle and dry yellow in and at the edge of the desert',
    { timeout: 30_000 },
    () => {
      const looks = {
        jungle: new Set<string>(),
        desert: new Set<string>(),
        meadow: new Set<string>(),
      };
      for (let gx = -1200; gx < 1200; gx += 3)
        for (let gz = -1200; gz < 1200; gz += 37) {
          const t = tuftAt(world, field, gx, gz);
          if (!t) continue;
          const b = world.biome(t.x, t.z, t.y);
          if (b === 'jungle' || b === 'desert' || b === 'meadow') looks[b].add(t.look);
        }
      expect([...looks.jungle]).toEqual(['jungle']);
      expect([...looks.desert]).toEqual(['dry']);
      expect(looks.meadow.has('green')).toBe(true);
    },
  );
});
