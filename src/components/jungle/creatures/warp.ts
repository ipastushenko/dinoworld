import { Matrix3, Vector3 } from 'three';

import type { Claw, CreatureDesc, Eye, Shape, TeethRow, TubePoint, V3 } from './species';

/**
 * Reshaping a finished animal into another: every bone can be made longer or shorter, thicker
 * or thinner, and tipped up or down; the body's soft parts, eyes, teeth and claws follow their
 * bones. A point between two joints slides along the bone as it grows, and keeps its distance
 * from the bone scaled by the thickness. This is how one T-rex becomes an allosaurus, a raptor or
 * an iguanodon, and one diplodocus a brachiosaurus or a stegosaurus' body.
 *
 * Rules are found by the bone's name: the exact name, then the name without its side (L/R),
 * then a prefix with a star ("tail*", "neck*"), then a group: "@hind" (hip, knee, ankle, foot,
 * toe), "@front" (shoulder, elbow, wrist, hand), "@tail", "@neck", "@head" (head, jaw, brows).
 */

export type Scale = number | V3;

export interface Warp {
  /** How long the bone is: the offset from its parent joint, scaled (per axis if a triple). */
  len?: Record<string, Scale>;
  /** How thick the flesh round the bone is (radii and distances from the bone). */
  thick?: Record<string, Scale>;
  /**
   * Tipping the bone (its offset from the parent) and all below it around the side axis
   * (radians): + turns a forward-pointing part up, a backward-pointing one (a tail) down.
   */
  pitch?: Record<string, number>;
  /**
   * Turning the bone and all below it round the forward axis (radians), mirrored for the right
   * side: + swings a left leg out sideways (legs into flippers).
   */
  roll?: Record<string, number>;
}

const GROUPS: Record<string, readonly string[]> = {
  '@hind': ['hip', 'knee', 'ankle', 'foot', 'toe'],
  '@front': ['shoulder', 'elbow', 'wrist', 'hand', 'handTip'],
  '@tail': ['tail'],
  '@neck': ['neck'],
  '@head': ['head', 'jaw', 'brow'],
};

const side = (n: string) => (/[a-z0-9][LR]$/.test(n) ? n.slice(0, -1) : n);

function rule<T>(map: Record<string, T> | undefined, name: string): T | undefined {
  if (!map) return undefined;
  if (map[name] !== undefined) return map[name];
  const s = side(name);
  if (map[s] !== undefined) return map[s];
  for (const [k, v] of Object.entries(map)) {
    if (k.endsWith('*') && name.startsWith(k.slice(0, -1))) return v;
  }
  for (const [k, v] of Object.entries(map)) {
    const g = GROUPS[k];
    if (
      g?.some(
        (base) =>
          s === base ||
          (base === 'tail' && s.startsWith('tail')) ||
          (base === 'neck' && s.startsWith('neck')),
      )
    )
      return v;
  }
  return undefined;
}

const vec = (s: Scale | undefined): Vector3 =>
  s === undefined
    ? new Vector3(1, 1, 1)
    : typeof s === 'number'
      ? new Vector3(s, s, s)
      : new Vector3(...s);
const mean = (v: Vector3) => (v.x + v.y + v.z) / 3;
const v3 = (v: Vector3): V3 => [v.x, v.y, v.z];

interface Frame {
  old: Vector3;
  now: Vector3;
  /** The bone's turn (from the pitches above it and its own). */
  turn: Matrix3;
  thick: Vector3;
  children: number[];
}

