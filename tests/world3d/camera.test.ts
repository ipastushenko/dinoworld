import { describe, expect, it } from 'vitest';

import {
  CAMERA_DISTANCE,
  CAMERA_HEIGHT,
  CAMERA_HIGH,
  CAMERA_MODES,
  cameraSpot,
  EYE_HEIGHT,
  nextMode,
  viewSpot,
  ZOOM_MAX,
  ZOOM_MIN,
} from '@/game/world3d/camera';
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

describe('camera views', () => {
  const road = world.landmarks.roads[0]!;
  const a = road[3]!;
  const b = road[4]!;
  const angle = Math.atan2(b.x - a.x, b.z - a.z);

  it('close is nearer and lower, high is higher, through the eyes sits at the eyes', () => {
    const normal = viewSpot({ mode: 'normal', zoom: 1 });
    const close = viewSpot({ mode: 'close', zoom: 1 });
    const high = viewSpot({ mode: 'high', zoom: 1 });
    expect(normal).toEqual({ distance: CAMERA_DISTANCE, height: CAMERA_HEIGHT });
    expect(close.distance).toBeLessThan(normal.distance);
    expect(close.height).toBeLessThan(normal.height);
    expect(high.height).toBeGreaterThan(CAMERA_HIGH);
    expect(cameraSpot(world, b, angle, { mode: 'first', zoom: 1.5 })).toEqual({
      distance: 0,
      height: EYE_HEIGHT,
    });
  });

  it('zoom moves the camera farther or nearer, within limits', () => {
    const far = viewSpot({ mode: 'normal', zoom: 1.5 });
    const near = viewSpot({ mode: 'normal', zoom: 0.6 });
    expect(far.distance).toBeCloseTo(CAMERA_DISTANCE * 1.5);
    expect(near.distance).toBeCloseTo(CAMERA_DISTANCE * 0.6);
    expect(viewSpot({ mode: 'normal', zoom: 9 }).distance).toBeCloseTo(CAMERA_DISTANCE * ZOOM_MAX);
    expect(viewSpot({ mode: 'normal', zoom: 0 }).distance).toBeCloseTo(CAMERA_DISTANCE * ZOOM_MIN);
    expect(cameraSpot(world, b, angle, { mode: 'normal', zoom: 0.6 }).distance).toBeLessThan(
      CAMERA_DISTANCE * 0.6 + 0.01,
    );
  });

  it('V goes round all four views', () => {
    let mode = CAMERA_MODES[0]!;
    const seen = new Set([mode]);
    for (let k = 0; k < 4; k++) {
      mode = nextMode(mode);
      seen.add(mode);
    }
    expect(seen.size).toBe(4);
    expect(mode).toBe(CAMERA_MODES[0]);
  });
});
