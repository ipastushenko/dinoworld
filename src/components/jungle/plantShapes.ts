import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';

import { fbm, hash2 } from './noise';

/**
 * The plants' shapes, built in code once: real cut-out leaves (no see-through cards, so no
 * layers of discarded pixels), crowns of soft blobs, palms and ferns. Colours are in the
 * vertices (darker low down and inside: baked shade), sRGB numbers turned linear here.
 */
export type RGB = readonly [number, number, number];
export const lin = (c: number) => Math.pow(c, 2.2);

export class Builder {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  readonly nor: number[] = [];
  readonly idx: number[] = [];

  vertex(x: number, y: number, z: number, c: RGB, shade = 1): number {
    this.pos.push(x, y, z);
    this.col.push(lin(c[0] * shade), lin(c[1] * shade), lin(c[2] * shade));
    this.nor.push(0, 1, 0);
    return this.pos.length / 3 - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, b, d, c);
  }

  /** A tapered tube along points (a stem, a trunk, a branch). */
  tube(points: Vector3[], r0: number, r1: number, sides: number, c: RGB, shadeLow = 0.7): void {
    const base = this.pos.length / 3;
    const up = new Vector3(0, 1, 0);
    const side = new Vector3();
    const other = new Vector3();
    const dir = new Vector3();
    points.forEach((p, i) => {
      const next = points[Math.min(points.length - 1, i + 1)] ?? p;
      const prev = points[Math.max(0, i - 1)] ?? p;
      dir.subVectors(next, prev).normalize();
      side.crossVectors(dir, Math.abs(dir.y) > 0.95 ? new Vector3(1, 0, 0) : up).normalize();
      other.crossVectors(side, dir).normalize();
      const t = i / (points.length - 1);
      const r = r0 + (r1 - r0) * t;
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const ox = side.x * Math.cos(a) + other.x * Math.sin(a);
        const oy = side.y * Math.cos(a) + other.y * Math.sin(a);
        const oz = side.z * Math.cos(a) + other.z * Math.sin(a);
        this.vertex(p.x + ox * r, p.y + oy * r, p.z + oz * r, c, shadeLow + (1 - shadeLow) * t);
      }
    });
    for (let i = 0; i < points.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const a = base + i * sides + k;
        const b = base + i * sides + ((k + 1) % sides);
        this.quad(a, b, a + sides, b + sides);
      }
    }
  }

  geometry(smooth = true): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    if (smooth) g.computeVertexNormals();
    else g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    return g;
  }
}

/**
 * One leaf blade: it rises from `base` in direction `yaw` at `pitch`, droops along its length,
 * folds a little along the midrib. `shape` gives the width along the length (0..1).
 */
export function leaf(
  b: Builder,
  base: Vector3,
  yaw: number,
  pitch: number,
  length: number,
  width: number,
  droop: number,
  shape: (u: number) => number,
  c0: RGB,
  c1: RGB,
  along = 8,
) {
  const ACROSS = [-1, -0.45, 0, 0.45, 1];
  const start = b.pos.length / 3;
  const p = base.clone();
  const sx = -Math.sin(yaw);
  const sz = Math.cos(yaw);
  for (let i = 0; i <= along; i++) {
    const u = i / along;
    const pitchU = pitch - droop * u * u;
    if (i > 0) {
      const step = length / along;
      p.x += Math.cos(pitchU) * Math.cos(yaw) * step;
      p.z += Math.cos(pitchU) * Math.sin(yaw) * step;
      p.y += Math.sin(pitchU) * step;
    }
    const w = width * shape(u);
    const tone: RGB = [
      c0[0] + (c1[0] - c0[0]) * u,
      c0[1] + (c1[1] - c0[1]) * u,
      c0[2] + (c1[2] - c0[2]) * u,
    ];
    for (const v of ACROSS) {
      const fold = Math.abs(v) * w * 0.22;
      b.vertex(p.x + sx * v * w, p.y - fold, p.z + sz * v * w, tone, 1 - Math.abs(v) * 0.12);
    }
  }
  const row = ACROSS.length;
  for (let i = 0; i < along; i++) {
    for (let k = 0; k < row - 1; k++) {
      const a = start + i * row + k;
      b.quad(a, a + 1, a + row, a + row + 1);
    }
  }
}

