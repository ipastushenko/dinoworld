/**
 * The old museum gone wild, in pieces any wall can use: vines hanging from the top of a wall,
 * ivy climbing it and the columns, thick roots coming out of the stone and hanging from the
 * ceiling; cobwebs (flat triangles the material draws the web on) and heaps of dust; the
 * torches' holders and their fire. The rotunda and the halls put them along their own walls.
 */
import { BufferGeometry, Float32BufferAttribute, SphereGeometry, Vector3 } from 'three';

import { type Part } from './mergeParts';

const LEAVES = ['#3f6b2a', '#4f7d32', '#5f8f3a', '#36592a', '#6b8f3a', '#4a6a2c'];
const STEM = '#4b5a2a';
const ROOT = ['#5b4330', '#4d3826', '#66503a'];
/** A little random numbers machine that gives the same numbers for the same name. */
export function dice(name: string) {
  let k = 7;
  for (const ch of name) k = (k * 31 + ch.charCodeAt(0)) % 2147483647;
  return () => {
    k = (k * 16807) % 2147483647;
    return k / 2147483647;
  };
}

export const pick = <T>(list: readonly T[], r: number): T =>
  list[Math.floor(r * list.length) % list.length] as T;

function hexColor(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Triangles with smooth normals and colours, gathered into one geometry. */
export class Mesher {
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
export function tube(m: Mesher, pts: Vector3[], r0: number, r1: number, color: string, radial = 5) {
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
export function leaf(
  m: Mesher,
  at: Vector3,
  dir: Vector3,
  face: Vector3,
  size: number,
  color: string,
) {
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
export function hangingVine(
  m: Mesher,
  top: Vector3,
  into: Vector3,
  len: number,
  rnd: () => number,
) {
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
export function climbingIvy(
  m: Mesher,
  foot: Vector3,
  into: Vector3,
  high: number,
  rnd: () => number,
  /** How far it wanders sideways (1: up to ~1.4 m). */
  spread = 1,
) {
  const along = new Vector3().crossVectors(into, UP).normalize();
  const phase = rnd() * 6;
  const drift = (rnd() - 0.5) * 1.6 * spread;
  const steps = Math.max(5, Math.round(high / 0.4));
  const pts: Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push(
      foot
        .clone()
        .addScaledVector(UP, high * t)
        .addScaledVector(along, (Math.sin(t * 5 + phase) * 0.6 + drift * t) * spread)
        .addScaledVector(into, 0.05),
    );
  }
  tube(m, pts, 0.05, 0.02, STEM, 4);
  pts.forEach((p) => {
    for (let k = 0; k < 3; k++) {
      const dir = new Vector3()
        .addScaledVector(UP, 0.4 + rnd() * 0.6)
        .addScaledVector(along, (rnd() - 0.5) * 2.2 * spread);
      const at = p.clone().addScaledVector(along, (rnd() - 0.5) * 0.5 * spread);
      leaf(m, at, dir, into, 0.3 + rnd() * 0.2, pick(LEAVES, rnd()));
    }
  });
}

/** Ivy winding round a column of radius `r` up to `high`. */
export function columnIvy(
  m: Mesher,
  x: number,
  z: number,
  r: number,
  high: number,
  rnd: () => number,
) {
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
export function root(m: Mesher, from: Vector3, into: Vector3, rnd: () => number) {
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
export function ceilingRoot(m: Mesher, top: Vector3, len: number, rnd: () => number) {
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
export interface Wall {
  /** A point on the wall's face at the floor, at the start, and the way the wall runs. */
  start: Vector3;
  run: Vector3;
  length: number;
  into: Vector3;
  /** Stretches along the wall (metres from the start) with an opening. */
  gaps: [number, number][];
}

/** Spots along a wall every `step` metres (a bit shaken), not in its doorways. */
export function spotsAlong(w: Wall, step: number, rnd: () => number): number[] {
  const out: number[] = [];
  for (let s = step * (0.3 + rnd() * 0.5); s < w.length - 1; s += step * (0.7 + rnd() * 0.6)) {
    if (s < 1) continue;
    if (w.gaps.some(([a, b]) => s > a && s < b)) continue;
    out.push(s);
  }
  return out;
}

export const at = (w: Wall, s: number, y: number, out = 0) =>
  w.start.clone().addScaledVector(w.run, s).setY(y).addScaledVector(w.into, out);

/**
 * Cobwebs: flat triangles with the web drawn on them by the material. `uv` is the place in
 * the triangle's plane measured from its hub (metres), so the threads run out from the hub.
 */
export class Webs {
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

const heap = (k: number) => {
  const g = new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(0.7 + k * 0.25, 0.22 + k * 0.05, 0.6 + k * 0.2);
  return g;
};
export const HEAPS = [0, 1, 2, 3].map(heap);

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
