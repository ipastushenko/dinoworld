/**
 * Skeletons for the museum, built from each animal's look (the same numbers that draw the live
 * animal, see dinoShapes): a chain of vertebrae with their spines along the neck, back and tail,
 * ribs, the legs with their joints and toes (wings for the flyers, flippers for the sea
 * reptiles), and a skull by the shape of the head, with eye holes, a jaw, teeth for the hunters,
 * horns, frills and crests. Each of the five bones the digs give (skull, spine, ribs, limbs,
 * tail) is its own geometry, so a skeleton grows bone by bone. Sizes are for a size-1 animal
 * looking along +z; the museum scales them to the kind's real size.
 *
 * Every rod also leaves a line in a flat side view, which the assembly window draws as the
 * skeleton's silhouette.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { BONE_PARTS, type BonePart } from '@/game/finds';
import type { Room } from '@/game/museumLayout';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';

import type { Feature, Look } from './dinoLooks';
import { lookOf } from './dinoShapes';
import { mergeParts, type Part } from './mergeParts';

/** What the skeletons of a hall need of it. */
type Hall = Pick<Room, 'pedestals' | 'height'>;

const BONE = '#e9dfc6';
const JOINT = '#d6c6a2';
const SOCKET = '#5c4f3c';
const TOOTH = '#f8f3e4';

/** A line of the side view: from (z, y) to (z, y), this thick. */
export interface Stroke {
  a: [number, number];
  b: [number, number];
  w: number;
}

export interface SkeletonParts {
  geometry: Record<BonePart, BufferGeometry>;
  /** The flat side view, line by line. */
  side: Record<BonePart, Stroke[]>;
  /** The whole skeleton's box (size 1): from the tail to the nose, side to side, and up. */
  box: { minX: number; maxX: number; minZ: number; maxZ: number; top: number };
}

const UP = new Vector3(0, 1, 0);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Collects the pieces of one bone at a time. */
class Builder {
  part: BonePart = 'spine';
  readonly parts: Record<BonePart, Part[]> = {
    skull: [],
    spine: [],
    ribs: [],
    limbs: [],
    tail: [],
  };
  readonly side: Record<BonePart, Stroke[]> = {
    skull: [],
    spine: [],
    ribs: [],
    limbs: [],
    tail: [],
  };
  /** Turned and moved after building (the skull is built at the origin). */
  private local: Matrix4 | null = null;

  constructor(private readonly fine: boolean) {}

  private put(g: BufferGeometry, color: string) {
    if (this.local) g.applyMatrix4(this.local);
    this.parts[this.part].push({ geometry: g, position: [0, 0, 0], color });
  }

  private line(a: Vector3, b: Vector3, w: number) {
    const [pa, pb] = this.local
      ? [a.clone().applyMatrix4(this.local), b.clone().applyMatrix4(this.local)]
      : [a, b];
    // One side is enough for the side view (the other lies behind it).
    if (pa.x < -0.02 && pb.x < -0.02) return;
    this.side[this.part].push({ a: [pa.z, pa.y], b: [pb.z, pb.y], w });
  }

