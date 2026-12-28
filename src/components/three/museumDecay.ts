/**
 * The old museum gone wild: vines hanging from the walls, the arches and the balconies, ivy
 * climbing the walls and the columns, thick roots coming out of the stone and going into
 * the floor (all of these stay after a repair); and the dirt that a repair takes away:
 * cobwebs in the corners and under the balconies, fallen stones and heaps of dust, broken
 * wooden rails round the pedestals. Every pedestal also has cobwebs of its own until its
 * skeleton is whole: one goes with every bone put on.
 *
 * Everything is built into a few big geometries (one per material) from the plan alone:
 * the same museum every time.
 */
import { BufferGeometry, Euler, Float32BufferAttribute, SphereGeometry, Vector3 } from 'three';

import { BONE_PARTS, boneId, type FindId } from '@/game/finds';
import type { HallId } from '@/game/museum';
import type { Hall, MuseumPlan, Pedestal } from '@/game/museumLayout';
import type { Circle, Rect } from '@/game/world3d/geometry';

import { type Part } from './mergeParts';

const DOOR = 7;
const ARCH_TOP = 3.6 + DOOR / 2;
const GALLERY_WALL = 12.5;
const BALCONY_Y = 9.8;
const VAULT_R = 8;

const LEAVES = ['#3f6b2a', '#4f7d32', '#5f8f3a', '#36592a', '#6b8f3a', '#4a6a2c'];
const STEM = '#4b5a2a';
const ROOT = ['#5b4330', '#4d3826', '#66503a'];
const RAIL = ['#6a4b2e', '#5c4128', '#735235'];

/** A little random numbers machine that gives the same numbers for the same name. */
function dice(name: string) {
  let k = 7;
  for (const ch of name) k = (k * 31 + ch.charCodeAt(0)) % 2147483647;
  return () => {
    k = (k * 16807) % 2147483647;
    return k / 2147483647;
  };
}

const pick = <T>(list: readonly T[], r: number): T =>
  list[Math.floor(r * list.length) % list.length] as T;

function hexColor(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Triangles with smooth normals and colours, gathered into one geometry. */
class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  vertex(p: Vector3, n: Vector3, c: [number, number, number]) {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(...c);
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const UP = new Vector3(0, 1, 0);

/** A tube through the points, `r0` thick at the start and `r1` at the end. */
function tube(m: Mesher, pts: Vector3[], r0: number, r1: number, color: string, radial = 5) {
  const c = hexColor(color);
  const rings: { p: Vector3; n: Vector3 }[][] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)] ?? p;
    const b = pts[Math.min(pts.length - 1, i + 1)] ?? p;
    const t = b.clone().sub(a).normalize();
    const side = Math.abs(t.y) > 0.9 ? new Vector3(1, 0, 0) : UP;
    const n1 = new Vector3().crossVectors(t, side).normalize();
    const n2 = new Vector3().crossVectors(t, n1).normalize();
    const r = r0 + (r1 - r0) * (i / Math.max(1, pts.length - 1));
    const ring: { p: Vector3; n: Vector3 }[] = [];
    for (let k = 0; k < radial; k++) {
      const ang = (k / radial) * Math.PI * 2;
      const n = n1
        .clone()
        .multiplyScalar(Math.cos(ang))
        .add(n2.clone().multiplyScalar(Math.sin(ang)));
      ring.push({ p: p.clone().addScaledVector(n, r), n });
    }
    rings.push(ring);
  });
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i];
    const B = rings[i + 1];
    if (!A || !B) continue;
    for (let k = 0; k < radial; k++) {
      const a0 = A[k];
      const a1 = A[(k + 1) % radial];
      const b0 = B[k];
      const b1 = B[(k + 1) % radial];
      if (!a0 || !a1 || !b0 || !b1) continue;
      for (const v of [a0, b0, b1, a0, b1, a1]) m.vertex(v.p, v.n, c);
    }
  }
}

/** A leaf: a pointed blade from `at` along `dir`, lying across `face`, folded a little. */
function leaf(m: Mesher, at: Vector3, dir: Vector3, face: Vector3, size: number, color: string) {
  const c = hexColor(color);
  const d = dir.clone().normalize();
  const side = new Vector3()
    .crossVectors(d, face)
    .normalize()
    .multiplyScalar(size * 0.32);
  const lift = face
    .clone()
    .normalize()
    .multiplyScalar(size * 0.12);
  const tip = at.clone().addScaledVector(d, size);
  const mid = at
    .clone()
    .addScaledVector(d, size * 0.45)
    .add(lift);
  const l = mid.clone().add(side);
  const r = mid.clone().sub(side);
  const n = face.clone().normalize();
  for (const p of [at, l, tip, at, tip, r]) m.vertex(p, n, c);
}

/** Points along a quadratic curve and then straight on. */
function bend(a: Vector3, ctl: Vector3, b: Vector3, steps: number): Vector3[] {
  const out: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push(
      a
        .clone()
        .multiplyScalar(u * u)
        .addScaledVector(ctl, 2 * u * t)
        .addScaledVector(b, t * t),
    );
  }
  return out;
}