export const oblong = (u: number) =>
  Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.04)), 0.65);
export const heart = (u: number) =>
  Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.7) * (1 + 0.25 * (1 - u));

const LEAF_DARK: RGB = [0.16, 0.36, 0.12];
const LEAF_LIGHT: RGB = [0.42, 0.62, 0.2];
const STEM: RGB = [0.35, 0.45, 0.18];

/** A banana-like plant: a soft stem and long leaves arching out (2.5–3 m tall). */
export function bananaGeometry(seed: number, lod = 0): BufferGeometry {
  const b = new Builder();
  const far = lod > 0;
  const h = 2 + hash2(seed, 1) * 0.7;
  b.tube(
    [new Vector3(0, 0, 0), new Vector3(0, h * 0.5, 0), new Vector3(0, h, 0)],
    0.16,
    0.1,
    far ? 3 : 6,
    STEM,
    0.6,
  );
  const n = 6 + Math.floor(hash2(seed, 2) * 2);
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i + 10) * 0.6;
    const pitch = 0.95 + hash2(seed, i + 20) * 0.4;
    leaf(
      b,
      new Vector3(0, h - 0.1, 0),
      yaw,
      pitch,
      2.6 + hash2(seed, i + 30) * 0.8,
      0.42,
      1.45,
      oblong,
      LEAF_DARK,
      LEAF_LIGHT,
      far ? 3 : 8,
    );
  }
  return b.geometry();
}

/** An "elephant ear": broad heart-shaped leaves on long stalks (1.6–2 m). */
export function earGeometry(seed: number, lod = 0): BufferGeometry {
  const b = new Builder();
  const far = lod > 0;
  const n = 6 + Math.floor(hash2(seed, 2) * 3);
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i + 10) * 0.5;
    const stalk = 1.1 + hash2(seed, i + 20) * 0.7;
    const lean = 0.35 + hash2(seed, i + 40) * 0.25;
    const top = new Vector3(Math.cos(yaw) * stalk * lean, stalk, Math.sin(yaw) * stalk * lean);
    b.tube(
      [new Vector3(0, 0, 0), top.clone().multiplyScalar(0.5), top],
      0.035,
      0.025,
      far ? 3 : 4,
      STEM,
      0.6,
    );
    leaf(
      b,
      top,
      yaw,
      0.2,
      1.3 + hash2(seed, i + 30) * 0.5,
      0.7,
      0.9,
      heart,
      [0.14, 0.33, 0.13],
      [0.3, 0.52, 0.18],
      far ? 3 : 7,
    );
  }
  return b.geometry();
}

/** One fern frond: an arching stalk with small leaflets on both sides (each one triangle). */
export function frond(
  b: Builder,
  base: Vector3,
  yaw: number,
  pitch: number,
  length: number,
  leaflet: number,
  droop: number,
  c0: RGB,
  c1: RGB,
  pairs = 14,
) {
  const p = base.clone();
  const sx = -Math.sin(yaw);
  const sz = Math.cos(yaw);
  const step = length / pairs;
  for (let i = 0; i < pairs; i++) {
    const u = (i + 0.5) / pairs;
    const pitchU = pitch - droop * u * u;
    const dx = Math.cos(pitchU) * Math.cos(yaw) * step;
    const dz = Math.cos(pitchU) * Math.sin(yaw) * step;
    const dy = Math.sin(pitchU) * step;
    const w = leaflet * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1));
    const tone: RGB = [
      c0[0] + (c1[0] - c0[0]) * u,
      c0[1] + (c1[1] - c0[1]) * u,
      c0[2] + (c1[2] - c0[2]) * u,
    ];
    for (const s of [-1, 1]) {
      const a = b.vertex(p.x, p.y, p.z, tone, 0.85);
      const c = b.vertex(p.x + dx, p.y + dy, p.z + dz, tone, 0.9);
      const tip = b.vertex(
        p.x + sx * w * s + dx * 1.6,
        p.y + dy - w * 0.25,
        p.z + sz * w * s + dz * 1.6,
        tone,
        1.05,
      );
      b.tri(a, c, tip);
    }
    p.x += dx;
    p.y += dy;
    p.z += dz;
  }
}