  /** A bone from a to b, thick r0 at a and r1 at b, with knobs at the ends. */
  rod(a: Vector3, b: Vector3, r0: number, r1 = r0, knobs = false, color = BONE) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return;
    const g = new CylinderGeometry(r1, r0, len, this.fine ? 8 : 6, 1);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir.normalize()));
    const mid = a.clone().add(b).multiplyScalar(0.5);
    this.put(g.translate(mid.x, mid.y, mid.z), color);
    if (knobs) {
      this.ball(a, r0 * 1.2, JOINT);
      this.ball(b, r1 * 1.2, JOINT);
    }
    this.line(a, b, Math.max(r0, r1) * 2);
  }

  ball(p: Vector3, r: number, color = BONE, scale?: Vector3) {
    const g = new SphereGeometry(r, this.fine ? 10 : 7, this.fine ? 8 : 5);
    if (scale) g.scale(scale.x, scale.y, scale.z);
    this.put(g.translate(p.x, p.y, p.z), color);
    // In the side view a round line: its caps already reach out by half its width.
    const s = scale ?? v(1, 1, 1);
    const reach = Math.max(0, r * s.z - r * s.y);
    this.line(v(p.x, p.y, p.z - reach), v(p.x, p.y, p.z + reach + 1e-4), r * 2 * s.y);
  }

  /** A pointed bone (horn, claw, tooth, spike) from its base at a to its tip at b. */
  cone(a: Vector3, b: Vector3, r: number, color = BONE) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return;
    const g = new ConeGeometry(r, len, this.fine ? 7 : 5);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir.normalize()));
    const mid = a.clone().add(b).multiplyScalar(0.5);
    this.put(g.translate(mid.x, mid.y, mid.z), color);
    this.line(a, b, r * 1.4);
  }

  /** A flat bony plate standing along z (a crest, a back plate, a blade). */
  plate(c: Vector3, along: number, high: number, thick: number, tilt = 0) {
    const g = new BoxGeometry(thick, high, along);
    if (tilt) g.rotateX(tilt);
    this.put(g.translate(c.x, c.y, c.z), BONE);
    this.line(v(c.x, c.y, c.z - along / 2), v(c.x, c.y, c.z + along / 2), high);
  }

  /** A bent bone along a curve (ribs, mandibles). */
  tube(points: Vector3[], r: number) {
    const curve = new CatmullRomCurve3(points);
    this.put(new TubeGeometry(curve, this.fine ? 10 : 6, r, this.fine ? 5 : 4, false), BONE);
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i];
      const b = points[i + 1];
      if (a && b) this.line(a, b, r * 2);
    }
  }

  /** A half disc of bone (frills, fan crests): radius r, facing along `normal`. */
  fan(c: Vector3, r: number, turn: [number, number, number], scale: [number, number, number]) {
    const g = new CylinderGeometry(
      r,
      r,
      0.035,
      this.fine ? 18 : 12,
      1,
      false,
      -Math.PI / 2,
      Math.PI,
    );
    g.rotateX(-Math.PI / 2)
      .scale(...scale)
      .rotateX(turn[0])
      .rotateY(turn[1])
      .rotateZ(turn[2]);
    this.put(g.translate(c.x, c.y, c.z), BONE);
    this.line(v(c.x, c.y - r * 0.2, c.z - r * 0.5), v(c.x, c.y + r * 0.6, c.z - r * 0.2), r);
  }

  /** Everything built inside `draw` is turned by `tilt` (about x) and moved to `at`. */
  around(at: Vector3, tilt: number, draw: () => void) {
    this.local = new Matrix4()
      .makeTranslation(at.x, at.y, at.z)
      .multiply(new Matrix4().makeRotationX(tilt));
    draw();
    this.local = null;
  }
}

/** The line of the backbone and where the legs hang, for each way of standing. */
interface Frame {
  /** Tail tip → hips. */
  tail: Vector3[];
  /** Hips → shoulders. */
  back: Vector3[];
  /** Shoulders → the back of the skull. */
  neck: Vector3[];
  head: Vector3;
  /** Body radius (ribs reach this far out). */
  r: number;
  hips: Vector3;
  shoulders: Vector3;
}

const SKULL: Record<Look['head'], { len: number; high: number }> = {
  big: { len: 0.78, high: 0.42 },
  slim: { len: 0.5, high: 0.2 },
  long: { len: 0.72, high: 0.2 },
  duck: { len: 0.56, high: 0.24 },
  beak: { len: 0.46, high: 0.24 },
  dome: { len: 0.44, high: 0.28 },
  small: { len: 0.32, high: 0.16 },
  box: { len: 0.52, high: 0.32 },
};