/** A vine hanging from `top` down `len` metres, swaying a little away from the wall. */
function hangingVine(m: Mesher, top: Vector3, into: Vector3, len: number, rnd: () => number) {
  const along = new Vector3().crossVectors(into, UP).normalize();
  const phase = rnd() * 6;
  const steps = Math.max(4, Math.round(len / 0.45));
  const pts: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push(
      top
        .clone()
        .addScaledVector(UP, -len * t)
        .addScaledVector(into, 0.12 * Math.sin(t * 3) + t * 0.35)
        .addScaledVector(along, Math.sin(t * 4 + phase) * 0.22),
    );
  }
  tube(m, pts, 0.05, 0.02, STEM, 4);
  pts.forEach((p, i) => {
    if (i === 0) return;
    for (let k = 0; k < 2; k++) {
      const out = new Vector3(rnd() - 0.5, rnd() - 0.8, rnd() - 0.5)
        .addScaledVector(into, 0.6)
        .normalize();
      const face = new Vector3(rnd() - 0.5, 0.6, rnd() - 0.5).addScaledVector(into, 1).normalize();
      leaf(m, p, out, face, 0.26 + rnd() * 0.22, pick(LEAVES, rnd()));
    }
  });
}

/** Ivy climbing a wall from the floor up to `high`, its leaves lying flat on the stone. */
function climbingIvy(m: Mesher, foot: Vector3, into: Vector3, high: number, rnd: () => number) {
  const along = new Vector3().crossVectors(into, UP).normalize();
  const phase = rnd() * 6;
  const drift = (rnd() - 0.5) * 1.6;
  const steps = Math.max(5, Math.round(high / 0.4));
  const pts: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push(
      foot
        .clone()
        .addScaledVector(UP, high * t)
        .addScaledVector(along, Math.sin(t * 5 + phase) * 0.6 + drift * t)
        .addScaledVector(into, 0.05),
    );
  }
  tube(m, pts, 0.05, 0.02, STEM, 4);
  pts.forEach((p) => {
    for (let k = 0; k < 3; k++) {
      const dir = new Vector3()
        .addScaledVector(UP, 0.4 + rnd() * 0.6)
        .addScaledVector(along, (rnd() - 0.5) * 2.2);
      const at = p.clone().addScaledVector(along, (rnd() - 0.5) * 0.5);
      leaf(m, at, dir, into, 0.3 + rnd() * 0.2, pick(LEAVES, rnd()));
    }
  });
}

/** Ivy winding round a column of radius `r` up to `high`. */
function columnIvy(m: Mesher, x: number, z: number, r: number, high: number, rnd: () => number) {
  const turns = 1.2 + rnd() * 0.8;
  const phase = rnd() * Math.PI * 2;
  const steps = Math.round(high / 0.35);
  const pts: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = phase + t * turns * Math.PI * 2;
    pts.push(new Vector3(x + Math.cos(a) * r, 0.6 + t * (high - 0.6), z + Math.sin(a) * r));
  }
  tube(m, pts, 0.045, 0.02, STEM, 4);
  pts.forEach((p) => {
    const face = new Vector3(p.x - x, 0, p.z - z).normalize();
    for (let k = 0; k < 3; k++) {
      const dir = new Vector3(rnd() - 0.5, 0.5 + rnd(), rnd() - 0.5);
      leaf(
        m,
        p.clone().addScaledVector(face, 0.03),
        dir,
        face,
        0.24 + rnd() * 0.14,
        pick(LEAVES, rnd()),
      );
    }
  });
}

/** A thick root coming out of the wall at `from`, bending down and going into the floor. */
function root(m: Mesher, from: Vector3, into: Vector3, rnd: () => number) {
  const along = new Vector3().crossVectors(into, UP).normalize();
  const reach = 0.8 + rnd() * 1.2;
  const sway = (rnd() - 0.5) * 1.2;
  const ground = from.clone().setY(0.06).addScaledVector(into, reach).addScaledVector(along, sway);
  const ctl = from
    .clone()
    .addScaledVector(into, reach * 0.9)
    .addScaledVector(UP, 0.2);
  const pts = bend(from.clone().addScaledVector(into, -0.15), ctl, ground, 9);
  const end = ground
    .clone()
    .addScaledVector(into, 0.6 + rnd() * 0.6)
    .addScaledVector(along, sway * 0.4)
    .setY(-0.08);
  pts.push(ground.clone().lerp(end, 0.5).setY(0.04), end);
  const thick = 0.16 + rnd() * 0.12;
  const color = pick(ROOT, rnd());
  tube(m, pts, thick, 0.03, color, 6);
  // A thinner root or two branching off on the way down.
  for (let b = 0; b < 2; b++) {
    const start = pts[3 + b * 3];
    if (!start) continue;
    const dir = new Vector3(rnd() - 0.5, -1, rnd() - 0.5).addScaledVector(along, (rnd() - 0.5) * 2);
    const fall = Math.max(0.3, start.y);
    const tip = start
      .clone()
      .addScaledVector(dir.normalize(), fall * 1.1)
      .setY(-0.05);
    tube(
      m,
      bend(start, start.clone().addScaledVector(dir, fall * 0.3), tip, 5),
      thick * 0.45,
      0.015,
      color,
      4,
    );
  }
}

/** A thin root hanging from a crack in the ceiling. */
function ceilingRoot(m: Mesher, top: Vector3, len: number, rnd: () => number) {
  const pts: Vector3[] = [];
  const dx = (rnd() - 0.5) * 0.8;
  const dz = (rnd() - 0.5) * 0.8;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(top.clone().add(new Vector3(dx * t * t, -len * t, dz * t * t)));
  }
  tube(m, pts, 0.05, 0.012, pick(ROOT, rnd()), 4);
}

