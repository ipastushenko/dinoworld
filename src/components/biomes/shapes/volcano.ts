import { Vector3, type BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, frond, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

const CHAR: RGB = [0.13, 0.11, 0.1];
const CHAR_LIGHT: RGB = [0.3, 0.27, 0.25];
const EMBER: RGB = [0.62, 0.22, 0.08];

/**
 * A burnt trunk, ~9 m: black charred wood, its top snapped off, a few broken stubs of branches,
 * a glow of embers low down in a crack.
 */
export function burntTrunkGeometry(seed: number, sides: number, stubs: boolean): BufferGeometry {
  const b = new Builder();
  const lean = hash2(seed, 1) * Math.PI * 2;
  const height = 7 + hash2(seed, 2) * 3;
  const pts: Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(
      new Vector3(
        Math.cos(lean) * t * t * 0.5 + Math.sin(t * 5 + seed) * 0.08,
        -0.4 + t * height,
        Math.sin(lean) * t * t * 0.5,
      ),
    );
  }
  b.tube(pts, 0.38, 0.16, sides, CHAR, 0.6);
  // The snapped top: a few jagged splinters.
  const top = pts[pts.length - 1] ?? new Vector3(0, height, 0);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + seed;
    const r = 0.14;
    const p0 = b.vertex(top.x + Math.cos(a) * r, top.y, top.z + Math.sin(a) * r, CHAR, 0.9);
    const p1 = b.vertex(
      top.x + Math.cos(a + 1.2) * r,
      top.y,
      top.z + Math.sin(a + 1.2) * r,
      CHAR,
      0.9,
    );
    const tip = b.vertex(
      top.x + Math.cos(a + 0.6) * r * 0.6,
      top.y + 0.4 + hash2(seed, k + 40) * 0.6,
      top.z + Math.sin(a + 0.6) * r * 0.6,
      CHAR_LIGHT,
      1.1,
    );
    b.tri(p0, p1, tip);
  }
  if (stubs) {
    const n = 3 + Math.floor(hash2(seed, 3) * 3);
    for (let l = 0; l < n; l++) {
      const from = pts[2 + Math.floor(hash2(seed, l + 10) * 4)] ?? top;
      const a = hash2(seed, l + 20) * Math.PI * 2;
      const len = 0.7 + hash2(seed, l + 30) * 1.3;
      b.tube(
        [
          from.clone(),
          new Vector3(from.x + Math.cos(a) * len, from.y + len * 0.45, from.z + Math.sin(a) * len),
        ],
        0.08,
        0.03,
        4,
        CHAR,
        0.8,
      );
    }
    // Embers glowing in a crack at the foot.
    const ea = hash2(seed, 5) * Math.PI * 2;
    const ex = Math.cos(ea) * 0.39;
    const ez = Math.sin(ea) * 0.39;
    const e0 = b.vertex(ex, 0.05, ez, EMBER, 1.6);
    const e1 = b.vertex(ex - Math.sin(ea) * 0.08, 0.7, ez + Math.cos(ea) * 0.08, EMBER, 1.6);
    const e2 = b.vertex(ex + Math.sin(ea) * 0.08, 0.5, ez - Math.cos(ea) * 0.08, EMBER, 1.6);
    b.tri(e0, e1, e2);
  }
  return b.geometry();
}

const YOUNG: RGB = [0.3, 0.52, 0.1];
const YOUNG_TIP: RGB = [0.66, 0.84, 0.26];

/**
 * A young fern coming up through the ash: a few bright fronds and curled fiddleheads, ~0.8 m.
 */
export function ashFernGeometry(seed: number, pairs: number): BufferGeometry {
  const b = new Builder();
  const n = 5 + Math.floor(hash2(seed, 1) * 3);
  const foot = new Vector3();
  for (let i = 0; i < n; i++) {
    const yaw = (i / n) * Math.PI * 2 + hash2(seed, i + 3) * 0.5;
    frond(b, foot, yaw, 1.1, 0.7 + hash2(seed, i + 9) * 0.25, 0.09, 1.5, YOUNG, YOUNG_TIP, pairs);
  }
  // Fiddleheads: short stalks with a curl at the top.
  for (let k = 0; k < 3; k++) {
    const a = hash2(seed, k + 50) * Math.PI * 2;
    const pts: Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const curl = t > 0.6 ? (t - 0.6) * 9 : 0;
      pts.push(
        new Vector3(
          Math.cos(a) * (0.05 + Math.sin(curl) * 0.06),
          0.45 * Math.min(t / 0.6, 1) - (1 - Math.cos(curl)) * 0.04,
          Math.sin(a) * (0.05 + Math.sin(curl) * 0.06),
        ),
      );
    }
    b.tube(pts, 0.018, 0.012, 4, YOUNG_TIP, 0.8);
  }
  return b.geometry();
}

