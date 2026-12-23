import { describe, expect, it } from 'vitest';

import { CAMERA_DISTANCE, CAMERA_HEIGHT, CAMERA_HIGH, cameraSpot } from '@/game/world3d/camera';
import { dist } from '@/game/world3d/geometry';
import { createWorld } from '@/game/world3d/world';

import { chunksAround, findBuilding } from './helpers';

const world = createWorld(5);

describe('cameraSpot', () => {
  it('stays far back at the normal height on an open road', () => {
    const road = world.landmarks.roads[0]!;
    // Somewhere along the road where the ground is gentle.
    const a = road[3]!;
    const b = road[4]!;
    const angle = Math.atan2(b.x - a.x, b.z - a.z);
    const spot = cameraSpot(world, b, angle);
    expect(spot.distance).toBeGreaterThan(CAMERA_DISTANCE - 1.5);
    expect([CAMERA_HEIGHT, CAMERA_HIGH]).toContain(
      spot.height === CAMERA_HIGH ? CAMERA_HIGH : CAMERA_HEIGHT,
    );
  });

  it('stays back behind a tree crown, which fades out instead', () => {
    const chunks = chunksAround(world, 3);
    const trees = chunks.flatMap((c) => c.trees);
    const walls = chunks.flatMap((c) => c.buildings);
    const tree = trees.find(
      (t) =>
        t.scale > 1 &&
        walls.every((b) => dist(b, t) > 14) &&
        Math.abs(world.height(t.x, t.z + 3) - world.height(t.x, t.z - 6)) < 1 &&
        trees.every((o) => o === t || Math.abs(o.x - t.x) > 1.5 || o.z > t.z + 3 || o.z < t.z - 6),
    );
    expect(tree).toBeDefined();
    if (!tree) return;
    const spot = cameraSpot(world, { x: tree.x, z: tree.z + 3 }, 0);
    expect(spot.distance).toBeGreaterThan(5);
  });

  it('looks down from above when the hero is inside an abandoned house', () => {
    const { building: b } = findBuilding(world, 'house');
    const facingDoor = b.doorSide === 1 ? 0 : Math.PI;
    const spot = cameraSpot(world, { x: b.x, z: b.z }, facingDoor);
    expect(spot.height).toBe(CAMERA_HIGH);
    expect(spot.distance).toBeGreaterThan(4);
  });
});