/** One wall of a room: where it runs, which way is into the room, and its doorways. */
interface Wall {
  /** A point on the wall's face at the floor, at the start, and the way the wall runs. */
  start: Vector3;
  run: Vector3;
  length: number;
  into: Vector3;
  /** Stretches along the wall (metres from the start) with an opening. */
  gaps: [number, number][];
}

interface Room {
  zone: HallId;
  rect: Rect;
  height: number;
  walls: Wall[];
}

function rectWalls(
  r: Rect,
  gaps: Partial<Record<'w' | 'e' | 's' | 'n', [number, number][]>>,
): Wall[] {
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  return [
    // West wall (x = minX), running north; into the room is +x.
    {
      start: new Vector3(r.minX, 0, r.minZ),
      run: new Vector3(0, 0, 1),
      length: d,
      into: new Vector3(1, 0, 0),
      gaps: gaps.w ?? [],
    },
    {
      start: new Vector3(r.maxX, 0, r.minZ),
      run: new Vector3(0, 0, 1),
      length: d,
      into: new Vector3(-1, 0, 0),
      gaps: gaps.e ?? [],
    },
    {
      start: new Vector3(r.minX, 0, r.minZ),
      run: new Vector3(1, 0, 0),
      length: w,
      into: new Vector3(0, 0, 1),
      gaps: gaps.s ?? [],
    },
    {
      start: new Vector3(r.minX, 0, r.maxZ),
      run: new Vector3(1, 0, 0),
      length: w,
      into: new Vector3(0, 0, -1),
      gaps: gaps.n ?? [],
    },
  ];
}

/** The rooms of the museum with their walls and doorways. */
function roomsOf(plan: MuseumPlan): Room[] {
  const rooms: Room[] = [];
  const margin = 0.9;
  for (const h of plan.halls) {
    const r = h.rect;
    if (h.side === 0) {
      const w = r.maxX - r.minX;
      rooms.push({
        zone: h.id,
        rect: r,
        height: h.height,
        walls: rectWalls(r, {
          s: [[w / 2 - DOOR / 2 - margin, w / 2 + DOOR / 2 + margin]],
          n: [[w / 2 - plan.gallery.maxX - margin, w / 2 + plan.gallery.maxX + margin]],
        }),
      });
      continue;
    }
    const door: [number, number] = [
      h.door.z - r.minZ - DOOR / 2 - margin,
      h.door.z - r.minZ + DOOR / 2 + margin,
    ];
    rooms.push({
      zone: h.id,
      rect: r,
      height: h.height,
      walls: rectWalls(r, h.side > 0 ? { w: [door] } : { e: [door] }),
    });
  }
  return rooms;
}

/** Spots along a wall every `step` metres (a bit shaken), not in its doorways. */
function spotsAlong(w: Wall, step: number, rnd: () => number): number[] {
  const out: number[] = [];
  for (let s = step * (0.3 + rnd() * 0.5); s < w.length - 1; s += step * (0.7 + rnd() * 0.6)) {
    if (s < 1) continue;
    if (w.gaps.some(([a, b]) => s > a && s < b)) continue;
    out.push(s);
  }
  return out;
}

const at = (w: Wall, s: number, y: number, out = 0) =>
  w.start.clone().addScaledVector(w.run, s).setY(y).addScaledVector(w.into, out);

/** The zone of a point in the gallery: the hall whose doorway is nearest (that repair cleans it). */
function galleryZone(plan: MuseumPlan, x: number, z: number): HallId {
  let best: Hall | undefined;
  let far = Infinity;
  for (const h of plan.halls) {
    if (h.side === 0) continue;
    const d = Math.abs(h.door.z - z) + (Math.sign(x) === h.side ? 0 : 6);
    if (d < far) {
      far = d;
      best = h;
    }
  }
  return best?.id ?? 'entrance';
}

/** The columns along the gallery (as museumShapes puts them). */
function galleryColumns(plan: MuseumPlan): { x: number; z: number }[] {
  const g = plan.gallery;
  const doors = plan.halls.filter((h) => h.side !== 0).map((h) => h.door.z);
  const out: { x: number; z: number }[] = [];
  for (let z = 6; z < g.maxZ - 3; z += 8)
    for (const s of [-1, 1]) {
      if (doors.some((d) => Math.abs(d - z) < DOOR / 2 + 1.2)) continue;
      out.push({ x: s * (g.maxX - 2.2), z });
    }
  return out;
}

const grown = new WeakMap<MuseumPlan, Map<boolean, BufferGeometry>>();

/** Vines, ivy and roots everywhere: they stay whatever is repaired (built once, kept). */
export function growthGeometry(plan: MuseumPlan, rich: boolean): BufferGeometry {
  let byRich = grown.get(plan);
  if (!byRich) {
    byRich = new Map();
    grown.set(plan, byRich);
  }
  let g = byRich.get(rich);
  if (!g) {
    g = buildGrowth(plan, rich);
    byRich.set(rich, g);
  }
  return g;
}

