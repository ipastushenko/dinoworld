import { Vector3, type BufferGeometry } from 'three';

import { fbm, hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

const CACTUS: RGB = [0.38, 0.56, 0.36];
const CACTUS_LIGHT: RGB = [0.5, 0.68, 0.44];

/** A ribbed column (a cactus stem): a tube with ridges, rounded at the top. */
function ribbed(b: Builder, pts: Vector3[], r: number, ribs: number): void {
  const base = b.pos.length / 3;
  const sides = ribs * 2;
  const up = new Vector3(0, 1, 0);
  const side = new Vector3();
  const other = new Vector3();
  const dir = new Vector3();
  pts.forEach((p, i) => {
    const next = pts[Math.min(pts.length - 1, i + 1)] ?? p;
    const prev = pts[Math.max(0, i - 1)] ?? p;
    dir.subVectors(next, prev).normalize();
    side.crossVectors(dir, Math.abs(dir.y) > 0.95 ? new Vector3(1, 0, 0) : up).normalize();
    other.crossVectors(side, dir).normalize();
    const t = i / (pts.length - 1);
    // A dome at the top: the last rings close in.
    const close = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const rr = r * close * (k % 2 === 0 ? 1 : 0.82);
      const ox = side.x * Math.cos(a) + other.x * Math.sin(a);
      const oy = side.y * Math.cos(a) + other.y * Math.sin(a);
      const oz = side.z * Math.cos(a) + other.z * Math.sin(a);
      b.vertex(
        p.x + ox * rr,
        p.y + oy * rr,
        p.z + oz * rr,
        k % 2 === 0 ? CACTUS_LIGHT : CACTUS,
        0.75 + 0.3 * t,
      );
    }
  });
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, c, a + sides, c + sides);
    }
  }
}

/** A column cactus 1 m tall with one to three arms bending up. */
export function cactusGeometry(seed: number, ribs: number, rings: number): BufferGeometry {
  const b = new Builder();
  const stem: Vector3[] = [];
  for (let i = 0; i <= rings; i++) stem.push(new Vector3(0, (i / rings) * 1.0, 0));
  ribbed(b, stem, 0.1, ribs);
  const arms = 1 + Math.floor(hash2(seed, 1) * 3);
  for (let a = 0; a < arms; a++) {
    const yaw = hash2(seed, a + 10) * Math.PI * 2;
    const from = 0.3 + hash2(seed, a + 20) * 0.3;
    const out = 0.18 + hash2(seed, a + 30) * 0.08;
    const top = from + 0.25 + hash2(seed, a + 40) * 0.25;
    const cx = Math.cos(yaw);
    const cz = Math.sin(yaw);
    const pts: Vector3[] = [];
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const bend = Math.min(1, t * 2.2);
      const x = out * Math.sin(bend * Math.PI * 0.5);
      const y = from + (t < 0.45 ? 0.05 * t : (t - 0.45) / 0.55) * (top - from);
      pts.push(new Vector3(cx * x, y, cz * x));
    }
    ribbed(b, pts, 0.065, ribs - 2);
  }
  return b.geometry();
}

/** A dry bush: a tangle of thin grey-brown twigs from one root, a few dull leaves. */
export function dryBushGeometry(seed: number, twigs: number): BufferGeometry {
  const b = new Builder();
  const wood: RGB = [0.56, 0.48, 0.38];
  const leaf: RGB = [0.62, 0.62, 0.4];
  for (let i = 0; i < twigs; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const up = 0.35 + hash2(seed, i + 7) * 0.5;
    const len = 0.5 + hash2(seed, i + 9) * 0.5;
    const pts: Vector3[] = [];
    for (let k = 0; k <= 3; k++) {
      const t = k / 3;
      const kink = Math.sin(t * 7 + i) * 0.06;
      pts.push(
        new Vector3(
          Math.cos(yaw + kink * 3) * len * t * (1 - up * 0.5),
          len * t * up + Math.sin(t * Math.PI) * 0.1,
          Math.sin(yaw + kink * 3) * len * t * (1 - up * 0.5),
        ),
      );
    }
    b.tube(pts, 0.018, 0.005, 3, wood, 0.75);
    const tip = pts[3] ?? new Vector3();
    if (i % 2 === 0) {
      const l0 = b.vertex(tip.x, tip.y, tip.z, leaf, 1);
      const l1 = b.vertex(tip.x + 0.06, tip.y + 0.05, tip.z, leaf, 1.1);
      const l2 = b.vertex(tip.x, tip.y + 0.05, tip.z + 0.06, leaf, 0.9);
      b.tri(l0, l1, l2);
    }
  }
  return b.geometry();
}

const SANDSTONE: readonly RGB[] = [
  [0.86, 0.5, 0.32],
  [0.78, 0.42, 0.28],
  [0.92, 0.66, 0.44],
];
/** The rock's colour by height: bands of red and pale sandstone. */
const band = (y: number): RGB =>
  SANDSTONE[Math.floor(Math.abs(y) / 2.6 + fbm(y, 0.5, 1, 3)) % 3] ?? [0.8, 0.5, 0.3];

