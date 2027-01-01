/**
 * Walking in the museum: the hero is always in one space (the rotunda or a hall), in that
 * space's frame, and goes round the walls (the floor it may stand on), the pedestals, the
 * showcases and the other things; stepping through a doorway it changes space (and frame)
 * without a jolt. The camera stays behind, closer when a wall is in the way, and may itself
 * be in the space behind the doorway while the hero is already through.
 */
import type { HallId } from '@/game/museum';
import {
  areasOf,
  crossing,
  DOOR_HIGH,
  inArea,
  PASSAGE,
  roomOf,
  roomToRotunda,
  rotundaToRoom,
  VESTIBULE_HALF,
  VESTIBULE_HIGH,
  WALL,
  type Box,
  type Disc,
  type MuseumPlan,
  type SpaceId,
} from '@/game/museumLayout';
import { EYE_HEIGHT, viewSpot, type CameraView } from '@/game/world3d/camera';
import type { Vec2 } from '@/game/world3d/geometry';
import { lookElevation, tiltSpot, type Look } from '@/game/world3d/lookAround';
import type { SimInput } from '@/game/world3d/sim';

import { podiumBox } from './museum/figures';

/** Where the hero is in the museum (kept between frames, read by the page for prompts). */
export interface Walker {
  space: SpaceId;
  x: number;
  z: number;
  angle: number;
  /** Seconds walked (for the legs). */
  stride: number;
}

/** What stands in the way in each space. */
export interface Solids {
  boxes: Box[];
  discs: Disc[];
}
export type SolidsBySpace = Partial<Record<SpaceId, Solids>>;

const SPEED = 5.2;
const TURN = 2.6;
const RADIUS = 0.45;

/** The solid things of the plan itself: pedestals, showcases, the middle, the tools. */
export function solidsOf(
  plan: MuseumPlan,
  toolsTaken: boolean,
  more: SolidsBySpace = {},
): SolidsBySpace {
  const out: SolidsBySpace = {};
  // The fountain in the middle, the columns and plants round the wall, the benches.
  const R = plan.rotunda.r;
  // (the fountain's basin: museumRotunda.ts BASIN_R)
  const rot: Solids = { boxes: [], discs: [{ x: 0, z: 0, r: 3.35 }] };
  const doors = [...plan.rotunda.doors].sort((a, b) => a.angle - b.angle);
  doors.forEach((d, i) => {
    const next = doors[(i + 1) % doors.length];
    if (!next) return;
    const mid = (d.angle + next.angle + (i === doors.length - 1 ? Math.PI * 2 : 0)) / 2;
    rot.discs.push({ x: Math.sin(mid) * (R - 1.8), z: Math.cos(mid) * (R - 1.8), r: 0.85 });
    if (i % 2 === 1)
      rot.discs.push({ x: Math.sin(mid) * (R - 3.6), z: Math.cos(mid) * (R - 3.6), r: 0.55 });
  });
  for (const k of [-1, 1]) {
    const a = Math.PI + k * 0.95;
    rot.boxes.push({
      x: Math.sin(a) * (R - 3.2),
      z: Math.cos(a) * (R - 3.2),
      hx: 1.2,
      hz: 0.3,
      a: a + Math.PI / 2,
    });
  }
  if (!toolsTaken) rot.boxes.push({ x: plan.tools.x, z: plan.tools.z, hx: 1.15, hz: 0.6, a: 0 });
  out.rotunda = rot;
  for (const r of plan.rooms) {
    const s: Solids = { boxes: [], discs: [] };
    for (const p of r.pedestals) {
      s.boxes.push({ x: p.x, z: p.z, hx: p.len / 2 + 0.2, hz: p.wide / 2 + 0.2, a: p.angle });
      s.boxes.push(podiumBox(p.figure, p.angle));
    }
    for (const c of r.showcases) s.boxes.push({ x: c.x, z: c.z, hx: 0.9, hz: 0.6, a: c.angle });
    if (r.id === 'expedition' && r.centre) s.discs.push({ ...r.centre, r: 3 });
    out[r.id] = s;
  }
  for (const [id, m] of Object.entries(more) as [SpaceId, Solids][]) {
    const s = out[id] ?? { boxes: [], discs: [] };
    s.boxes.push(...m.boxes);
    s.discs.push(...m.discs);
    out[id] = s;
  }
  return out;
}