function buildGrowth(plan: MuseumPlan, rich: boolean): BufferGeometry {
  const m = new Mesher();
  const more = rich ? 1 : 0.55;
  for (const room of roomsOf(plan)) {
    const rnd = dice(`growth-${room.zone}`);
    const hall = plan.halls.find((h) => h.id === room.zone);
    for (const w of room.walls) {
      // Curtains of vines from the top of the walls.
      for (const s of spotsAlong(w, 1.7, rnd)) {
        if (rnd() > 0.85 * more) continue;
        const len = 2 + rnd() * Math.min(8, room.height * 0.6);
        hangingVine(m, at(w, s, room.height - 0.35, 0.25), w.into, len, rnd);
      }
      for (const s of spotsAlong(w, 2.6, rnd)) {
        if (rnd() > 0.75 * more) continue;
        climbingIvy(m, at(w, s, 0), w.into, 3 + rnd() * 7, rnd);
      }
      for (const s of spotsAlong(w, 6, rnd)) {
        if (rnd() > 0.6) continue;
        root(m, at(w, s, 1.6 + rnd() * 3.5), w.into, rnd);
      }
    }
    // Thick vines framing the high windows.
    if (hall && hall.side !== 0) {
      const wallX = hall.side < 0 ? hall.rect.minX : hall.rect.maxX;
      const into = new Vector3(hall.side < 0 ? 1 : -1, 0, 0);
      for (let z = hall.rect.minZ + 5; z < hall.rect.maxZ - 3; z += 8)
        for (const dz of [-1.7, 1.7])
          if (rnd() < 0.8 * more)
            hangingVine(
              m,
              new Vector3(wallX + into.x * 0.3, hall.height - 1.3, z + dz),
              into,
              2 + rnd() * 3,
              rnd,
            );
    }
    // Roots hanging from cracks in the ceiling.
    const r = room.rect;
    for (let i = 0; i < 4 * more; i++)
      ceilingRoot(
        m,
        new Vector3(
          r.minX + 3 + rnd() * (r.maxX - r.minX - 6),
          room.height - 0.2,
          r.minZ + 3 + rnd() * (r.maxZ - r.minZ - 6),
        ),
        0.8 + rnd() * 1.8,
        rnd,
      );
  }
  // The gallery: vines from the balconies and the vault, over the doorways, ivy on the
  // columns and on the walls behind them.
  const g = plan.gallery;
  const rnd = dice('growth-gallery');
  for (const s of [-1, 1]) {
    const into = new Vector3(-s, 0, 0);
    const edge = s * (g.maxX - 2.2 - 0.45);
    for (let z = 2; z < g.maxZ - 2; z += 1.1 + rnd() * 1.2) {
      if (rnd() > 0.75 * more) continue;
      hangingVine(m, new Vector3(edge, BALCONY_Y - 0.2, z), into, 1.5 + rnd() * 3, rnd);
    }
    for (let z = 3; z < g.maxZ - 3; z += 3 + rnd() * 3) {
      if (rnd() > 0.7 * more) continue;
      climbingIvy(m, new Vector3(s * (g.maxX - 0.02), 0, z), into, 3 + rnd() * 5.5, rnd);
    }
    for (let z = 5; z < g.maxZ - 5; z += 11 + rnd() * 6)
      root(m, new Vector3(s * g.maxX, 1.5 + rnd() * 3, z), into, rnd);
  }
  for (let z = 4; z < g.maxZ - 4; z += 3 + rnd() * 3) {
    if (rnd() > 0.7 * more) continue;
    const x = (rnd() - 0.5) * 9;
    const top = GALLERY_WALL + Math.sqrt(VAULT_R * VAULT_R - x * x) - 0.3;
    hangingVine(
      m,
      new Vector3(x, top, z),
      new Vector3(-Math.sign(x) || 1, 0, 0),
      2 + rnd() * 3.5,
      rnd,
    );
  }
  for (const h of plan.halls) {
    if (h.side === 0) continue;
    const x = h.door.x - h.side * 0.75;
    for (const dz of [-1.6, -0.2, 1.4])
      if (rnd() < 0.85)
        hangingVine(
          m,
          new Vector3(x, ARCH_TOP - 0.25, h.door.z + dz),
          new Vector3(-h.side, 0, 0),
          0.9 + rnd() * 1.4,
          rnd,
        );
  }
  for (const c of galleryColumns(plan))
    if (rnd() < 0.6 * more) columnIvy(m, c.x, c.z, 0.62, 3 + rnd() * 5, rnd);
  // Ivy on the entrance hall's columns too.
  const e = plan.halls[0];
  if (e)
    for (const x of [-11, 11])
      for (const z of [-16, -6]) if (rnd() < 0.6) columnIvy(m, x, z, 0.72, 4 + rnd() * 5, rnd);
  return m.geometry();
}

/**
 * Cobwebs: flat triangles with the web drawn on them by the material. `uv` is the place in
 * the triangle's plane measured from its hub (metres), so the threads run out from the hub.
 */
class Webs {
  pos: number[] = [];
  uv: number[] = [];
  seed: number[] = [];
  add(a: Vector3, b: Vector3, c: Vector3, seed: number) {
    const hub = a
      .clone()
      .add(b)
      .add(c)
      .multiplyScalar(1 / 3);
    const x = b.clone().sub(a).normalize();
    const n = new Vector3().crossVectors(x, c.clone().sub(a)).normalize();
    const y = new Vector3().crossVectors(n, x);
    for (const p of [a, b, c]) {
      const d = p.clone().sub(hub);
      this.pos.push(p.x, p.y, p.z);
      this.uv.push(d.dot(x), d.dot(y));
      this.seed.push(seed);
    }
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('seed', new Float32BufferAttribute(this.seed, 1));
    return g;
  }
}

