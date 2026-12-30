import { CanvasTexture, Vector3, type BufferGeometry } from 'three';

import type { Builder, RGB } from '@/components/jungle/plantShapes';

export const IRON: RGB = [0.22, 0.22, 0.24];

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

/** Colour `a` moved towards `b` by `k`. */
export const mix = (a: RGB, b: RGB, k: number): RGB => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Faceted light: every triangle its own normal. */
export function faceted(b: Builder): BufferGeometry {
  const g = b.geometry(false).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** A small iron lantern cage round where its flame is. */
export function cage(b: Builder, at: Vector3) {
  block(b, at.x, at.y - 0.17, at.z, 0.24, 0.04, 0.24, IRON);
  block(b, at.x, at.y + 0.17, at.z, 0.26, 0.05, 0.26, IRON);
  b.tube([at.clone().setY(at.y + 0.19), at.clone().setY(at.y + 0.3)], 0.1, 0.02, 4, IRON, 1);
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const)
    beam(
      b,
      at.clone().add(V(dx * 0.11, -0.16, dz * 0.11)),
      at.clone().add(V(dx * 0.11, 0.16, dz * 0.11)),
      0.012,
      IRON,
    );
}

/** A soft round puff for the smoke and the glow. */
export function puffTexture(warm: boolean): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (warm) {
      r.addColorStop(0, 'rgba(255,220,160,1)');
      r.addColorStop(0.25, 'rgba(255,170,80,0.5)');
      r.addColorStop(1, 'rgba(255,140,40,0)');
    } else {
      r.addColorStop(0, 'rgba(255,255,255,0.9)');
      r.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
    }
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(c);
}

/** A whole egg standing on its blunt end at `at`, `size` metres tall (a turned shape). */
export function egg(b: Builder, at: Vector3, size: number, c: RGB, tilt = 0) {
  const rows = [
    [0, 0.04],
    [0.1, 0.22],
    [0.25, 0.3],
    [0.45, 0.3],
    [0.65, 0.24],
    [0.82, 0.14],
    [0.95, 0.05],
    [1, 0],
  ] as const;
  const sides = 10;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  let prev: number[] = [];
  for (const [y, r] of rows) {
    const ring: number[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const px = Math.cos(a) * r * size;
      const py = y * size;
      ring.push(
        b.vertex(
          at.x + px * ct - py * st,
          at.y + px * st + py * ct,
          at.z + Math.sin(a) * r * size,
          c,
          0.8 + 0.2 * y,
        ),
      );
    }
    if (prev.length)
      for (let k = 0; k < sides; k++)
        b.quad(prev[k] ?? 0, prev[(k + 1) % sides] ?? 0, ring[k] ?? 0, ring[(k + 1) % sides] ?? 0);
    prev = ring;
  }
}

export interface LatheOpts {
  /** Squash across (x) and front-back (z). */
  sx?: number;
  sz?: number;
  /** Only part of the way round (radians, 0 = +x, going towards +z). */
  from?: number;
  to?: number;
  /** Shade per row: 0..1 of the height. */
  shade?: (k: number) => number;
}

/** A turned shape round a vertical axis through `at`: rows of [height, radius]. */
export function lathe(
  b: Builder,
  at: Vector3,
  rows: readonly (readonly [number, number])[],
  sides: number,
  c: RGB | ((k: number) => RGB),
  o: LatheOpts = {},
) {
  const sx = o.sx ?? 1;
  const sz = o.sz ?? 1;
  const from = o.from ?? 0;
  const to = o.to ?? Math.PI * 2;
  const full = o.from === undefined && o.to === undefined;
  const n = full ? sides : sides + 1;
  let prev: number[] = [];
  rows.forEach(([y, r], i) => {
    const k = rows.length > 1 ? i / (rows.length - 1) : 0;
    const col = typeof c === 'function' ? c(k) : c;
    const ring: number[] = [];
    for (let j = 0; j < n; j++) {
      const a = from + ((to - from) * j) / sides;
      ring.push(
        b.vertex(
          at.x + Math.cos(a) * r * sx,
          at.y + y,
          at.z + Math.sin(a) * r * sz,
          col,
          o.shade ? o.shade(k) : 0.85 + 0.15 * k,
        ),
      );
    }
    if (prev.length)
      for (let j = 0; j < sides; j++) {
        const j1 = full ? (j + 1) % sides : j + 1;
        b.quad(prev[j] ?? 0, prev[j1] ?? 0, ring[j] ?? 0, ring[j1] ?? 0);
      }
    prev = ring;
  });
}

/** An egg-smooth ball: radii across, up and front-back. */
export function ball(
  b: Builder,
  at: Vector3,
  rx: number,
  ry: number,
  rz: number,
  c: RGB | ((k: number) => RGB),
  sides = 10,
  o: Omit<LatheOpts, 'sx' | 'sz'> & { cap?: number } = {},
) {
  const n = Math.max(3, Math.round(sides / 2));
  const rows: [number, number][] = [];
  const cap = o.cap ?? 1;
  for (let i = 0; i <= n; i++) {
    const p = Math.PI * (1 - cap) + (Math.PI * cap * i) / n;
    rows.push([-Math.cos(p) * ry, Math.max(1e-4, Math.sin(p)) * rx]);
  }
  lathe(b, at, rows, sides, c, { ...o, sx: 1, sz: rz / rx });
}