function bipedFrame(l: Look): Frame {
  const { r, len, hip, neck, tail } = l;
  const head = v(0, hip + 0.8 + neck * 0.7, 0.85 + neck * 0.3 + (len - 0.8) * 0.4);
  const hips = v(0, hip + 0.14, -0.1);
  const shoulders = v(0, hip + 0.32, 0.45 + (len - 0.8) * 0.3);
  const skull = SKULL[l.head].len;
  return {
    tail: [
      v(0, hip + 0.05 - tail * 0.12, -0.05 - tail),
      v(0, hip - tail * 0.04, -0.1 - tail * 0.66),
      v(0, hip + 0.1, -0.1 - tail * 0.3),
      hips,
    ],
    back: [hips, v(0, hip + 0.28, 0.18), shoulders],
    neck: [
      shoulders,
      v(0, (shoulders.y + head.y) / 2 + 0.1, (shoulders.z + head.z) / 2 - 0.05),
      v(0, head.y - 0.04, head.z - skull * 0.42),
    ],
    head,
    r,
    hips,
    shoulders,
  };
}

function quadFrame(l: Look): Frame {
  const { r, len, hip, neck, tail } = l;
  const bodyY = hip + r * 0.55;
  const front = len / 2;
  let head: Vector3;
  if (neck >= 1) head = v(0, bodyY + neck * 0.95, front + (1.1 * neck) / 1.9);
  else if (neck > 0) head = v(0, bodyY + 0.35 + neck * 0.6, front + r + 0.25);
  else head = v(0, bodyY + (hip < 0.6 ? -0.05 : 0.1), front + r + 0.1);
  const hips = v(0, bodyY + r * 0.55, -front * 0.8);
  const shoulders = v(0, bodyY + r * 0.6, front * 0.8);
  const skull = SKULL[l.head].len;
  const neckEnd = v(0, head.y - 0.02, head.z - skull * 0.42);
  return {
    tail: [
      v(0, bodyY - 0.05 - tail * 0.12, -(front + tail - 0.1)),
      v(0, bodyY - tail * 0.06, -front - tail * 0.62),
      v(0, bodyY + r * 0.35, -front - tail * 0.25),
      hips,
    ],
    back: [hips, v(0, bodyY + r * 0.8, 0), shoulders],
    neck:
      neck >= 1
        ? [
            shoulders,
            v(0, (shoulders.y + neckEnd.y) / 2 + neck * 0.1, (shoulders.z + neckEnd.z) / 2 - 0.1),
            neckEnd,
          ]
        : [shoulders, neckEnd],
    head,
    r,
    hips,
    shoulders,
  };
}

function flyerFrame(l: Look): Frame {
  const neck = l.neck;
  const head = v(0, 0.58 + neck * 0.35, 0.55 + neck * 0.3);
  const hips = v(0, 0.4, -0.2);
  const shoulders = v(0, 0.46, 0.18);
  const tailLong = l.features.includes('tailVane');
  return {
    tail: [v(0, 0.38, tailLong ? -0.85 : -0.42), v(0, 0.39, -0.3), hips],
    back: [hips, v(0, 0.45, 0), shoulders],
    neck: [
      shoulders,
      v(0, 0.5 + neck * 0.15, 0.32 + neck * 0.12),
      v(0, head.y - 0.02, head.z - 0.16),
    ],
    head,
    r: 0.16,
    hips,
    shoulders,
  };
}

function swimmerFrame(l: Look): Frame {
  const { r, len, neck, tail } = l;
  // Lifted a little, as if on a stand, so the ribs clear the pedestal.
  const bodyY = Math.max(0.3, r * 1.15);
  const front = len / 2;
  const head =
    neck >= 1
      ? v(0, bodyY + 0.2 + neck * 0.72, front + r * 0.3 + neck * 0.62)
      : v(0, bodyY + 0.05, front + r + 0.15);
  const hips = v(0, bodyY + r * 0.4, -front * 0.8);
  const shoulders = v(0, bodyY + r * 0.4, front * 0.8);
  const skull = SKULL[l.head].len;
  const neckEnd = v(0, head.y - 0.02, head.z - skull * 0.42);
  return {
    tail: [v(0, bodyY, -(front + tail)), v(0, bodyY + 0.02, -front - tail * 0.5), hips],
    back: [hips, v(0, bodyY + r * 0.55, 0), shoulders],
    neck:
      neck >= 1
        ? [shoulders, v(0, (shoulders.y + neckEnd.y) / 2, (shoulders.z + neckEnd.z) / 2), neckEnd]
        : [shoulders, neckEnd],
    head,
    r,
    hips,
    shoulders,
  };
}