/** Is this part of the museum still dirty? (A hall is until repaired; the entrance until the first repair.) */
export function dirtyZones(plan: MuseumPlan, open: readonly HallId[]): Set<HallId> {
  const out = new Set<HallId>();
  for (const h of plan.halls) if (!open.includes(h.id)) out.add(h.id);
  if (open.length <= 1) out.add('entrance');
  return out;
}

/** The pedestal's five cobwebs: one on the plaque, one on each corner of the top slab. */
function pedestalWebs(webs: Webs, p: Pedestal, count: number, rnd: () => number) {
  const { x, z, len, wide } = p;
  const top = 1.14;
  const pieces: (() => void)[] = [
    () => {
      // Over the plaque's top corner (the plaque leans back a little).
      const tilt = new Euler(-0.25, 0, 0);
      const pz = z - wide / 2 - 0.05;
      const pt = (lx: number, ly: number) =>
        new Vector3(lx, ly, -0.04).applyEuler(tilt).add(new Vector3(x, 0.62, pz));
      webs.add(pt(-0.55, 0.27), pt(0.1, 0.27), pt(-0.55, -0.2), rnd());
    },
    ...[
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([sx = 1, sz = 1]) => () => {
      const cx = x + (sx * len) / 2;
      const cz = z + (sz * wide) / 2;
      const s = 0.45 + rnd() * 0.35;
      // Standing on the slab's corner: one side along the slab, one up.
      webs.add(
        new Vector3(cx, top, cz - sz * 0.02),
        new Vector3(cx - sx * s * 1.3, top, cz - sz * 0.02),
        new Vector3(cx - sx * 0.05, top + s, cz - sz * 0.02),
        rnd(),
      );
    }),
  ];
  pieces.slice(0, count).forEach((f) => {
    f();
  });
}

/** All the cobwebs: in dirty corners, under dirty balconies and on unfinished pedestals. */
export function webGeometry(
  plan: MuseumPlan,
  dirty: ReadonlySet<HallId>,
  placed: Partial<Record<FindId, true>>,
): BufferGeometry {
  const webs = new Webs();
  for (const room of roomsOf(plan)) {
    if (!dirty.has(room.zone)) continue;
    const rnd = dice(`webs-${room.zone}`);
    const r = room.rect;
    const y = room.height - 0.15;
    for (const [cx, cz, sx, sz] of [
      [r.minX, r.minZ, 1, 1],
      [r.maxX, r.minZ, -1, 1],
      [r.minX, r.maxZ, 1, -1],
      [r.maxX, r.maxZ, -1, -1],
    ] as const) {
      // A big web across the top of every corner, and a small one low down in some.
      const s = 1.4 + rnd() * 1.4;
      webs.add(
        new Vector3(cx + sx * s, y, cz + sz * 0.02),
        new Vector3(cx + sx * 0.02, y, cz + sz * s),
        new Vector3(cx + sx * 0.02, y - s * 1.1, cz + sz * 0.02),
        rnd(),
      );
      if (rnd() < 0.6) {
        const l = 0.5 + rnd() * 0.5;
        webs.add(
          new Vector3(cx + sx * l, 0.03, cz + sz * 0.03),
          new Vector3(cx + sx * 0.03, l, cz + sz * 0.03),
          new Vector3(cx + sx * 0.03, 0.03, cz + sz * l),
          rnd(),
        );
      }
    }
    // Webs along the top of the walls, between the wall and the ceiling.
    for (const w of room.walls)
      for (const s of spotsAlong(w, 7, rnd)) {
        if (rnd() > 0.5) continue;
        const size = 0.9 + rnd() * 1.1;
        const a = at(w, s - size, y, 0.03);
        const b = at(w, s + size, y, 0.03);
        const c = at(w, s, y - 0.1, size * 0.9);
        webs.add(a, b, c, rnd());
      }
  }
  // Under the gallery's balconies, between a column and the balcony.
  const rnd = dice('webs-gallery');
  for (const c of galleryColumns(plan)) {
    if (!dirty.has(galleryZone(plan, c.x, c.z)) || rnd() > 0.7) continue;
    const dz = rnd() < 0.5 ? -1 : 1;
    const s = 1.6 + rnd() * 1.4;
    webs.add(
      new Vector3(c.x, BALCONY_Y - 0.25, c.z + dz * 0.7),
      new Vector3(c.x, BALCONY_Y - 0.25, c.z + dz * (0.7 + s)),
      new Vector3(c.x, BALCONY_Y - 0.25 - s, c.z + dz * 0.7),
      rnd(),
    );
  }
  // Over the doorways on the gallery side, in the corners of the arch.
  for (const h of plan.halls) {
    if (h.side === 0 || !dirty.has(h.id)) continue;
    const x = h.door.x - h.side * 0.66;
    for (const s of [-1, 1]) {
      const z0 = h.door.z + s * (DOOR / 2 - 0.05);
      const k = 0.9 + rnd() * 0.6;
      webs.add(
        new Vector3(x, 3.6 + k * 1.6, z0),
        new Vector3(x, 3.6, z0),
        new Vector3(x, 3.6 + k * 0.4, z0 - s * k),
        rnd(),
      );
    }
  }
  // Every pedestal: as many webs as bones still missing.
  for (const h of plan.halls)
    for (const p of h.pedestals) {
      const missing = BONE_PARTS.filter((part) => placed[boneId(p.species, part)] !== true).length;
      if (missing > 0) pedestalWebs(webs, p, missing, dice(`pw-${p.species}`));
    }
  return webs.geometry();
}