/** Moves a circle of the hero's size out of the boxes and discs it overlaps. */
export function pushOut(p: Vec2, s: Solids | undefined): Vec2 {
  if (!s) return p;
  let { x, z } = p;
  for (const b of s.boxes) {
    const c = Math.cos(b.a);
    const sn = Math.sin(b.a);
    const dx = x - b.x;
    const dz = z - b.z;
    const lx = dx * c - dz * sn;
    const lz = dx * sn + dz * c;
    const cx = Math.max(-b.hx, Math.min(lx, b.hx));
    const cz = Math.max(-b.hz, Math.min(lz, b.hz));
    const ox = lx - cx;
    const oz = lz - cz;
    const d = Math.hypot(ox, oz);
    if (d >= RADIUS) continue;
    let nx: number;
    let nz: number;
    if (d > 1e-4) {
      nx = cx + (ox / d) * RADIUS;
      nz = cz + (oz / d) * RADIUS;
    } else {
      // Inside: out by the nearest side.
      const out = [lx + b.hx, b.hx - lx, lz + b.hz, b.hz - lz];
      const m = Math.min(...out);
      nx = lx;
      nz = lz;
      if (m === out[0]) nx = -b.hx - RADIUS;
      else if (m === out[1]) nx = b.hx + RADIUS;
      else if (m === out[2]) nz = -b.hz - RADIUS;
      else nz = b.hz + RADIUS;
    }
    // Back into the space's frame.
    x = b.x + nx * c + nz * sn;
    z = b.z - nx * sn + nz * c;
  }
  for (const c of s.discs) {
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

/** Whether a point of a space is floor with `pad` metres of room round it. */
export function onFloor(
  plan: MuseumPlan,
  open: readonly HallId[],
  space: SpaceId,
  p: Vec2,
  pad: number,
): boolean {
  return areasOf(plan, space, open).some((a) => inArea(a, p, -pad));
}

/** A point of one space seen from another (through the doorway between them), or null. */
export function across(plan: MuseumPlan, from: SpaceId, to: SpaceId, p: Vec2): Vec2 | null {
  if (from === to) return p;
  if (from === 'rotunda') {
    const r = roomOf(plan, to);
    return r ? rotundaToRoom(r.angle, p) : null;
  }
  const r = roomOf(plan, from);
  if (!r) return null;
  const inRot = roomToRotunda(r.angle, p);
  if (to === 'rotunda') return inRot;
  const t = roomOf(plan, to);
  return t ? rotundaToRoom(t.angle, inRot) : null;
}

/** Where a point of a space really is: through a doorway it is in the space beyond. */
export function spaceOf(
  plan: MuseumPlan,
  open: readonly HallId[],
  space: SpaceId,
  p: Vec2,
): { space: SpaceId; at: Vec2; turn: number } {
  const c = crossing(plan, space, p, open);
  return c ?? { space, at: p, turn: 0 };
}

/** One step of walking. */
export function walk(
  w: Walker,
  input: SimInput,
  dt: number,
  plan: MuseumPlan,
  open: readonly HallId[],
  solids: SolidsBySpace,
): Walker {
  const angle = w.angle + input.turn * TURN * dt;
  const speed = SPEED * (input.run ? 1.8 : 1) * input.forward;
  const stride = w.stride + Math.abs(speed) * dt;
  const mx = Math.sin(angle) * speed * dt;
  const mz = Math.cos(angle) * speed * dt;
  // Straight on; else sliding along the wall on one axis or the other.
  for (const [dx, dz] of [
    [mx, mz],
    [mx, 0],
    [0, mz],
  ] as const) {
    if (dx === 0 && dz === 0 && (mx !== 0 || mz !== 0)) continue;
    const to = spaceOf(plan, open, w.space, { x: w.x + dx, z: w.z + dz });
    const at = pushOut(to.at, solids[to.space]);
    if (onFloor(plan, open, to.space, at, RADIUS))
      return { space: to.space, x: at.x, z: at.z, angle: angle + to.turn, stride };
  }
  return { ...w, angle, stride };
}

/** How high the ceiling is over a point of a space (a passage is lower). */
export function ceilingAt(plan: MuseumPlan, space: SpaceId, p: Vec2): number {
  if (space === 'rotunda') {
    if (p.z < -(plan.rotunda.r + WALL) && Math.abs(p.x) < VESTIBULE_HALF) return VESTIBULE_HIGH;
    return Math.hypot(p.x, p.z) > plan.rotunda.r ? DOOR_HIGH : 12;
  }
  const r = roomOf(plan, space);
  if (!r) return 4.5;
  return p.z < PASSAGE ? DOOR_HIGH + 0.8 : r.height;
}

/**
 * The camera behind the hero (or behind the way it is turned, `angle`), at most `most` metres
 * back, closer when a wall stands in the way (it may look on through a doorway behind).
 */
export function cameraBack(
  plan: MuseumPlan,
  open: readonly HallId[],
  w: Walker,
  angle = w.angle,
  most = 6.5,
): number {
  for (let d = most; d > 0.4; d -= 0.2) {
    let clear = true;
    for (let t = 0.3; t <= 1 && clear; t += 0.1) {
      const p = { x: w.x - Math.sin(angle) * d * t, z: w.z - Math.cos(angle) * d * t };
      const s = spaceOf(plan, open, w.space, p);
      if (!onFloor(plan, open, s.space, s.at, 0.35)) clear = false;
    }
    if (clear) return d;
  }
  return 0.4;
}

const HEAD = 1.6;
/** Room left between the camera and the ceiling. */
const UNDER_CEILING = 0.8;

export interface MuseumCam {
  x: number;
  y: number;
  z: number;
  /** Where it looks. */
  at: { x: number; y: number; z: number };
  /** Through the hero's eyes (the hero is not drawn). */
  first: boolean;
}

/**
 * Where the museum's camera wants to be, in the hero's space: the same views as in the valley
 * (V: behind, close, high, through the eyes; the wheel nearer or farther) and the same looking
 * around, on the museum's scale. It never stands in a wall (it comes closer) or above the
 * ceiling over it.
 */
export function museumCamera(
  plan: MuseumPlan,
  open: readonly HallId[],
  w: Walker,
  view: CameraView,
  l: Pick<Look, 'yaw' | 'pitch'>,
): MuseumCam {
  const dir = w.angle + l.yaw;
  const fx = Math.sin(dir);
  const fz = Math.cos(dir);
  if (view.mode === 'first') {
    const y = EYE_HEIGHT;
    const e = lookElevation(-0.06, l.pitch);
    return {
      x: w.x + fx * 0.25,
      y,
      z: w.z + fz * 0.25,
      at: {
        x: w.x + fx * Math.cos(e) * 10,
        y: y + Math.sin(e) * 10,
        z: w.z + fz * Math.cos(e) * 10,
      },
      first: true,
    };
  }
  // The valley's views, a little nearer and lower: the halls are big but not the open land.
  const base = viewSpot(view);
  const spot = tiltSpot(
    { distance: base.distance * 0.8, height: HEAD + (base.height - HEAD) * 0.45 },
    l.pitch,
  );
  const d = cameraBack(plan, open, w, dir, Math.max(0.4, spot.distance));
  const x = w.x - fx * d;
  const z = w.z - fz * d;
  const there = spaceOf(plan, open, w.space, { x, z });
  const roof = Math.min(
    ceilingAt(plan, there.space, there.at),
    ceilingAt(plan, w.space, { x: w.x, z: w.z }),
  );
  const y = Math.max(0.5, Math.min(spot.height, roof - UNDER_CEILING));
  const at = { x: w.x + fx * 2, y: 1.7, z: w.z + fz * 2 };
  if (l.pitch !== 0) {
    // Tilted: the same way round, higher or lower above the horizon.
    const dx = at.x - x;
    const dz = at.z - z;
    const flat = Math.hypot(dx, dz) || 1;
    const e = lookElevation(Math.atan2(at.y - y, flat), l.pitch);
    at.x = x + (dx / flat) * Math.cos(e) * 10;
    at.y = y + Math.sin(e) * 10;
    at.z = z + (dz / flat) * Math.cos(e) * 10;
  }
  return { x, y, z, at, first: false };
}