/** Vertebrae along a curve: a round body and a spine sticking up, `high` tall at t. */
function vertebrae(
  b: Builder,
  points: Vector3[],
  thick: (t: number) => number,
  high: (t: number) => number,
) {
  if (points.length < 2) return;
  const curve = new CatmullRomCurve3(points);
  const length = curve.getLength();
  const n = Math.max(3, Math.round(length / 0.085));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const c = curve.getPointAt(t);
    const dir = curve.getTangentAt(t);
    const step = (length / n) * 0.36;
    const r = thick(t);
    b.rod(c.clone().addScaledVector(dir, -step), c.clone().addScaledVector(dir, step), r, r * 0.92);
    const h = high(t);
    if (h > 0.01) {
      const up = UP.clone().addScaledVector(dir, -dir.dot(UP)).normalize();
      // The spines lean back a little, as real ones do.
      const tip = c
        .clone()
        .addScaledVector(up, r + h)
        .addScaledVector(dir, -h * 0.25);
      b.rod(c.clone().addScaledVector(up, r * 0.6), tip, r * 0.38, r * 0.16);
    }
  }
}

function spine(b: Builder, f: Frame, l: Look) {
  const has = (x: Feature) => l.features.includes(x);
  const r = f.r;
  const back = (t: number) => {
    if (has('sail')) return r * (0.6 + 2.2 * Math.sin(Math.PI * t));
    return r * 0.5;
  };
  vertebrae(b, f.back, () => 0.035 + r * 0.12, back);
  vertebrae(
    b,
    f.neck,
    (t) => (0.03 + r * 0.1) * (1 - t * 0.35),
    () => r * 0.18,
  );
  if (has('plates')) {
    const curve = new CatmullRomCurve3([...f.back, ...f.tail.slice(-3, -1).reverse()]);
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const c = curve.getPointAt(1 - t);
      const size = r * (0.6 + 0.7 * Math.sin(Math.PI * t));
      for (const s of [-1, 1])
        b.plate(
          v(s * r * 0.08, c.y + r * 0.2 + size * 0.45, c.z + s * 0.03),
          size * 0.9,
          size,
          0.025,
          s * 0.12,
        );
    }
  }
  if (has('armor'))
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const p = f.hips.clone().lerp(f.shoulders, (i + 0.5) / 6);
        b.ball(v(s * r * 0.55, p.y + r * 0.05, p.z), r * 0.12, BONE, v(1, 0.5, 1));
      }
  if (has('shoulderSpikes'))
    for (const s of [-1, 1]) {
      const p = f.shoulders;
      b.cone(
        v(s * r * 0.5, p.y - r * 0.2, p.z),
        v(s * r * 1.5, p.y + r * 0.3, p.z + r * 0.3),
        r * 0.15,
      );
    }
}

function tail(b: Builder, f: Frame, l: Look) {
  const has = (x: Feature) => l.features.includes(x);
  const r = f.r;
  vertebrae(
    b,
    f.tail,
    (t) => (0.012 + r * 0.11) * (0.35 + 0.65 * t),
    (t) => r * 0.42 * t,
  );
  const tip = f.tail[0] ?? f.hips;
  const near = f.tail[1] ?? f.hips;
  if (has('club')) b.ball(tip, r * 0.42, BONE, v(1.3, 0.7, 1));
  if (has('thagomizer'))
    for (const s of [-1, 1])
      for (const k of [0.25, 0.55]) {
        const p = tip.clone().lerp(near, k);
        b.cone(p, v(s * r * 0.9, p.y + r * 0.6, p.z - r * 0.2), r * 0.08);
      }
  if (has('tailFin'))
    for (const s of [-1, 1]) b.rod(tip, v(0, tip.y + s * r * 0.9, tip.z - r * 0.6), 0.015, 0.008);
}