/** A post and two rails round every pedestal (old wood); in a dirty hall some are broken. */
function rails(parts: Part[], p: Pedestal, broken: boolean, rnd: () => number) {
  const { x, z, len, wide } = p;
  const ox = len / 2 + 0.9;
  const oz = wide / 2 + 0.9;
  const along = Math.max(1, Math.ceil((2 * ox) / 3.2));
  const across = Math.max(1, Math.ceil((2 * oz) / 3.2));
  const corners: [number, number][] = [];
  for (let i = 0; i < along; i++) corners.push([-ox + (2 * ox * i) / along, -oz]);
  for (let i = 0; i < across; i++) corners.push([ox, -oz + (2 * oz * i) / across]);
  for (let i = 0; i < along; i++) corners.push([ox - (2 * ox * i) / along, oz]);
  for (let i = 0; i < across; i++) corners.push([-ox, oz - (2 * oz * i) / across]);
  // Which stretch is broken (one rail hanging off one nail), and which post leans.
  const snap = broken ? Math.floor(rnd() * corners.length) : -1;
  const lean = broken ? Math.floor(rnd() * corners.length) : -1;
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % corners.length] ?? [ax, az];
    const tilt = i === lean ? 0.18 : 0;
    parts.push(
      {
        size: [0.13, 1.05, 0.13],
        position: [x + ax, 0.52, z + az],
        rotation: [tilt, 0, tilt * 0.5],
        color: pick(RAIL, rnd()),
      },
      { size: [0.17, 0.05, 0.17], position: [x + ax, 1.06, z + az], color: '#4e3520' },
    );
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    const l = Math.hypot(bx - ax, bz - az);
    const turn = Math.atan2(-(bz - az), bx - ax);
    if (i === snap) {
      // The top rail hangs down from one end; the lower one lies on the floor.
      parts.push(
        {
          size: [l, 0.1, 0.06],
          position: [x + ax + (bx - ax) * 0.5, 0.65, z + az + (bz - az) * 0.5],
          rotation: [0, turn, -0.55],
          color: pick(RAIL, rnd()),
        },
        {
          size: [l * 0.6, 0.08, 0.06],
          position: [x + mx, 0.05, z + mz + 0.3],
          rotation: [Math.PI / 2, turn + 0.4, 0],
          color: pick(RAIL, rnd()),
        },
      );
      return;
    }
    for (const [y, h] of [
      [0.95, 0.1],
      [0.5, 0.08],
    ] as const)
      parts.push({
        size: [l, h, 0.06],
        position: [x + mx, y + (rnd() - 0.5) * 0.03, z + mz],
        rotation: [0, turn, (rnd() - 0.5) * 0.02],
        color: pick(RAIL, rnd()),
      });
  });
}

const heap = (k: number) => {
  const g = new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(0.7 + k * 0.25, 0.22 + k * 0.05, 0.6 + k * 0.2);
  return g;
};
const HEAPS = [0, 1, 2, 3].map(heap);

/**
 * What a repair takes away, and what is not the same in every visit: the wooden rails
 * (broken in dirty halls) and the heaps of dust (for the decor material), the fallen
 * stones (for the stone one).
 */
export function decayGeometry(
  plan: MuseumPlan,
  dirty: ReadonlySet<HallId>,
): { decor: Part[]; stone: Part[]; heaps: Circle[] } {
  const decor: Part[] = [];
  const stone: Part[] = [];
  /** Where the fallen stones lie (the hero walks round them). */
  const heaps: Circle[] = [];
  for (const h of plan.halls) {
    const rnd = dice(`rails-${h.id}`);
    for (const p of h.pedestals) rails(decor, p, dirty.has(h.id) && rnd() < 0.45, rnd);
  }
  const fallen = (x: number, z: number, rnd: () => number, many: number) => {
    heaps.push({ x, z, r: 0.9 });
    for (let i = 0; i < many; i++) {
      const s = 0.25 + rnd() * 0.55;
      stone.push({
        block: Math.floor(rnd() * 8),
        size: [s * 1.4, s * 0.7, s],
        position: [x + (rnd() - 0.5) * 1.6, s * 0.3, z + (rnd() - 0.5) * 1.6],
        rotation: [(rnd() - 0.5) * 0.5, rnd() * 3, (rnd() - 0.5) * 0.5],
        color: rnd() < 0.5 ? '#9d917c' : '#a99a80',
      });
    }
    decor.push({
      geometry: pick(HEAPS, rnd()),
      position: [x, 0, z],
      rotation: [0, rnd() * 3, 0],
      color: rnd() < 0.5 ? '#8a7e6a' : '#7d7261',
    });
  };
  for (const room of roomsOf(plan)) {
    if (!dirty.has(room.zone)) continue;
    const rnd = dice(`dust-${room.zone}`);
    const r = room.rect;
    // Dust in every corner, and stones fallen from the walls here and there.
    for (const [cx, cz, sx, sz] of [
      [r.minX, r.minZ, 1, 1],
      [r.maxX, r.minZ, -1, 1],
      [r.minX, r.maxZ, 1, -1],
      [r.maxX, r.maxZ, -1, -1],
    ] as const)
      decor.push({
        geometry: pick(HEAPS, rnd()),
        position: [cx + sx * 0.7, 0, cz + sz * 0.7],
        rotation: [0, rnd() * 3, 0],
        color: '#857a66',
      });
    for (const w of room.walls)
      for (const s of spotsAlong(w, 9, rnd))
        if (rnd() < 0.5) fallen(...xz(at(w, s, 0, 0.9)), rnd, 2 + Math.floor(rnd() * 3));
  }
  const g = plan.gallery;
  const rnd = dice('dust-gallery');
  for (const s of [-1, 1])
    for (let z = 4; z < g.maxZ - 3; z += 7 + rnd() * 6) {
      const x = s * (g.maxX - 1.1);
      if (!dirty.has(galleryZone(plan, x, z)) || rnd() < 0.35) continue;
      if (plan.halls.some((h) => h.side === s && Math.abs(h.door.z - z) < DOOR / 2 + 1)) continue;
      fallen(x, z, rnd, 2 + Math.floor(rnd() * 3));
    }
  return { decor, stone, heaps };
}

