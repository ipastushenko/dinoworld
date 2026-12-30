import { Vector3 } from 'three';

import type { Builder, RGB } from '@/components/jungle/plantShapes';

/**
 * Small building blocks for the showcases' models, on the plant shapes' Builder (vertex colours,
 * one merged shape per material).
 */

const tmp = [new Vector3(), new Vector3(), new Vector3()];

/**
 * A box at `c` with half sides along `u`, `v` (up) and `w`; the top a little lighter, the bottom
 * darker (the shade the plant material gives a vertex).
 */
export function box(b: Builder, c: Vector3, u: Vector3, v: Vector3, w: Vector3, color: RGB): void {
  const corners: number[] = [];
  for (const sy of [-1, 1])
    for (const [su, sw] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const [p] = tmp as [Vector3, Vector3, Vector3];
      p.copy(c).addScaledVector(u, su).addScaledVector(v, sy).addScaledVector(w, sw);
      corners.push(b.vertex(p.x, p.y, p.z, color, sy > 0 ? 1.05 : 0.72));
    }
  const [a0, a1, a2, a3, t0, t1, t2, t3] = corners as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  b.quad(t0, t1, t3, t2);
  b.quad(a1, a0, a2, a3);
  b.quad(a0, t0, a1, t1);
  b.quad(a1, t1, a2, t2);
  b.quad(a2, t2, a3, t3);
  b.quad(a3, t3, a0, t0);
}

/** An upright box turned `yaw` about y: centre, width (along x), height, depth. */
export function block(
  b: Builder,
  x: number,
  y: number,
  z: number,
  wd: number,
  ht: number,
  dp: number,
  color: RGB,
  yaw = 0,
): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  box(
    b,
    new Vector3(x, y, z),
    new Vector3(c * wd * 0.5, 0, -s * wd * 0.5),
    new Vector3(0, ht * 0.5, 0),
    new Vector3(s * dp * 0.5, 0, c * dp * 0.5),
    color,
  );
}

/** A beam from `a` to `b2`, square, `r` half thick. */
export function beam(b: Builder, a: Vector3, b2: Vector3, r: number, color: RGB): void {
  const along = new Vector3().subVectors(b2, a);
  const len = along.length();
  if (len < 1e-4) return;
  const d = along.clone().divideScalar(len);
  const side = new Vector3()
    .crossVectors(d, Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
    .normalize();
  const up = new Vector3().crossVectors(side, d).normalize();
  box(
    b,
    a.clone().addScaledVector(along, 0.5),
    side.multiplyScalar(r),
    up.multiplyScalar(r),
    d.multiplyScalar(len / 2),
    color,
  );
}

/** A rough lump of crystal or ore: an octahedron pulled about, pointing out along `dir`. */
export function crystal(
  b: Builder,
  at: Vector3,
  dir: Vector3,
  size: number,
  color: RGB,
  seed: number,
): void {
  const d = dir.clone().normalize();
  const side = new Vector3()
    .crossVectors(d, Math.abs(d.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
    .normalize();
  const other = new Vector3().crossVectors(side, d);
  const r = size * 0.45;
  const pts = [
    at.clone().addScaledVector(d, size * (1.1 + 0.3 * Math.sin(seed))),
    at.clone().addScaledVector(side, r),
    at.clone().addScaledVector(other, r * 0.9),
    at.clone().addScaledVector(side, -r * 1.1),
    at.clone().addScaledVector(other, -r),
    at.clone().addScaledVector(d, -size * 0.3),
  ];
  const v = pts.map((p, i) =>
    b.vertex(p.x, p.y, p.z, color, i === 0 ? 1.35 : i === 5 ? 0.6 : 0.95 + 0.1 * (i % 2)),
  );
  const [tip, s0, s1, s2, s3, foot] = v as [number, number, number, number, number, number];
  b.tri(tip, s0, s1);
  b.tri(tip, s1, s2);
  b.tri(tip, s2, s3);
  b.tri(tip, s3, s0);
  b.tri(foot, s1, s0);
  b.tri(foot, s2, s1);
  b.tri(foot, s3, s2);
  b.tri(foot, s0, s3);
}
