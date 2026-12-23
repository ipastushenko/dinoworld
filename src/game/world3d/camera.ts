import { WALL_HEIGHT, type Tree } from '@/game/world3d/chunk';
import { dist, type Rect, type Vec2 } from '@/game/world3d/geometry';
import type { World } from '@/game/world3d/world';

export const CAMERA_DISTANCE = 8;
export const CAMERA_HEIGHT = 5;
/** Height used to look down over walls (abandoned houses have no roof). */
export const CAMERA_HIGH = 8.5;
const HEAD = 1.6;
const MIN_DISTANCE = 1.6;
const STEP = 0.35;
/** Height of a roof ridge above the walls. */
const ROOF_TOP = 2.2;

export interface CameraSpot {
  distance: number;
  height: number;
}

/** Normal height of the camera above the hero's feet when it is `d` metres behind. */
export const cameraHeightAt = (d: number) => HEAD + (CAMERA_HEIGHT - HEAD) * (d / CAMERA_DISTANCE);

function blockedAt(
  world: World,
  p: Vec2,
  y: number,
  near: Tree[],
  rects: Rect[],
  own: readonly Rect[],
): boolean {
  if (y < world.height(p.x, p.z) + 0.4) return true;
  // Tree trunks block; leaves do not (they fade out on screen, see seeThrough.ts).
  for (const t of near) {
    if (dist(p, t) < t.r + 0.3 && y < t.y + 1.6 * t.scale) return true;
  }
  for (const r of rects) {
    const inside =
      p.x > r.minX - 0.3 && p.x < r.maxX + 0.3 && p.z > r.minZ - 0.3 && p.z < r.maxZ + 0.3;
    if (!inside) continue;
    const isCity = r === world.landmarks.home.rect || r === world.landmarks.dark.rect;
    // Roofs count as walls, except the roof of the house the hero is in (it fades away).
    const roof = own.includes(r) ? 0.4 : ROOF_TOP;
    const top = world.height(p.x, p.z) + (isCity ? 6 : WALL_HEIGHT + roof);
    if (y < top) return true;
  }
  return false;
}

/** True if nothing is between the hero's head and a camera `d` metres behind at height `h`. */
function clearLine(
  world: World,
  hero: Vec2,
  f: Vec2,
  d: number,
  h: number,
  near: Tree[],
  rects: Rect[],
  own: readonly Rect[],
): boolean {
  const ground = world.height(hero.x, hero.z);
  for (let s = MIN_DISTANCE; s <= d + 1e-6; s += STEP) {
    const y = ground + HEAD + (h - HEAD) * (s / d);
    if (blockedAt(world, { x: hero.x - f.x * s, z: hero.z - f.z * s }, y, near, rects, own))
      return false;
  }
  return true;
}

/**
 * Where to put the camera behind the hero: as far back as possible at the normal height;
 * if something is in the way, try looking down from above; else come closer.
 */
export function cameraSpot(world: World, hero: Vec2, angle: number): CameraSpot {
  const f = { x: Math.sin(angle), z: Math.cos(angle) };
  const reach = CAMERA_DISTANCE + 3;
  const near = world
    .chunksNear(hero, reach)
    .flatMap((c) => c.trees.filter((t) => dist(t, hero) < reach));
  const { rects } = world.solidsNear(hero, reach);
  const own = world.buildingAt(hero)?.walls ?? [];
  for (let d = CAMERA_DISTANCE; d >= MIN_DISTANCE; d -= STEP) {
    if (clearLine(world, hero, f, d, cameraHeightAt(d), near, rects, own)) {
      return { distance: d, height: cameraHeightAt(d) };
    }
    if (d >= CAMERA_DISTANCE * 0.6 && clearLine(world, hero, f, d, CAMERA_HIGH, near, rects, own)) {
      return { distance: d, height: CAMERA_HIGH };
    }
  }
  return { distance: MIN_DISTANCE, height: cameraHeightAt(MIN_DISTANCE) };
}