const xz = (p: Vector3): [number, number] => [p.x, p.z];

/** Old rugs, worn through in places: at the entrance, along the gallery and in each doorway. */
export function carpets(plan: MuseumPlan, decor: Part[]) {
  const rug = (x: number, z: number, w: number, d: number, seed: string) => {
    const rnd = dice(seed);
    const red = rnd() < 0.5 ? '#6e2a22' : '#5d2a2e';
    decor.push({ size: [w, 0.02, d], position: [x, 0.01, z], color: red });
    const b = 0.22;
    for (const [px, pz, sx, sz] of [
      [x, z - d / 2 + b * 1.5, w - b * 2, b],
      [x, z + d / 2 - b * 1.5, w - b * 2, b],
      [x - w / 2 + b * 1.5, z, b, d - b * 2],
      [x + w / 2 - b * 1.5, z, b, d - b * 2],
    ] as const)
      decor.push({ size: [sx, 0.02, sz], position: [px, 0.02, pz], color: '#a8793a' });
    // A pattern of diamonds down the middle, and thin worn patches.
    const n = Math.max(1, Math.floor(Math.max(w, d) / 2.2));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      decor.push({
        size: [0.5, 0.02, 0.5],
        position: [x + (w > d ? t * w : 0), 0.02, z + (w > d ? 0 : t * d)],
        rotation: [0, Math.PI / 4, 0],
        color: '#b88a44',
      });
    }
    for (let i = 0; i < 2 + n; i++) {
      const s = 0.3 + rnd() * 0.6;
      decor.push({
        size: [s, 0.02, s * (0.5 + rnd())],
        position: [x + (rnd() - 0.5) * (w - 1), 0.025, z + (rnd() - 0.5) * (d - 1)],
        rotation: [0, rnd() * 3, 0],
        color: '#8a6450',
      });
    }
  };
  const e = plan.halls[0];
  if (e) rug(0, e.rect.minZ + 4.5, 3.6, 5.5, 'rug-entrance');
  const g = plan.gallery;
  for (let z = 3; z < g.maxZ - 6; z += 22) rug(0, z + 7, 2.8, 14, `rug-g${z}`);
  for (const h of plan.halls) {
    if (h.side === 0) continue;
    rug(h.door.x + h.side * 3.8, h.door.z, 5.2, 3.4, `rug-${h.id}`);
  }
}

/** Old wooden props holding up the walls: a post, a slanting brace and a beam under the cornice. */
export function props(plan: MuseumPlan, decor: Part[]) {
  const g = plan.gallery;
  const doors = plan.halls.filter((h) => h.side !== 0);
  const rnd = dice('props');
  const wood = () => pick(['#7a5a3a', '#6d4f32', '#856241'], rnd());
  for (const s of [-1, 1])
    for (let z = 10; z < g.maxZ - 4; z += 24) {
      if (doors.some((h) => h.side === s && Math.abs(h.door.z - z) < DOOR / 2 + 2)) continue;
      const wx = s * (g.maxX - 0.2);
      decor.push(
        { size: [0.3, 7, 0.3], position: [wx, 3.5, z], color: wood() },
        { size: [0.34, 0.3, 3.4], position: [wx, 7.1, z], color: wood() },
        // The brace from the floor to the post.
        {
          size: [0.24, 5.6, 0.24],
          position: [wx - s * 1.0, 2.6, z],
          rotation: [0, 0, s * 0.42],
          color: wood(),
        },
        { size: [0.5, 0.18, 0.5], position: [wx - s * 2.1, 0.09, z], color: wood() },
      );
    }
  const e = plan.halls[0];
  if (e)
    for (const x of [-1, 1]) {
      const wx = x * (e.rect.maxX - 0.2);
      decor.push(
        { size: [0.3, 6, 0.3], position: [wx, 3, -12], color: wood() },
        {
          size: [0.24, 5, 0.24],
          position: [wx - x * 0.9, 2.3, -12],
          rotation: [0, 0, x * 0.42],
          color: wood(),
        },
      );
    }
}

/** A torch on the wall: where its flame burns and which way the wall faces. */
export interface Torch {
  x: number;
  y: number;
  z: number;
  /** Out of the wall (unit, along x or z). */
  ox: number;
  oz: number;
}