function ribs(b: Builder, f: Frame, l: Look) {
  const r = f.r;
  if (l.features.includes('shell')) {
    // A turtle: the shell is its ribs grown together.
    const c = f.hips.clone().lerp(f.shoulders, 0.5);
    const g = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const len = f.hips.distanceTo(f.shoulders);
    b.parts.ribs.push({
      geometry: g.scale(r * 1.25, r * 0.75, len * 0.75).translate(0, c.y - r * 0.15, c.z),
      position: [0, 0, 0],
      color: BONE,
    });
    b.side.ribs.push({ a: [c.z - len * 0.7, c.y], b: [c.z + len * 0.7, c.y], w: r * 0.9 });
    return;
  }
  const curve = new CatmullRomCurve3(f.back);
  const n = Math.min(12, Math.max(5, Math.round(curve.getLength() / 0.1)));
  const deep = l.stance === 'flyer' ? r * 1.2 : r * 1.65;
  for (let i = 0; i < n; i++) {
    const t = 0.08 + (0.84 * i) / (n - 1);
    const c = curve.getPointAt(t);
    const k = 0.45 + 0.55 * Math.sin(Math.PI * (0.25 + t * 0.75));
    for (const s of [-1, 1])
      b.tube(
        [
          v(s * 0.03, c.y, c.z),
          v(s * r * 0.85 * k, c.y - deep * 0.12 * k, c.z - 0.02),
          v(s * r * 1.0 * k, c.y - deep * 0.55 * k, c.z - 0.05),
          v(s * r * 0.55 * k, c.y - deep * 0.95 * k, c.z - 0.02),
        ],
        0.008 + r * 0.025,
      );
  }
}

/** Two legs of a biped, or four of a quadruped, with hips and shoulder blades. */
function legs(b: Builder, f: Frame, l: Look) {
  const has = (x: Feature) => l.features.includes(x);
  const r = f.r;
  const hip = l.hip;
  if (l.stance === 'biped') {
    const lr = 0.035 + r * 0.14;
    for (const s of [-1, 1]) {
      const x = s * r * 0.6;
      const top = v(x, hip, -0.05);
      const knee = v(x, hip * 0.55, 0.05 + hip * 0.1);
      const ankle = v(x, hip * 0.17, -0.04 - hip * 0.06);
      b.rod(top, knee, lr, lr * 0.85, true);
      b.rod(knee, ankle, lr * 0.85, lr * 0.6, true);
      for (const toe of [-1, 0, 1]) {
        const end = v(x + toe * lr * 1.4, 0.02, ankle.z + hip * 0.24 - Math.abs(toe) * 0.03);
        b.rod(ankle, end, lr * 0.4, lr * 0.3);
        b.cone(end, end.clone().add(v(0, -0.015, 0.05 + lr * 0.4)), lr * 0.28);
      }
    }
    // The hip bones: a blade over the legs on each side and a bar between them.
    hipBones(b, f, r);
    b.rod(v(-r * 0.6, hip, -0.05), v(r * 0.6, hip, -0.05), lr * 0.5);
    // Arms: small ones for tinyArms, long clawed hands for claws and thumbs.
    const arm = has('tinyArms') ? 0.16 : 0.3 + r * 0.35;
    for (const s of [-1, 1]) {
      const sh = v(s * r * 0.45, f.shoulders.y - r * 0.55, f.shoulders.z + 0.02);
      const elbow = sh.clone().add(v(0, -arm * 0.5, -arm * 0.1));
      const hand = elbow.clone().add(v(0, -arm * 0.2, arm * 0.45));
      b.rod(sh, elbow, lr * 0.45, lr * 0.38, true);
      b.rod(elbow, hand, lr * 0.38, lr * 0.3);
      const claw = has('claws') || has('thumbs') ? arm * 0.35 : arm * 0.16;
      for (const k of [-1, 1])
        b.cone(hand, hand.clone().add(v(k * 0.02, -claw * 0.6, claw * 0.6)), lr * 0.22);
    }
    return;
  }
  const lr = 0.035 + r * 0.1;
  const front = f.shoulders.z;
  for (const end of [-1, 1])
    for (const s of [-1, 1]) {
      const z = end > 0 ? front : f.hips.z;
      const x = s * r * 0.62;
      const top = v(x, hip + (end > 0 ? 0 : r * 0.1), z);
      const knee = v(x, hip * 0.5, z + (end > 0 ? -0.06 : 0.07));
      const foot = v(x, 0.06, z + (end > 0 ? 0.02 : -0.02));
      b.rod(top, knee, lr, lr * 0.85, true);
      b.rod(knee, foot, lr * 0.85, lr * 0.75, true);
      for (const toe of [-1, 0, 1])
        b.rod(foot, v(x + toe * lr * 0.9, 0.02, foot.z + lr * 1.4), lr * 0.3, lr * 0.22);
    }
  // Shoulder blades and the hip bones.
  for (const s of [-1, 1])
    b.plate(v(s * r * 0.7, f.shoulders.y - r * 0.4, front), r * 0.5, r * 0.75, 0.03, s * 0.2);
  hipBones(b, f, r);
}