/**
 * A natural arch in place: a thick bent span of banded sandstone over a gap, its feet wide.
 * `span` between the feet, `height` of the top, `yaw` the way it faces.
 */
export function archRock(
  b: Builder,
  at: Vector3,
  span: number,
  height: number,
  yaw: number,
  seed: number,
): void {
  const pts: Vector3[] = [];
  const n = 16;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = Math.PI * t;
    const x = -Math.cos(a) * span * 0.5;
    const y = Math.sin(a) * height;
    pts.push(new Vector3(at.x + Math.cos(yaw) * x, at.y + y - 2, at.z - Math.sin(yaw) * x));
  }
  const sides = 12;
  const base = b.pos.length / 3;
  const dir = new Vector3();
  const side = new Vector3();
  const other = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  pts.forEach((p, i) => {
    const next = pts[Math.min(n, i + 1)] ?? p;
    const prev = pts[Math.max(0, i - 1)] ?? p;
    dir.subVectors(next, prev).normalize();
    side.crossVectors(dir, other).normalize();
    const t = i / n;
    // Thick at the feet, thinner at the top; rough and wide across.
    const r = height * (0.16 + 0.22 * Math.abs(Math.cos(Math.PI * t)) ** 2);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const rough = 1 + 0.18 * fbm(i * 0.7 + seed, k * 0.9, 2, 5);
      const ox = (side.x * Math.cos(a) * 0.9 + other.x * Math.sin(a) * 1.3) * r * rough;
      const oy = side.y * Math.cos(a) * 0.9 * r * rough;
      const oz = (side.z * Math.cos(a) * 0.9 + other.z * Math.sin(a) * 1.3) * r * rough;
      const y = p.y + oy;
      b.vertex(p.x + ox, y, p.z + oz, band(y - at.y), 0.7 + 0.35 * Math.max(0, Math.cos(a)));
    }
  });
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, c, a + sides, c + sides);
    }
  }
}

/** A butte in place: a tall rock with steep stepped sides and a flat top, banded. */
export function butte(b: Builder, at: Vector3, r: number, height: number, seed: number): void {
  const sides = 14;
  const rings = 7;
  const base = b.pos.length / 3;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    // Steps: a ledge every other ring.
    const step = 1 - (0.18 * Math.floor(t * 3)) / 3 - (i === rings ? 0.06 : 0);
    const y = at.y - 3 + t * (height + 3);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const rr = r * step * (1 + 0.22 * fbm(k * 0.8 + seed, i * 0.6, 2, 6)) * (1.25 - t * 0.25);
      b.vertex(at.x + Math.cos(a) * rr, y, at.z + Math.sin(a) * rr, band(y - at.y), 0.72 + 0.3 * t);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, c, a + sides, c + sides);
    }
  }
  // The flat top.
  const topY = at.y + height;
  const mid = b.vertex(at.x, topY, at.z, band(height), 1.05);
  for (let k = 0; k < sides; k++)
    b.tri(mid, base + rings * sides + ((k + 1) % sides), base + rings * sides + k);
}

/** Column cacti and dry bushes. */
export function desertKinds(): KindDraw[] {
  return [
    {
      name: 'cactus',
      role: 'tall',
      parts: [
        {
          look: { key: 'desert-cactus', wind: 0, windHeight: 1 },
          scale: [5, 7, 5],
          steps: [
            { geometry: cactusGeometry(3, 8, 10), far: 120, look: { fadeOut: 15 } },
            { geometry: cactusGeometry(3, 5, 5), near: 105, far: 700, look: { fadeIn: 15 } },
          ],
        },
      ],
    },
    {
      name: 'drybush',
      role: 'under',
      parts: [
        {
          look: { key: 'desert-drybush', wind: 0.05, windHeight: 1, shrink: true },
          scale: [1.6, 1.4, 1.6],
          steps: [{ geometry: dryBushGeometry(4, 22), far: 110 }],
        },
      ],
    },
  ];
}

/** The tree the long-necks eat from here: a tall cactus-like dragon tree crown, grey-green. */
export const desertFeed = (): BufferGeometry => {
  const b = new Builder();
  const leaf: RGB = [0.5, 0.6, 0.38];
  // A dragon tree's dense umbrella: many stiff sword leaves fanning out from short branch ends.
  for (let i = 0; i < 160; i++) {
    const a = hash2(i, 1, 44) * Math.PI * 2;
    const up = hash2(i, 2, 44) * 0.5;
    const r = Math.sqrt(hash2(i, 3, 44)) * 0.42;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = 0.12 - (r / 0.42) ** 2 * 0.18;
    const la = a + (hash2(i, 4, 44) - 0.5) * 1.5;
    const len = 0.16 + hash2(i, 5, 44) * 0.1;
    const w = 0.02;
    const t0 = b.vertex(x - Math.sin(la) * w, y, z + Math.cos(la) * w, leaf, 0.75);
    const t1 = b.vertex(x + Math.sin(la) * w, y, z - Math.cos(la) * w, leaf, 0.75);
    const t2 = b.vertex(
      x + Math.cos(la) * len,
      y + up * len * 2,
      z + Math.sin(la) * len,
      leaf,
      1.15,
    );
    b.tri(t0, t1, t2);
  }
  return b.geometry(false);
};