const FERN_DARK: RGB = [0.13, 0.33, 0.1];
const FERN_LIGHT: RGB = [0.38, 0.6, 0.18];

/** A low fern: fronds in a rosette (about 1 m). */
export function fernGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const n = 8 + Math.floor(hash2(seed, 2) * 4);
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i + 10) * 0.5;
    frond(
      b,
      new Vector3(0, 0.05, 0),
      yaw,
      1.0 + hash2(seed, i) * 0.3,
      1.0 + hash2(seed, i + 5) * 0.4,
      0.16,
      2.0,
      FERN_DARK,
      FERN_LIGHT,
    );
  }
  return b.geometry();
}

/** A tree fern: a thin furry trunk and a crown of long fronds (3–4 m). */
export function treeFernGeometry(seed: number, lod = 0): BufferGeometry {
  const b = new Builder();
  const h = 2.6 + hash2(seed, 1) * 1.2;
  const lean = (hash2(seed, 3) - 0.5) * 0.5;
  const top = new Vector3(lean, h, lean * 0.4);
  b.tube(
    [new Vector3(0, 0, 0), new Vector3(lean * 0.3, h * 0.5, 0), top],
    0.16,
    0.11,
    6,
    [0.33, 0.25, 0.17],
    0.6,
  );
  const n = 10;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i + 10) * 0.4;
    // The far form: fewer, bigger leaflets along the same fronds.
    const pairs = lod > 0 ? 6 : 16;
    const leaflet = lod > 0 ? 0.42 : 0.3;
    frond(b, top, yaw, 0.7, 2 + hash2(seed, i) * 0.6, leaflet, 2.2, FERN_DARK, FERN_LIGHT, pairs);
  }
  return b.geometry();
}

/** A palm: a slender leaning trunk with rings and a crown of long feathery fronds (7–11 m). */
export function palmGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const h = 7 + hash2(seed, 1) * 3.5;
  const lean = 1.2 + hash2(seed, 2) * 1.8;
  const pts: Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    pts.push(new Vector3(lean * t * t, h * t, 0));
  }
  b.tube(pts, 0.24, 0.15, 7, [0.48, 0.4, 0.3], 0.65);
  const top = pts[pts.length - 1] ?? new Vector3(0, h, 0);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i + 10) * 0.3;
    const up = i % 3 === 0 ? 0.9 : 0.35;
    frond(
      b,
      top,
      yaw,
      up,
      3.2 + hash2(seed, i) * 0.8,
      0.55,
      2.4,
      [0.2, 0.4, 0.12],
      [0.45, 0.62, 0.2],
      18,
    );
  }
  return b.geometry();
}

/** A grass tuft: thin curved blades (40 cm). */
export function grassGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i) * 0.8;
    const lean = 0.25 + hash2(seed, i + 9) * 0.5;
    const h = 0.3 + hash2(seed, i + 20) * 0.25;
    const ox = Math.cos(yaw) * 0.06;
    const oz = Math.sin(yaw) * 0.06;
    const sx = -Math.sin(yaw) * 0.025;
    const sz = Math.cos(yaw) * 0.025;
    const c0: RGB = [0.25, 0.42, 0.13];
    const c1: RGB = [0.55, 0.68, 0.27];
    const a = b.vertex(ox - sx, 0, oz - sz, c0, 0.8);
    const a2 = b.vertex(ox + sx, 0, oz + sz, c0, 0.8);
    const mx = ox + Math.cos(yaw) * lean * h * 0.5;
    const mz = oz + Math.sin(yaw) * lean * h * 0.5;
    const m = b.vertex(mx - sx * 0.7, h * 0.6, mz - sz * 0.7, c1, 0.95);
    const m2 = b.vertex(mx + sx * 0.7, h * 0.6, mz + sz * 0.7, c1, 0.95);
    const t = b.vertex(
      ox + Math.cos(yaw) * lean * h * 1.3,
      h,
      oz + Math.sin(yaw) * lean * h * 1.3,
      c1,
      1.1,
    );
    b.quad(a, a2, m, m2);
    b.tri(m, m2, t);
  }
  return b.geometry();
}