/** The pelvis: a thin blade of bone on each side of the backbone, over the legs. */
function hipBones(b: Builder, f: Frame, r: number) {
  for (const s of [-1, 1])
    b.plate(v(s * r * 0.4, f.hips.y - r * 0.2, f.hips.z), r * 1.1, r * 0.45, 0.03, 0);
}

function wings(b: Builder, f: Frame) {
  const sh = f.shoulders;
  for (const s of [-1, 1]) {
    const root = v(s * 0.1, sh.y, sh.z);
    const elbow = v(s * 0.45, sh.y + 0.12, sh.z - 0.05);
    const wrist = v(s * 0.8, sh.y + 0.06, sh.z + 0.06);
    const tip = v(s * 1.45, sh.y - 0.12, sh.z - 0.2);
    b.rod(root, elbow, 0.028, 0.024, true);
    b.rod(elbow, wrist, 0.024, 0.02, true);
    b.rod(wrist, tip, 0.018, 0.006);
    for (const k of [0, 1, 2])
      b.cone(wrist, wrist.clone().add(v(s * 0.02, -0.02, 0.07 + k * 0.015)), 0.008);
  }
  // Small hind legs to stand on.
  for (const s of [-1, 1]) {
    const top = v(s * 0.08, f.hips.y, f.hips.z);
    const knee = v(s * 0.1, 0.22, f.hips.z + 0.06);
    const foot = v(s * 0.1, 0.02, f.hips.z - 0.02);
    b.rod(top, knee, 0.018, 0.015, true);
    b.rod(knee, foot, 0.015, 0.012);
    b.rod(foot, foot.clone().add(v(0, 0, 0.07)), 0.008);
  }
}

function flippers(b: Builder, f: Frame, l: Look) {
  const r = f.r;
  for (const end of [-1, 1])
    for (const s of [-1, 1]) {
      const z = end > 0 ? f.shoulders.z : f.hips.z;
      const root = v(s * r * 0.75, f.hips.y - r * 0.55, z);
      const wrist = root.clone().add(v(s * 0.2, -0.06, -0.03));
      b.rod(root, wrist, 0.04 + r * 0.05, 0.035, true);
      for (let k = 0; k < 4; k++) {
        const a = -0.5 + k * 0.33;
        b.rod(
          wrist,
          wrist
            .clone()
            .add(v(s * (0.22 + l.r * 0.1) * Math.cos(a), -0.02, 0.22 * Math.sin(a) - 0.05)),
          0.016,
          0.006,
        );
      }
    }
}

