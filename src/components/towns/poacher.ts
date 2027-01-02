import { Group, Mesh, type BufferGeometry, type Material } from 'three';

import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { block, faceted, mix, V } from '@/components/worldLook/build';

/**
 * A poacher (the Dark Town's showcase one): a long dark coat with a belt, a black mask over the
 * eyes, a wide-brimmed hat; legs and arms on joints, to walk, start and run off (they never
 * fight: they just run away).
 */

const COAT: RGB = [0.32, 0.26, 0.36];
const SKIN: RGB = [0.88, 0.7, 0.55];

function body(b: Builder, tint: number) {
  const coat = mix(COAT, [0.35, 0.25, 0.2], tint);
  block(b, 0, 1.25, 0, 0.56, 0.7, 0.32, coat);
  block(b, 0, 0.88, 0, 0.62, 0.22, 0.36, mix(coat, [0, 0, 0], 0.2));
  block(b, 0, 1.0, 0.17, 0.58, 0.05, 0.03, [0.4, 0.3, 0.15]);
  b.tube([V(0, 1.6, 0), V(0, 1.75, 0), V(0, 1.98, 0)], 0.17, 0.15, 8, SKIN, 0.9);
  block(b, 0, 1.82, 0.08, 0.36, 0.09, 0.22, [0.06, 0.06, 0.07]);
  // The hat: a wide brim and a crown.
  b.tube([V(0, 1.98, 0), V(0, 2.0, 0)], 0.36, 0.36, 10, [0.12, 0.1, 0.1], 1);
  b.tube([V(0, 2.0, 0), V(0, 2.2, 0)], 0.2, 0.17, 10, [0.12, 0.1, 0.1], 0.9);
}

function limb(b: Builder, len: number, r: number, color: RGB, foot: boolean) {
  b.tube([V(0, 0, 0), V(0, -len, 0)], r, r * 0.85, 6, color, 0.85);
  if (foot) block(b, 0, -len - 0.04, 0.06, 0.16, 0.1, 0.28, [0.1, 0.08, 0.07]);
}

export interface PoacherRig {
  g: Group;
  legs: Group[];
  arms: Group[];
}

/** The shapes, made once: three coats of a little different colour, a leg and an arm. */
let shapes: { bodies: BufferGeometry[]; leg: BufferGeometry; arm: BufferGeometry } | null = null;

function poacherShapes() {
  if (shapes) return shapes;
  const bodies = [0, 0.3, 0.6].map((t) => {
    const b = new Builder();
    body(b, t);
    return faceted(b);
  });
  const lb = new Builder();
  limb(lb, 0.8, 0.09, [0.14, 0.13, 0.15], true);
  const ab = new Builder();
  limb(ab, 0.62, 0.07, COAT, false);
  shapes = { bodies, leg: faceted(lb), arm: faceted(ab) };
  return shapes;
}

/** A poacher standing at the group's origin, facing +z (the shapes are shared: never disposed). */
export function poacherRig(mat: Material, k = 0): PoacherRig {
  const s = poacherShapes();
  const g = new Group();
  const bodyMesh = new Mesh(s.bodies[k % s.bodies.length], mat);
  bodyMesh.castShadow = true;
  g.add(bodyMesh);
  const legs = [-0.13, 0.13].map((x) => {
    const l = new Group();
    l.position.set(x, 0.86, 0);
    const m = new Mesh(s.leg, mat);
    m.castShadow = true;
    l.add(m);
    g.add(l);
    return l;
  });
  const arms = [-0.34, 0.34].map((x) => {
    const a = new Group();
    a.position.set(x, 1.55, 0);
    a.add(new Mesh(s.arm, mat));
    g.add(a);
    return a;
  });
  return { g, legs, arms };
}

/** Walking at a stride phase (radians); 0 stands still. */
export function walkPoacher(r: PoacherRig, phase: number, amount: number) {
  const s = Math.sin(phase) * amount;
  r.legs[0]?.rotation.set(s * 0.7, 0, 0);
  r.legs[1]?.rotation.set(-s * 0.7, 0, 0);
  r.arms[0]?.rotation.set(-s * 0.6, 0, 0);
  r.arms[1]?.rotation.set(s * 0.6, 0, 0);
}

/** Steps as fast as the rig's group really moves (it follows a dinosaur on a leash). */
export function followWalk(r: PoacherRig, dt: number) {
  const u = r.g.userData as { px?: number; pz?: number; phase?: number; amt?: number };
  const moved =
    u.px === undefined ? 0 : Math.hypot(r.g.position.x - u.px, r.g.position.z - (u.pz ?? 0));
  u.px = r.g.position.x;
  u.pz = r.g.position.z;
  const speed = moved / Math.max(dt, 1e-3);
  u.amt = (u.amt ?? 0) + ((speed > 0.3 ? 1 : 0) - (u.amt ?? 0)) * Math.min(1, dt * 6);
  u.phase = (u.phase ?? 0) + dt * Math.min(12, 2 + speed * 2.4);
  walkPoacher(r, u.phase, u.amt);
}