/**
 * A tree trunk, 1 m tall and 1 m thick (scaled per tree), with root flare. Kind 0 slightly
 * bent; 1 straight and slim (the umbrella tree); 2 leaning and crooked, on plank roots.
 */
export function trunkGeometry(sides = 7, kind = 0): BufferGeometry {
  const b = new Builder();
  const pts: Vector3[] = [];
  const BARK: RGB =
    kind === 1 ? [0.58, 0.52, 0.44] : kind === 2 ? [0.42, 0.34, 0.27] : [0.5, 0.41, 0.32];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    if (kind === 1) pts.push(new Vector3(Math.sin(t * 2) * 0.015, t, 0));
    else if (kind === 2) pts.push(new Vector3(Math.sin(t * 5) * 0.06, t, Math.sin(t * 3.3) * 0.06));
    else pts.push(new Vector3(Math.sin(t * 2.4) * 0.04, t, Math.cos(t * 1.7) * 0.03 - 0.03));
  }
  b.tube(pts, 0.5, kind === 1 ? 0.24 : 0.3, sides, BARK, 0.68);
  // A flared foot: the first ring wider.
  const flare = kind === 2 ? 1.25 : 1.6;
  for (let k = 0; k < sides; k++) {
    b.pos[k * 3] = (b.pos[k * 3] ?? 0) * flare;
    b.pos[k * 3 + 2] = (b.pos[k * 3 + 2] ?? 0) * flare;
  }
  if (kind === 2) {
    // Plank roots: thin walls running out from the foot and up the trunk, like a jungle giant.
    const fins = 5;
    for (let f = 0; f < fins; f++) {
      const a = (f / fins) * Math.PI * 2 + 0.4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = -sa * 0.05;
      const nz = ca * 0.05;
      const reach = 1.3 + 0.35 * Math.sin(f * 2.1);
      const up = 0.22 + 0.06 * Math.cos(f * 1.7);
      const dark: RGB = [BARK[0] * 0.85, BARK[1] * 0.85, BARK[2] * 0.85];
      // Two faces, each a triangle-ish wall from the trunk out to the ground.
      for (const s of [-1, 1]) {
        const p0 = b.vertex(ca * 0.3 + nx * s, -0.02, sa * 0.3 + nz * s, dark, 0.7);
        const p1 = b.vertex(ca * reach + nx * s, -0.02, sa * reach + nz * s, dark, 0.75);
        const p2 = b.vertex(ca * 0.55 + nx * s, up * 0.45, sa * 0.55 + nz * s, BARK, 0.85);
        const p3 = b.vertex(ca * 0.3 + nx * s, up, sa * 0.3 + nz * s, BARK, 0.9);
        if (s > 0) b.quad(p0, p1, p3, p2);
        else b.quad(p1, p0, p2, p3);
      }
    }
  }
  return b.geometry();
}

/**
 * A crown: soft blobs heaped into a dome, 1 m across (scaled per tree). Its normals lean out
 * from the crown's middle, so the light falls on it as on one soft cloud; the colour is darker
 * underneath and inside (baked shade). `blobs` and `detail` give the three steps of detail.
 */