/** The skull, built at the origin looking along +z, then turned and moved to the head. */
function skull(b: Builder, f: Frame, l: Look, hunter: boolean) {
  const has = (x: Feature) => l.features.includes(x);
  const { len: L, high: h } = SKULL[l.head];
  b.around(f.head, 0.12, () => {
    b.ball(v(0, 0, -L * 0.12), h * 0.46, BONE, v(0.8, 0.85, 1.25));
    // The snout narrows to the nose; a long jaw under it.
    b.rod(v(0, -h * 0.05, L * 0.05), v(0, -h * 0.12, L * 0.55), h * 0.36, h * 0.16);
    for (const s of [-1, 1])
      b.tube(
        [
          v(s * h * 0.28, -h * 0.28, -L * 0.18),
          v(s * h * 0.22, -h * 0.4, L * 0.2),
          v(s * h * 0.08, -h * 0.32, L * 0.52),
        ],
        h * 0.06,
      );
    // Eye holes and the nostrils.
    for (const s of [-1, 1]) {
      b.ball(v(s * h * 0.36, h * 0.1, 0), h * 0.15, SOCKET);
      b.ball(v(s * h * 0.12, -h * 0.02, L * 0.5), h * 0.06, SOCKET);
    }
    if (hunter)
      for (let i = 0; i < 6; i++) {
        const z = L * (0.1 + i * 0.08);
        for (const s of [-1, 1]) {
          const x = s * h * (0.26 - i * 0.025);
          b.cone(v(x, -h * 0.22, z), v(x, -h * 0.22 - h * 0.18, z + 0.005), h * 0.045, TOOTH);
        }
      }
    if (l.head === 'duck') b.plate(v(0, -h * 0.12, L * 0.6), L * 0.32, h * 0.12, h * 0.95);
    if (l.head === 'beak') b.cone(v(0, -h * 0.1, L * 0.5), v(0, -h * 0.22, L * 0.78), h * 0.16);
    if (l.head === 'dome') b.ball(v(0, h * 0.35, -L * 0.1), h * 0.55, BONE, v(1, 0.85, 1.05));
    if (has('horns') || has('browHorns'))
      for (const s of [-1, 1])
        b.cone(
          v(s * h * 0.28, h * 0.35, 0),
          v(s * h * 0.4, h * 0.35 + L * 0.55, L * 0.35),
          h * 0.1,
        );
    if (has('horns') || has('noseHorn'))
      b.cone(v(0, h * 0.15, L * 0.45), v(0, h * 0.15 + L * 0.35, L * 0.55), h * 0.11);
    if (has('frill') || has('spikeFrill'))
      b.fan(v(0, h * 0.35, -L * 0.42), L * 0.75, [-0.5, 0, 0], [1.4, 1, 1]);
    if (has('smallFrill')) b.fan(v(0, h * 0.25, -L * 0.38), L * 0.42, [-0.5, 0, 0], [1.3, 1, 1]);
    if (has('spikeFrill'))
      for (let i = 0; i < 5; i++) {
        const a = -1 + i * 0.5;
        const base = v(Math.sin(a) * L * 0.95, h * 0.35 + Math.cos(a) * L * 0.62, -L * 0.75);
        b.cone(
          base,
          base.clone().add(v(Math.sin(a) * L * 0.3, Math.cos(a) * L * 0.3, -L * 0.15)),
          h * 0.07,
        );
      }
    if (has('crest')) b.plate(v(0, h * 0.55, L * 0.05), L * 0.6, h * 0.5, 0.025);
    if (has('doubleCrest'))
      for (const s of [-1, 1])
        b.plate(v(s * h * 0.15, h * 0.55, L * 0.1), L * 0.55, h * 0.45, 0.02);
    if (has('tubeCrest'))
      b.rod(v(0, h * 0.35, -L * 0.05), v(0, h * 0.35 + L * 0.55, -L * 1.2), h * 0.12, h * 0.08);
    if (has('fanCrest')) b.fan(v(0, h * 0.4, -L * 0.1), L * 0.5, [0, Math.PI / 2, 0], [1, 1, 0.8]);
  });
}

function build(species: Species, fine: boolean): SkeletonParts {
  const l = lookOf(species);
  const b = new Builder(fine);
  const frame =
    l.stance === 'biped'
      ? bipedFrame(l)
      : l.stance === 'quad'
        ? quadFrame(l)
        : l.stance === 'flyer'
          ? flyerFrame(l)
          : swimmerFrame(l);
  b.part = 'skull';
  skull(b, frame, l, SPECIES[species].predator);
  b.part = 'spine';
  spine(b, frame, l);
  b.part = 'ribs';
  ribs(b, frame, l);
  b.part = 'limbs';
  if (l.stance === 'flyer') wings(b, frame);
  else if (l.stance === 'swimmer') flippers(b, frame, l);
  else legs(b, frame, l);
  b.part = 'tail';
  tail(b, frame, l);
  // Flyers are drawn small and scaled up by their wing size, like the live ones.
  const k = l.stance === 'flyer' ? l.r / 0.16 : 1;
  const geometry = {} as Record<BonePart, BufferGeometry>;
  const side = {} as Record<BonePart, Stroke[]>;
  const box = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, top: 0 };
  for (const p of BONE_PARTS) {
    const g = mergeParts(b.parts[p]);
    if (k !== 1) g.scale(k, k, k);
    g.computeBoundingBox();
    const bb = g.boundingBox;
    if (bb && !bb.isEmpty()) {
      box.minX = Math.min(box.minX, bb.min.x);
      box.maxX = Math.max(box.maxX, bb.max.x);
      box.minZ = Math.min(box.minZ, bb.min.z);
      box.maxZ = Math.max(box.maxZ, bb.max.z);
      box.top = Math.max(box.top, bb.max.y);
    }
    geometry[p] = g;
    side[p] = b.side[p].map((s) => ({
      a: [s.a[0] * k, s.a[1] * k],
      b: [s.b[0] * k, s.b[1] * k],
      w: s.w * k,
    }));
  }
  return { geometry, side, box };
}

