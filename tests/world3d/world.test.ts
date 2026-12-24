import { describe, expect, it } from 'vitest';

import { CHUNK_SIZE, WALL_HEIGHT } from '@/game/world3d/chunk';
import { dist, rectOverlapsCircle } from '@/game/world3d/geometry';
import { BIOME_INFO, EXOTIC_FROM } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

import { chunksAround, findBuilding } from './helpers';

const world = createWorld(7);

describe('infinite chunked world', () => {
  it('generates the same chunk again from the seed (after it was unloaded)', () => {
    const again = createWorld(7);
    for (const [cx, cz] of [
      [3, -2],
      [-40, 17],
      [250, 250],
    ] as const) {
      expect(JSON.stringify(again.chunk(cx, cz))).toBe(JSON.stringify(world.chunk(cx, cz)));
    }
  });

  it('different seeds make different worlds', () => {
    const other = createWorld(8);
    expect(other.height(100, 100)).not.toBeCloseTo(world.height(100, 100), 3);
  });

  it('works far away from home too', () => {
    const far = world.chunk(-150, 300);
    expect(far.trees.length + far.rocks.length + far.bushes.length).toBeGreaterThan(0);
    expect(Number.isFinite(world.height(-150 * CHUNK_SIZE, 300 * CHUNK_SIZE))).toBe(true);
  });

  it('the ground has no steps at chunk borders', () => {
    for (let i = 0; i < 40; i++) {
      const x = CHUNK_SIZE * (i - 20);
      const z = 37.3 * i;
      expect(Math.abs(world.height(x - 0.01, z) - world.height(x + 0.01, z))).toBeLessThan(0.05);
    }
  });

  it('has all the biomes, and only the familiar ones near home', () => {
    const seen = new Set<string>();
    const near = new Set<string>();
    for (let x = -1500; x <= 1500; x += 30) {
      for (let z = -1500; z <= 1500; z += 30) {
        const b = world.biome(x, z);
        seen.add(b);
        if (Math.hypot(x, z) < EXOTIC_FROM) near.add(b);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(BIOME_INFO).sort());
    for (const b of near) expect(['forest', 'lake', 'meadow', 'pine', 'rocky']).toContain(b);
  });

  it('places abandoned houses and centres, each with dart boxes and debris', () => {
    const chunks = chunksAround(world, 6);
    const buildings = chunks.flatMap((c) => c.buildings);
    expect(buildings.filter((b) => b.kind === 'house').length).toBeGreaterThan(40);
    expect(buildings.filter((b) => b.kind === 'center').length).toBeGreaterThan(3);
    for (const c of chunks) {
      for (const b of c.buildings) {
        expect(c.boxes.some((box) => box.id.startsWith(`${b.id}/`))).toBe(true);
        expect(c.debris.some((d) => d.id.startsWith(`${b.id}/`))).toBe(true);
      }
    }
  });

  it('buildings stand on flat ground, away from roads, cities and each other', () => {
    const buildings = chunksAround(world, 6).flatMap((c) => c.buildings);
    const { home, camps } = world.landmarks;
    for (const b of buildings) {
      for (const [dx, dz] of [
        [-1, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [0, 0],
      ] as const) {
        expect(world.height(b.x + (dx * b.w) / 2, b.z + (dz * b.d) / 2)).toBeCloseTo(b.floor, 1);
      }
      expect(world.roadDistance(b)).toBeGreaterThan(3);
      expect(dist(b, home)).toBeGreaterThan(20);
      for (const c of camps) expect(dist(b, c)).toBeGreaterThan(14);
      for (const o of buildings) if (o !== b) expect(dist(o, b)).toBeGreaterThan(5);
    }
  });

  it('trees never grow inside buildings or on roads', () => {
    for (const c of chunksAround(world, 3)) {
      for (const t of c.trees) {
        for (const b of c.buildings) expect(rectOverlapsCircle(b.rect, t)).toBe(false);
        expect(world.roadDistance(t)).toBeGreaterThan(2);
      }
    }
  });

  it('roads lead from the home gate to every camp and to the dark city', () => {
    const { home, dark, camps, roads } = world.landmarks;
    expect(roads).toHaveLength(camps.length + 1);
    for (const road of roads) expect(dist(road[0]!, home.gate)).toBeLessThan(1);
    expect(dist(roads.at(-1)!.at(-1)!, dark.gate)).toBeLessThan(1);
    expect(dist(dark, home)).toBeGreaterThan(600);
  });

  it('finds the building around a point and solid things near it', () => {
    const { building } = findBuilding(world, 'house');
    expect(world.buildingAt(building)?.id).toBe(building.id);
    expect(world.buildingAt({ x: building.x + building.w, z: building.z })).toBeNull();
    const solids = world.solidsNear(building, 4);
    expect(solids.rects.length).toBeGreaterThanOrEqual(building.walls.length);
    expect(WALL_HEIGHT).toBeGreaterThan(2);
  });
});