/** The iron holder, the stick and the tarred head of a torch (the flame is drawn apart). */
export function torchHolder(t: Torch, decor: Part[]) {
  const iron = '#2e2a26';
  const lean = 0.34;
  // The stick leans out of the wall: its top is the flame's foot.
  const dir = new Vector3(t.ox * Math.sin(lean), Math.cos(lean), t.oz * Math.sin(lean));
  const head = new Vector3(t.x, t.y, t.z).addScaledVector(dir, -0.1);
  const mid = head.clone().addScaledVector(dir, -0.35);
  const rot: [number, number, number] = t.ox !== 0 ? [0, 0, -t.ox * lean] : [t.oz * lean, 0, 0];
  const wall = new Vector3(t.x - t.ox * 0.55, t.y - 0.45, t.z - t.oz * 0.55);
  decor.push(
    // The plate on the wall and the arm holding the ring.
    {
      size: [t.ox !== 0 ? 0.06 : 0.26, 0.42, t.oz !== 0 ? 0.06 : 0.26],
      position: [wall.x, wall.y, wall.z],
      color: iron,
    },
    {
      size: [t.ox !== 0 ? 0.42 : 0.06, 0.06, t.oz !== 0 ? 0.42 : 0.06],
      position: [wall.x + t.ox * 0.21, wall.y - 0.08, wall.z + t.oz * 0.21],
      color: iron,
    },
    {
      size: [0.18, 0.05, 0.18],
      position: [mid.x, mid.y - 0.05, mid.z],
      rotation: rot,
      color: iron,
    },
    { size: [0.07, 0.75, 0.07], position: [mid.x, mid.y, mid.z], rotation: rot, color: '#5a3c22' },
    {
      size: [0.16, 0.2, 0.16],
      position: [head.x, head.y, head.z],
      rotation: rot,
      color: '#231a12',
    },
  );
}

/** Bits of a torch's fire, as the shader tells them apart (the `kind` attribute). */
export const FIRE = { glow: 0, smoke: 1, flame: 2, core: 3, ember: 4, spark: 5 } as const;
/** Sparks and smoke puffs over each torch. */
const SPARKS = 7;
const PUFFS = 4;

/**
 * The fire of the torches: soft sheets that the shader turns to face the camera (so no flat
 * sheet is ever seen edge on): a warm glow round the flame, smoke rising over it, the flame and
 * its hot core, the glowing pitch of the torch's head and sparks flying up. All torches in one
 * geometry; each bit knows its torch's number (seed) and its own (index).
 */
export function flameGeometry(torches: readonly Torch[]): BufferGeometry {
  const center: number[] = [];
  const corner: number[] = [];
  const kind: number[] = [];
  const seed: number[] = [];
  const index: number[] = [];
  const quad = (x: number, y: number, z: number, k: number, sd: number, i: number) => {
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      center.push(x, y, z);
      corner.push(u, v);
      kind.push(k);
      seed.push(sd);
      index.push(i);
    }
  };
  torches.forEach((t, n) => {
    const sd = n * 1.37;
    // The order matters only for the smoke (the rest just adds light).
    quad(t.x, t.y - 0.25, t.z, FIRE.glow, sd, 0);
    for (let i = 0; i < PUFFS; i++) quad(t.x, t.y + 0.45, t.z, FIRE.smoke, sd, i);
    quad(t.x, t.y - 0.07, t.z, FIRE.flame, sd, 0);
    quad(t.x, t.y - 0.05, t.z, FIRE.core, sd, 0);
    quad(t.x - t.ox * 0.03, t.y - 0.1, t.z - t.oz * 0.03, FIRE.ember, sd, 0);
    for (let i = 0; i < SPARKS; i++) quad(t.x, t.y + 0.1, t.z, FIRE.spark, sd, i);
  });
  const g = new BufferGeometry();
  // `position` is the bit's centre too (three wants one; the shader builds the corners).
  g.setAttribute('position', new Float32BufferAttribute(center, 3));
  g.setAttribute('corner', new Float32BufferAttribute(corner, 2));
  g.setAttribute('kind', new Float32BufferAttribute(kind, 1));
  g.setAttribute('seed', new Float32BufferAttribute(seed, 1));
  g.setAttribute('index', new Float32BufferAttribute(index, 1));
  return g;
}

/** How a torch's light breathes (the same in the shaders and for the real lights). */
export function flicker(t: number, seed: number): number {
  return 0.86 + 0.09 * Math.sin(t * 9.1 + seed) + 0.05 * Math.sin(t * 23.7 + seed * 3.1);
}

/**
 * Ivy on the museum's front in the valley and vines hanging from the stone over the columns
 * (facing +z like the facade; the doorway and the torches by it are left clear).
 */
export function facadeGrowthGeometry(w: number, d: number): BufferGeometry {
  const m = new Mesher();
  const rnd = dice('facade');
  const front = d / 2;
  const wallFace = front - 4 + 0.5;
  const into = new Vector3(0, 0, 1);
  for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 2.2 + rnd() * 2) {
    if (Math.abs(x) < 4.8 || rnd() < 0.3) continue;
    climbingIvy(m, new Vector3(x, 0.8, wallFace), into, 3 + rnd() * 6, rnd);
  }
  for (let x = -w / 2 + 1; x < w / 2 - 1; x += 1.2 + rnd() * 1.6) {
    if (rnd() < 0.35) continue;
    hangingVine(m, new Vector3(x, 0.8 + 10.3, front - 0.65), into, 1.2 + rnd() * 2.6, rnd);
  }
  return m.geometry();
}