export function crownGeometry(blobs: number, detail: number, kind = 0): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const centre = new Vector3(0, 0.15, 0);
  const v = new Vector3();
  const out = new Vector3();
  for (let i = 0; i < blobs; i++) {
    const a = (i / Math.max(1, blobs - 1)) * Math.PI * 2 * 1.618;
    const ring = i === 0 ? 0 : 0.5 + 0.12 * hash2(i, 3);
    const r = i === 0 ? 0.6 : 0.42 + 0.14 * hash2(i, 4);
    const cy = i === 0 ? 0.4 : -0.05 + 0.4 * hash2(i, 5);
    let cx = Math.cos(a) * ring;
    let cz = Math.sin(a) * ring;
    let ccy = cy;
    let rr = r;
    if (kind === 1) {
      // The umbrella: blobs spread in a flat wide ring, the middle one low and flat.
      cx *= 1.3;
      cz *= 1.3;
      ccy = i === 0 ? 0.12 : 0.02 + 0.1 * hash2(i, 5);
      // Bigger blobs, so they merge into one wide flat crown, not a stack of little ones.
      rr *= 1.3;
    } else if (kind === 2) {
      // Lopsided: the crown heavier on one side, one blob pushed out and up.
      cx += 0.22;
      if (i === 2) {
        cx += 0.25;
        ccy += 0.25;
        rr *= 0.85;
      }
    }
    const ico = new IcosahedronGeometry(rr, detail);
    const p = ico.getAttribute('position');
    const base = pos.length / 3;
    for (let k = 0; k < p.count; k++) {
      v.set(p.getX(k), p.getY(k) * (kind === 1 ? 0.55 : 0.88), p.getZ(k));
      const bump = 1 + 0.12 * fbm(v.x * 4 + i * 7, v.z * 4 + v.y * 3, 2, 31);
      v.multiplyScalar(bump).add(new Vector3(cx, ccy, cz));
      pos.push(v.x, v.y, v.z);
      out.copy(v).sub(centre).normalize();
      const own = new Vector3(p.getX(k), p.getY(k), p.getZ(k)).normalize();
      out.lerp(own, 0.35).normalize();
      nor.push(out.x, out.y, out.z);
      // Shade: dark underneath, light on top.
      const shade = 0.6 + 0.45 * Math.min(1, Math.max(0, (v.y + 0.4) / 1.3));
      col.push(lin(shade), lin(shade), lin(shade));
    }
    const index = ico.getIndex();
    if (index) for (let k = 0; k < index.count; k++) idx.push(base + index.getX(k));
    else for (let k = 0; k < p.count; k++) idx.push(base + k);
    ico.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  if (idx.length) g.setIndex(idx);
  return g;
}

/**
 * Lianas hanging round a tree's crown: three strands from under the crown edge down towards
 * the ground, winding in loose helices that widen lower down, and one loop sagging between
 * two points of the crown's edge; small leaves along them. 1 m tall (scaled by the tree's
 * height).
 */
export function lianaGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const strands: Vector3[][] = [];
  for (let s = 0; s < 3; s++) {
    const a = (s / 3) * Math.PI * 2 + hash2(seed, s) * 1.5;
    const r = 0.14 + hash2(seed, s + 5) * 0.05;
    const bottom = 0.05 + hash2(seed, s + 9) * 0.35;
    const turns = 2 + hash2(seed, s + 13) * 2;
    const pts: Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const y = 0.78 - (0.78 - bottom) * t;
      // Out a little and back, bowing away from the trunk.
      const rr = r * (1 - 0.35 * t) + Math.sin(Math.PI * t) * 0.04;
      const ph = t * turns * Math.PI * 2 + s * 2;
      const wind = 0.006 + 0.016 * t;
      pts.push(
        new Vector3(
          Math.cos(a + t * 0.4) * rr + Math.cos(ph) * wind,
          y,
          Math.sin(a + t * 0.4) * rr + Math.sin(ph) * wind,
        ),
      );
    }
    strands.push(pts);
  }
  // A loop: hanging between two places on the crown's edge, down to about the middle.
  {
    const a0 = hash2(seed, 21) * Math.PI * 2;
    const a1 = a0 + 0.9 + hash2(seed, 22) * 0.6;
    const r = 0.17;
    const drop = 0.25 + hash2(seed, 23) * 0.15;
    const pts: Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = a0 + (a1 - a0) * t;
      const rr = r + Math.sin(Math.PI * t) * 0.05;
      pts.push(
        new Vector3(Math.cos(a) * rr, 0.76 - Math.sin(Math.PI * t) * drop, Math.sin(a) * rr),
      );
    }
    strands.push(pts);
  }
  strands.forEach((pts, s) => {
    b.tube(pts, 0.0046, 0.0026, 5, [0.36, 0.38, 0.2], 0.8);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i] ?? new Vector3();
      for (let k = 0; k < 2; k++) {
        if (hash2(seed + s, i * 2 + k) < 0.35) continue;
        leaf(
          b,
          p,
          hash2(seed + s, i * 5 + k) * 6.28,
          -0.3,
          0.022,
          0.011,
          0.5,
          heart,
          [0.18, 0.4, 0.14],
          [0.36, 0.58, 0.2],
          3,
        );
      }
    }
  });
  return b.geometry();
}
