/**
 * Walking in the museum: the hero goes round walls, closed doorways, pedestals (with their
 * ropes), showcases and columns; the camera stays behind, closer when a wall is in the way.
 */
import type { HallId } from '@/game/museum';
import type { MuseumPlan } from '@/game/museumLayout';
import type { Circle, Rect, Vec2 } from '@/game/world3d/geometry';
import type { SimInput } from '@/game/world3d/sim';

/** Where the hero is in the museum (kept between frames, read by the page for prompts). */
export interface Walker {
  x: number;
  z: number;
  angle: number;
  /** Seconds walked (for the legs). */
  stride: number;
}

const SPEED = 5.2;
const TURN = 2.6;
const RADIUS = 0.45;

/** The solid things the hero walks round: walls, closed doorways, pedestals and showcases. */
export function solidsOf(
  plan: MuseumPlan,
  closed: readonly HallId[],
  toolsTaken: boolean,
): { rects: Rect[]; circles: Circle[] } {
  const rects: Rect[] = [...plan.walls];
  for (const id of closed) {
    const r = plan.rubble[id];
    if (r) rects.push({ minX: r.minX - 1.2, maxX: r.maxX + 1.2, minZ: r.minZ, maxZ: r.maxZ });
  }
  for (const h of plan.halls) {
    for (const p of h.pedestals)
      rects.push({
        minX: p.x - p.len / 2 - 0.95,
        maxX: p.x + p.len / 2 + 0.95,
        minZ: p.z - p.wide / 2 - 0.95,
        maxZ: p.z + p.wide / 2 + 0.95,
      });
    for (const c of h.showcases)
      rects.push({ minX: c.x - 0.9, maxX: c.x + 0.9, minZ: c.z - 0.6, maxZ: c.z + 0.6 });
  }
  const e = plan.halls[0];
  const circles: Circle[] = [];
  if (e) {
    circles.push({ x: 0, z: e.rect.minZ + 11, r: 2.4 });
    for (const x of [-11, 11]) for (const z of [-16, -6]) circles.push({ x, z, r: 0.95 });
    if (!toolsTaken)
      rects.push({
        minX: plan.tools.x - 1.15,
        maxX: plan.tools.x + 1.15,
        minZ: plan.tools.z - 0.6,
        maxZ: plan.tools.z + 0.6,
      });
  }
  const g = plan.gallery;
  for (let z = 6; z < g.maxZ - 3; z += 8)
    for (const s of [-1, 1]) {
      const doors = plan.halls.filter((h) => h.side !== 0).map((h) => h.door.z);
      if (doors.some((d) => Math.abs(d - z) < 4.7)) continue;
      circles.push({ x: s * (g.maxX - 2.2), z, r: 0.85 });
    }
  return { rects, circles };
}

/** Moves a circle out of the rects and circles it overlaps. */
function pushOut(p: Vec2, rects: readonly Rect[], circles: readonly Circle[]): Vec2 {
  let { x, z } = p;
  for (const r of rects) {
    const cx = Math.max(r.minX, Math.min(x, r.maxX));
    const cz = Math.max(r.minZ, Math.min(z, r.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= RADIUS) continue;
    if (d > 1e-4) {
      x = cx + (dx / d) * RADIUS;
      z = cz + (dz / d) * RADIUS;
    } else {
      // Inside: out by the nearest side.
      const out = [x - r.minX, r.maxX - x, z - r.minZ, r.maxZ - z];
      const m = Math.min(...out);
      if (m === out[0]) x = r.minX - RADIUS;
      else if (m === out[1]) x = r.maxX + RADIUS;
      else if (m === out[2]) z = r.minZ - RADIUS;
      else z = r.maxZ + RADIUS;
    }
  }
  for (const c of circles) {
    const dx = x - c.x;
    const dz = z - c.z;
    const d = Math.hypot(dx, dz);
    if (d < c.r + RADIUS && d > 1e-4) {
      x = c.x + (dx / d) * (c.r + RADIUS);
      z = c.z + (dz / d) * (c.r + RADIUS);
    }
  }
  return { x, z };
}

const inside = (p: Vec2, r: Rect, pad: number) =>
  p.x > r.minX - pad && p.x < r.maxX + pad && p.z > r.minZ - pad && p.z < r.maxZ + pad;

/** One step of walking. */
export function walk(
  w: Walker,
  input: SimInput,
  dt: number,
  solids: { rects: Rect[]; circles: Circle[] },
): Walker {
  const angle = w.angle + input.turn * TURN * dt;
  const speed = SPEED * (input.run ? 1.8 : 1) * input.forward;
  const want = { x: w.x + Math.sin(angle) * speed * dt, z: w.z + Math.cos(angle) * speed * dt };
  const at = pushOut(want, solids.rects, solids.circles);
  return { x: at.x, z: at.z, angle, stride: w.stride + Math.abs(speed) * dt };
}

/** The camera behind the hero, closer when a wall stands in the way. */
export function cameraBack(w: Walker, rects: readonly Rect[]): number {
  for (let d = 6.5; d > 1.6; d -= 0.25) {
    let clear = true;
    for (let t = 0.3; t <= 1 && clear; t += 0.1) {
      const p = { x: w.x - Math.sin(w.angle) * d * t, z: w.z - Math.cos(w.angle) * d * t };
      if (rects.some((r) => inside(p, r, 0.35))) clear = false;
    }
    if (clear) return d;
  }
  return 1.6;
}
