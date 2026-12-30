import { Vector3, type BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, crownGeometry, trunkGeometry, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

import { tinted } from './common';

/**
 * A clump of tall meadow grass about 1 m high: long thin blades leaning out, some with a
 * seed head (a thin golden ear) at the top.
 */
export function tallGrassGeometry(seed: number, blades: number): BufferGeometry {
  const b = new Builder();
  const low: RGB = [0.3, 0.46, 0.16];
  const high: RGB = [0.66, 0.74, 0.32];
  const ear: RGB = [0.86, 0.76, 0.42];
  for (let i = 0; i < blades; i++) {
    const yaw = (i / blades) * Math.PI * 2 + hash2(seed, i) * 1.2;
    const lean = 0.15 + hash2(seed, i + 7) * 0.35;
    const h = 0.6 + hash2(seed, i + 13) * 0.35;
    const cx = Math.cos(yaw);
    const cz = Math.sin(yaw);
    // Blades come up all over a patch about 0.7 m across, not from one point.
    const ox = (hash2(seed, i + 40) - 0.5) * 0.7;
    const oz = (hash2(seed, i + 41) - 0.5) * 0.7;
    const w = 0.022;
    const sx = -cz * w;
    const sz = cx * w;
    const at = (t: number) =>
      new Vector3(ox + cx * lean * h * t * t, h * t, oz + cz * lean * h * t * t);
    const p0 = at(0);
    const p1 = at(0.5);
    const p2 = at(1);
    const a = b.vertex(p0.x - sx, 0, p0.z - sz, low, 0.75);
    const a2 = b.vertex(p0.x + sx, 0, p0.z + sz, low, 0.75);
    const m = b.vertex(p1.x - sx * 0.8, p1.y, p1.z - sz * 0.8, high, 0.95);
    const m2 = b.vertex(p1.x + sx * 0.8, p1.y, p1.z + sz * 0.8, high, 0.95);
    const t = b.vertex(p2.x, p2.y, p2.z, high, 1.1);
    b.quad(a, a2, m, m2);
    b.tri(m, m2, t);
    if (i % 5 === 0) {
      // A seed head: a thin spindle on the blade's top.
      const top = at(1.06);
      const e0 = b.vertex(p2.x - sx * 0.9, p2.y - 0.02, p2.z - sz * 0.9, ear, 0.9);
      const e1 = b.vertex(p2.x + sx * 0.9, p2.y - 0.02, p2.z + sz * 0.9, ear, 0.9);
      const e2 = b.vertex(top.x, top.y + 0.08, top.z, ear, 1.15);
      b.tri(e0, e1, e2);
    }
  }
  return b.geometry();
}

/** Poppies: a few thin bending stems, each with a red cup of four petals and a dark eye. */
export function poppyGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const stem: RGB = [0.36, 0.5, 0.2];
  const petal: RGB = [0.92, 0.2, 0.12];
  const eye: RGB = [0.12, 0.1, 0.1];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const r = 0.05 + hash2(seed, i + 3) * 0.18;
    const h = 0.85 + hash2(seed, i + 6) * 0.3;
    const top = new Vector3(Math.cos(yaw) * r, h, Math.sin(yaw) * r);
    b.tube(
      [new Vector3(0, 0, 0), new Vector3(top.x * 0.4, h * 0.6, top.z * 0.4), top],
      0.008,
      0.006,
      3,
      stem,
      0.8,
    );
    const c = b.vertex(top.x, top.y + 0.01, top.z, eye, 1);
    for (let p = 0; p < 4; p++) {
      const a0 = (p / 4) * Math.PI * 2 + yaw;
      const a1 = a0 + Math.PI / 2;
      const am = (a0 + a1) / 2;
      const rim = 0.1;
      const v0 = b.vertex(
        top.x + Math.cos(a0) * rim * 0.5,
        top.y + 0.04,
        top.z + Math.sin(a0) * rim * 0.5,
        petal,
        0.85,
      );
      const v1 = b.vertex(
        top.x + Math.cos(am) * rim,
        top.y + 0.06,
        top.z + Math.sin(am) * rim,
        petal,
        1.15,
      );
      const v2 = b.vertex(
        top.x + Math.cos(a1) * rim * 0.5,
        top.y + 0.04,
        top.z + Math.sin(a1) * rim * 0.5,
        petal,
        0.85,
      );
      b.tri(c, v1, v0);
      b.tri(c, v2, v1);
    }
  }
  return b.geometry();
}

const BUSH: RGB = [0.52, 0.76, 0.36];

/** A round hazel bush, 1 m across (scaled per bush). */
export function bushGeometry(blobs: number, detail: number): BufferGeometry {
  return tinted(crownGeometry(blobs, detail, 0), BUSH);
}

/** The lone tree's parts: a broad old linden. */
export const lindenTrunk = (): BufferGeometry => tinted(trunkGeometry(10, 0), [1.0, 0.92, 0.82]);
export const lindenCrown = (): BufferGeometry =>
  tinted(crownGeometry(14, 2, 0), [0.56, 0.82, 0.34]);

/** Tall grass with waves of wind running over it, poppies, and round bushes. */
export function meadowKinds(): KindDraw[] {
  return [
    {
      name: 'grass',
      role: 'cover',
      parts: [
        {
          look: {
            key: 'meadow-grass',
            wind: 0.07,
            windHeight: 1,
            gusts: 0.32,
            shrink: true,
            thin: true,
            doubleSide: true,
          },
          steps: [{ geometry: tallGrassGeometry(5, 26), far: 110 }],
        },
      ],
    },
    {
      name: 'poppies',
      role: 'cover',
      parts: [
        {
          look: {
            key: 'meadow-poppies',
            wind: 0.08,
            windHeight: 0.8,
            gusts: 0.25,
            shrink: true,
            doubleSide: true,
          },
          steps: [{ geometry: poppyGeometry(2), far: 90 }],
        },
      ],
    },
    {
      name: 'bush',
      role: 'under',
      parts: [
        {
          look: { key: 'meadow-bush', wind: 0.05, windHeight: 2, flutter: 0.02, gusts: 0.06 },
          scale: [3.4, 2.4, 3.4],
          lift: 1,
          steps: [
            { geometry: bushGeometry(7, 2), far: 110, look: { fadeOut: 15 } },
            { geometry: bushGeometry(4, 0), near: 95, far: 520, look: { fadeIn: 15 } },
          ],
        },
      ],
    },
  ];
}

/** The bush-like tree the long-necks eat from: a young linden. */
export const lindenFeed = (): BufferGeometry => lindenCrown();