/** A tussock of tough grass on the ash: wiry grey-green blades and pale seed heads, ~0.6 m. */
export function ashGrassGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const low: RGB = [0.3, 0.32, 0.22];
  const high: RGB = [0.62, 0.6, 0.44];
  const head: RGB = [0.82, 0.74, 0.58];
  for (let i = 0; i < 14; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const h = 0.35 + hash2(seed, i + 5) * 0.3;
    const lean = 0.35 + hash2(seed, i + 9) * 0.3;
    const sx = -Math.sin(yaw) * 0.012;
    const sz = Math.cos(yaw) * 0.012;
    const tx = Math.cos(yaw) * lean * h;
    const tz = Math.sin(yaw) * lean * h;
    const p0 = b.vertex(-sx, 0, -sz, low, 0.7);
    const p1 = b.vertex(sx, 0, sz, low, 0.7);
    const p2 = b.vertex(tx, h, tz, high, 1.05);
    b.tri(p0, p1, p2);
    if (i % 3 === 0) {
      // A seed head: a small pale spike at the tip.
      const q0 = b.vertex(tx - sx * 2, h, tz - sz * 2, head, 1.1);
      const q1 = b.vertex(tx + sx * 2, h, tz + sz * 2, head, 1.1);
      const q2 = b.vertex(tx * 1.15, h + 0.12, tz * 1.15, head, 1.2);
      b.tri(q0, q1, q2);
    }
  }
  return b.geometry();
}

/** Burnt trunks, young ferns, tough grass. */
export function volcanoKinds(): KindDraw[] {
  return [
    {
      name: 'burnt',
      role: 'tall',
      parts: [
        {
          look: { key: 'volcano-burnt', wind: 0, windHeight: 10 },
          steps: [
            { geometry: burntTrunkGeometry(4, 8, true), far: 120, look: { fadeOut: 15 } },
            {
              geometry: burntTrunkGeometry(4, 5, false),
              near: 105,
              far: 900,
              look: { fadeIn: 15 },
            },
          ],
        },
      ],
    },
    {
      name: 'fern',
      role: 'under',
      parts: [
        {
          look: {
            key: 'volcano-fern',
            wind: 0.06,
            windHeight: 0.8,
            shrink: true,
            doubleSide: true,
          },
          steps: [
            { geometry: ashFernGeometry(7, 10), far: 70, look: { fadeOut: 10 } },
            { geometry: ashFernGeometry(7, 4), near: 60, far: 160, look: { fadeIn: 10 } },
          ],
        },
      ],
    },
    {
      name: 'ashgrass',
      role: 'cover',
      parts: [
        {
          look: {
            key: 'volcano-grass',
            wind: 0.08,
            windHeight: 0.6,
            gusts: 0.05,
            shrink: true,
            doubleSide: true,
          },
          steps: [{ geometry: ashGrassGeometry(5), far: 90 }],
        },
      ],
    },
  ];
}

/** The tree the long-necks eat from here: a tree fern's crown, a rosette of big arching fronds. */
export const treeFernFeed = (): BufferGeometry => {
  const b = new Builder();
  const dark: RGB = [0.16, 0.36, 0.12];
  const light: RGB = [0.42, 0.62, 0.2];
  const mid = new Vector3(0, 0, 0);
  for (let i = 0; i < 11; i++) {
    const yaw = (i / 11) * Math.PI * 2 + hash2(i, 1, 77) * 0.3;
    frond(b, mid, yaw, 0.7, 0.55, 0.07, 1.6, dark, light, 9);
  }
  return b.geometry();
};