export function warp(d: CreatureDesc, w: Warp): CreatureDesc {
  const index = new Map(d.joints.map((j, i) => [j.name, i]));
  const frames: Frame[] = d.joints.map((j) => ({
    old: new Vector3(...j.at),
    now: new Vector3(),
    turn: new Matrix3(),
    thick: vec(rule(w.thick, j.name)),
    children: [],
  }));
  d.joints.forEach((j, i) => {
    const p = j.parent === null ? -1 : (index.get(j.parent) ?? -1);
    if (p >= 0) frames[p]?.children.push(i);
  });
  // Joints come parent first: place each from its parent's new place.
  d.joints.forEach((j, i) => {
    const f = frames[i];
    if (!f) return;
    const p = j.parent === null ? undefined : frames[index.get(j.parent) ?? -1];
    const a = rule(w.pitch, j.name) ?? 0;
    const r = (rule(w.roll, j.name) ?? 0) * (/[a-z0-9]R$/.test(j.name) ? -1 : 1);
    const own = new Matrix3()
      .set(1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a))
      .multiply(
        new Matrix3().set(Math.cos(r), -Math.sin(r), 0, Math.sin(r), Math.cos(r), 0, 0, 0, 1),
      );
    if (!p) {
      f.now.copy(f.old);
      f.turn.copy(own);
      return;
    }
    f.turn.multiplyMatrices(p.turn, own);
    const off = f.old
      .clone()
      .sub(p.old)
      .multiply(vec(rule(w.len, j.name)))
      .applyMatrix3(f.turn);
    f.now.copy(p.now).add(off);
  });

  /** A point carried by a bone: along the bone towards its child, plus the thickened offset. */
  const move = (at: V3, bone: string): Vector3 => {
    const i = index.get(bone) ?? 0;
    const f = frames[i];
    const pt = new Vector3(...at);
    if (!f) return pt;
    const rel = pt.clone().sub(f.old);
    let best = -1;
    let bestCos = 0.35;
    for (const c of f.children) {
      const seg = (frames[c]?.old ?? f.old).clone().sub(f.old);
      const l = seg.length();
      if (l < 1e-6 || rel.lengthSq() < 1e-12) continue;
      const cos = rel.dot(seg) / (l * rel.length());
      if (cos > bestCos) {
        bestCos = cos;
        best = c;
      }
    }
    const fc = best >= 0 ? frames[best] : undefined;
    if (fc) {
      const seg = fc.old.clone().sub(f.old);
      const t = rel.dot(seg) / seg.lengthSq();
      const along = seg.clone().multiplyScalar(t);
      const perp = rel.clone().sub(along).multiply(f.thick).applyMatrix3(fc.turn);
      return f.now.clone().lerp(fc.now, t).add(perp);
    }
    return f.now.clone().add(rel.multiply(f.thick).applyMatrix3(f.turn));
  };
  const thickOf = (bone: string) =>
    mean(frames[index.get(bone) ?? 0]?.thick ?? new Vector3(1, 1, 1));
  const pt = (q: TubePoint): TubePoint => ({
    ...q,
    at: v3(move(q.at, q.bone)),
    r: q.r * thickOf(q.bone),
  });
  // A mouth's cut belongs to the head.
  const headBone = d.gait.head;

  const shapes = d.shapes.map((s): Shape => {
    if (s.kind === 'tube') {
      const k = s.pts.reduce((a, q) => a + thickOf(q.bone), 0) / s.pts.length;
      return { ...s, pts: s.pts.map(pt), blend: s.blend * k };
    }
    if (s.kind === 'sheet') {
      const k = s.tri.reduce((a, q) => a + thickOf(q.bone), 0) / 3;
      return {
        ...s,
        tri: [pt(s.tri[0]), pt(s.tri[1]), pt(s.tri[2])],
        half: s.half * k,
        blend: s.blend * k,
      };
    }
    const th = frames[index.get(headBone) ?? 0]?.thick ?? new Vector3(1, 1, 1);
    return {
      ...s,
      at: v3(move(s.at, headBone)),
      half: [s.half[0] * th.x, s.half[1] * th.y, s.half[2] * th.z],
      blend: s.blend * mean(th),
    };
  });
  const eyes = d.eyes.map((e): Eye => ({
    ...e,
    at: v3(move(e.at, e.bone)),
    r: e.r * thickOf(e.bone),
  }));
  const teeth = d.teeth.map((t): TeethRow => {
    const a = move([0, t.y, t.z0], t.bone);
    const b = move([0, t.y, t.z1], t.bone);
    const k = thickOf(t.bone);
    return {
      ...t,
      y: (a.y + b.y) / 2,
      z0: a.z,
      z1: b.z,
      length: t.length * k,
      radius: t.radius * k,
    };
  });
  const claws = d.claws.map((c): Claw => {
    const k = thickOf(c.bone);
    return { ...c, from: v3(move(c.from, c.bone)), to: v3(move(c.to, c.bone)), r: c.r * k };
  });
  const joints = d.joints.map((j, i) => ({ ...j, at: v3(frames[i]?.now ?? new Vector3(...j.at)) }));
  // Longer or shorter legs: the body is lifted or lowered so the feet stand where they stood.
  const toes = new Set(d.gait.legs.map((l) => l.toe));
  const low = (js: { name: string; at: V3 }[]) =>
    Math.min(...js.filter((j) => toes.has(j.name)).map((j) => j.at[1]));
  const lift = toes.size ? low(d.joints) - low(joints) : 0;
  const up = (a: V3): V3 => [a[0], a[1] + lift, a[2]];
  const upP = (q: TubePoint): TubePoint => ({ ...q, at: up(q.at) });
  for (const j of joints) j.at = up(j.at);
  for (let i = 0; i < shapes.length; i++) {
    const sh = shapes[i];
    if (!sh) continue;
    if (sh.kind === 'tube') shapes[i] = { ...sh, pts: sh.pts.map(upP) };
    else if (sh.kind === 'sheet')
      shapes[i] = { ...sh, tri: [upP(sh.tri[0]), upP(sh.tri[1]), upP(sh.tri[2])] };
    else shapes[i] = { ...sh, at: up(sh.at) };
  }
  const eyesUp = eyes.map((e) => ({ ...e, at: up(e.at) }));
  const teethUp = teeth.map((t) => ({ ...t, y: t.y + lift }));
  const clawsUp = claws.map((c) => ({ ...c, from: up(c.from), to: up(c.to) }));

  // The step follows the hind leg's new length.
  const hip = d.gait.legs[0];
  const legOld = hip ? (frames[index.get(hip.hip) ?? 0]?.old.y ?? 1) : 1;
  const legNow = hip ? (frames[index.get(hip.hip) ?? 0]?.now.y ?? 1) : 1;
  const k = legNow / Math.max(1e-3, legOld);
  const g = d.gait;
  return {
    ...d,
    joints,
    shapes,
    eyes: eyesUp,
    teeth: teethUp,
    claws: clawsUp,
    gait: {
      ...g,
      legs: g.legs.map((l) => ({ ...l, printSize: l.printSize * k })),
      stride: g.stride * k,
      speed: g.speed * k,
      lift: g.lift * k,
      bob: g.bob * k,
      crouch: g.crouch * k,
    },
  };
}

/** How long the animal is, nose to tail tip, and how tall at the hips (from its joints). */
export function extent(d: CreatureDesc): { length: number; height: number } {
  let z0 = Infinity;
  let z1 = -Infinity;
  let y1 = 0;
  for (const j of d.joints) {
    z0 = Math.min(z0, j.at[2]);
    z1 = Math.max(z1, j.at[2]);
    y1 = Math.max(y1, j.at[1]);
  }
  for (const s of d.shapes)
    if (s.kind === 'tube')
      for (const q of s.pts) {
        z0 = Math.min(z0, q.at[2] - q.r);
        z1 = Math.max(z1, q.at[2] + q.r);
      }
  return { length: z1 - z0, height: y1 };
}