const cache = new Map<string, SkeletonParts>();

/** A kind's skeleton, bone by bone (worked out once per kind). */
export function skeletonOf(species: Species, fine = true): SkeletonParts {
  const key = `${species}:${fine ? 1 : 0}`;
  let s = cache.get(key);
  if (!s) {
    s = build(species, fine);
    cache.set(key, s);
  }
  return s;
}

/** How big a kind's skeleton stands, in metres (the museum sizes its pedestal by it). */
export function skeletonSize(species: Species): { len: number; wide: number; high: number } {
  const { box } = skeletonOf(species);
  const k = SPECIES[species].size;
  return {
    len: (box.maxZ - box.minZ) * k,
    wide: Math.max(box.maxX - box.minX, 0.3) * k,
    high: box.top * k,
  };
}

/** Height of a pedestal's top (the skeletons stand on it). */
export const PEDESTAL_TOP = 1.14;
/** How high the flyers hang over their pedestals. */
const FLYER_LIFT = 2.6;

/** Two thin dark wires from the ceiling down to a hanging skeleton (front and back). */
function wires(p: Hall['pedestals'][number], ceiling: number, low: number, reach: number) {
  const along = { x: Math.cos(p.angle), z: -Math.sin(p.angle) };
  const parts: Part[] = [-0.4, 0.4].map((t) => ({
    geometry: new CylinderGeometry(0.012, 0.012, ceiling - low, 4),
    position: [p.x + along.x * reach * t, (ceiling + low) / 2, p.z + along.z * reach * t],
    color: '#3b332a',
  }));
  return mergeParts(parts);
}

/**
 * A hall's skeletons as two geometries: the bones already put on (old bone) and the ones still
 * missing (the pale chalk projection), each merged for the whole hall: two draws a hall.
 */
export function hallBones(
  hall: Hall,
  placed: (species: Species, part: BonePart) => boolean,
): { bones: BufferGeometry; chalk: BufferGeometry } {
  const bones: BufferGeometry[] = [];
  const chalk: BufferGeometry[] = [];
  for (const p of hall.pedestals) {
    const k = SPECIES[p.species].size;
    const s = skeletonOf(p.species);
    // Centred on the pedestal: the middle between the tail tip and the nose.
    const mid = (s.box.minZ + s.box.maxZ) / 2;
    // Flyers hang in the air over their pedestal, on two thin wires from the ceiling.
    const lift = lookOf(p.species).stance === 'flyer' ? FLYER_LIFT : 0;
    if (lift > 0)
      bones.push(wires(p, hall.height, PEDESTAL_TOP + lift + s.box.top * k * 0.6, k * s.box.maxZ));
    for (const part of BONE_PARTS) {
      const g = s.geometry[part]
        .clone()
        .translate(0, 0, -mid)
        .scale(k, k, k)
        .rotateY(p.angle + Math.PI / 2)
        .translate(p.x, PEDESTAL_TOP + lift, p.z);
      (placed(p.species, part) ? bones : chalk).push(g);
    }
  }
  const merge = (list: BufferGeometry[]) =>
    list.length > 0 ? mergeGeometries(list) : new BufferGeometry();
  return { bones: merge(bones), chalk: merge(chalk) };
}
