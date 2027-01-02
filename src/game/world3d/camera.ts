import { WALL_HEIGHT, type Tree } from '@/game/world3d/chunk';
import { dist, type Rect, type Vec2 } from '@/game/world3d/geometry';
import {
  cameraRoom,
  inMine,
  inMouthFrame,
  inTunnel,
  toLocal,
  underHill,
} from '@/game/world3d/mines';
import type { World } from '@/game/world3d/world';

export const CAMERA_DISTANCE = 8;
export const CAMERA_HEIGHT = 5;
/** Height used to look down over walls (abandoned houses have no roof). */
export const CAMERA_HIGH = 8.5;
const HEAD = 1.6;
const MIN_DISTANCE = 1.6;
const STEP = 0.35;
/** In a mine the camera keeps this far off the rock (the veins stand out of it). */
const CAMERA_OFF_ROCK = 0.6;
/** Height of the camp's tents and fence, for the camera. */
const CAMP_TOP = 2.6;
/** Height of a roof ridge above the walls. */
const ROOF_TOP = 2.2;

export interface CameraSpot {
  distance: number;
  height: number;
}

/** How the camera looks at the hero: from behind, close up, from above, or through the eyes. */
export type CameraMode = 'normal' | 'close' | 'high' | 'first';
export const CAMERA_MODES: readonly CameraMode[] = ['normal', 'close', 'high', 'first'];
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 1.8;

export interface CameraView {
  mode: CameraMode;
  /** Farther (more than 1) or nearer (less than 1) than usual. */
  zoom: number;
}

export const DEFAULT_VIEW: CameraView = { mode: 'normal', zoom: 1 };

/** Eye height of the hero, for the view through the eyes. */
export const EYE_HEIGHT = 1.55;

const BASE: Record<Exclude<CameraMode, 'first'>, CameraSpot> = {
  normal: { distance: CAMERA_DISTANCE, height: CAMERA_HEIGHT },
  close: { distance: 4.2, height: 2.6 },
  high: { distance: 9, height: 13 },
};

export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/** Where the camera would like to be in this view, with nothing in the way. */
export function viewSpot(view: CameraView): CameraSpot {
  if (view.mode === 'first') return { distance: 0, height: EYE_HEIGHT };
  const b = BASE[view.mode];
  const z = clampZoom(view.zoom);
  return { distance: b.distance * z, height: HEAD + (b.height - HEAD) * z };
}

export const nextMode = (mode: CameraMode): CameraMode =>
  CAMERA_MODES[(CAMERA_MODES.indexOf(mode) + 1) % CAMERA_MODES.length] ?? 'normal';

/** Normal height of the camera above the hero's feet when it is `d` metres behind. */
export const cameraHeightAt = (d: number, base: CameraSpot = BASE.normal) =>
  HEAD + (base.height - HEAD) * (d / base.distance);

function blockedAt(
  world: World,
  p: Vec2,
  y: number,
  near: Tree[],
  rects: Rect[],
  own: readonly Rect[],
): boolean {
  if (y < world.height(p.x, p.z) + 0.4) return true;
  // In a mine's hill only the tunnel is air, up to its arch.
  const mine = world.mineAt(p);
  if (mine) {
    const l = toLocal(mine, p);
    if (inMouthFrame(l, y - mine.floor)) return true;
    if (underHill(l, 0.3)) {
      if (!inTunnel(l, CAMERA_OFF_ROCK)) return true;
      // (the timber frames' beams in the tunnel, the arch in the hall)
      if (y > mine.floor + cameraRoom(l)) return true;
    }
  }
  // Tree trunks block; leaves do not (they fade out on screen, see seeThrough.ts).
  for (const t of near) {
    if (dist(p, t) < t.r + 0.3 && y < t.y + 1.6 * t.scale) return true;
  }
  for (const r of rects) {
    const inside =
      p.x > r.minX - 0.3 && p.x < r.maxX + 0.3 && p.z > r.minZ - 0.3 && p.z < r.maxZ + 0.3;
    if (!inside) continue;
    const isCity = r === world.landmarks.dark.rect;
    // Tents, the fence and the rest of the research camp are low.
    const isCamp = world.camp.rects.includes(r);
    // Roofs count as walls, except the roof of the house the hero is in (it fades away).
    const roof = own.includes(r) ? 0.4 : ROOF_TOP;
    const top = world.height(p.x, p.z) + (isCity ? 6 : isCamp ? CAMP_TOP : WALL_HEIGHT + roof);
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
 * Where to put the camera behind the hero: as far back as the view wants at its height;
 * if something is in the way, try looking down from above; else come closer.
 */
export function cameraSpot(
  world: World,
  hero: Vec2,
  angle: number,
  view: CameraView = DEFAULT_VIEW,
): CameraSpot {
  const base = viewSpot(view);
  if (view.mode === 'first') return base;
  const high = Math.max(CAMERA_HIGH, base.height);
  const f = { x: Math.sin(angle), z: Math.cos(angle) };
  const reach = base.distance + 3;
  const near = world
    .chunksNear(hero, reach)
    .flatMap((c) => c.trees.filter((t) => dist(t, hero) < reach));
  const { rects } = world.solidsNear(hero, reach);
  const own = world.buildingAt(hero)?.walls ?? [];
  // In a mine's tunnel the camera stays under the arch: it only comes closer, and hangs low,
  // under the timber frames' beams, looking over the hero's hat.
  // The room where the camera itself would hang, not where the hero stands: from the high
  // hall the camera may be back in the low tunnel, under its beams.
  const mine = world.mineAt(hero);
  const underground = inMine(mine, hero);
  const roomAt = (d: number) => {
    if (!mine || !underground) return Infinity;
    const l = toLocal(mine, { x: hero.x - f.x * d, z: hero.z - f.z * d });
    return underHill(l, 0.3) ? cameraRoom(l) : Infinity;
  };
  const heightAt = (d: number) => Math.min(cameraHeightAt(d, base), roomAt(d));
  for (let d = base.distance; d >= MIN_DISTANCE; d -= STEP) {
    if (clearLine(world, hero, f, d, heightAt(d), near, rects, own)) {
      return { distance: d, height: heightAt(d) };
    }
    if (
      !underground &&
      d >= base.distance * 0.6 &&
      clearLine(world, hero, f, d, high, near, rects, own)
    ) {
      return { distance: d, height: high };
    }
  }
  return { distance: MIN_DISTANCE, height: heightAt(MIN_DISTANCE) };
}

/**
 * In a mine the camera itself, following a little behind, stays in the tunnel's air: where it
 * would cut through the rock on a bend it is pulled towards the hero, and it never rises above
 * the beams or the arch over the spot where it is. Moves `p` (the camera's position).
 */
export function keepInTunnel(world: World, hero: Vec2, p: { x: number; y: number; z: number }) {
  const mine = world.mineAt(hero);
  if (!mine || !inMine(mine, hero)) return;
  for (let k = 0; k < 16; k++) {
    const l = toLocal(mine, p);
    if (!underHill(l, 0.3) || inTunnel(l, CAMERA_OFF_ROCK)) break;
    p.x += (hero.x - p.x) * 0.2;
    p.z += (hero.z - p.z) * 0.2;
  }
  const l = toLocal(mine, p);
  if (underHill(l, 0.3)) p.y = Math.min(p.y, mine.floor + cameraRoom(l));
}
