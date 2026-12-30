import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { hash2 } from '@/components/jungle/noise';
import { Builder, crownGeometry, trunkGeometry, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

import { tinted } from './common';

/** Common reed: tall green stems with long leaves and a soft purple-brown plume on top, ~2.5 m. */
export function lakeReedGeometry(seed: number, stems: number): BufferGeometry {
  const b = new Builder();
  const stem: RGB = [0.44, 0.58, 0.26];
  const leaf: RGB = [0.5, 0.66, 0.3];
  const plume: RGB = [0.62, 0.48, 0.44];
  for (let i = 0; i < stems; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const r = hash2(seed, i + 4) * 0.5;
    const h = 1.9 + hash2(seed, i + 8) * 0.9;
    const lean = 0.1 + hash2(seed, i + 12) * 0.15;
    const x = Math.cos(yaw) * r;
    const z = Math.sin(yaw) * r;
    const tip = new Vector3(x + Math.cos(yaw) * lean * h, h, z + Math.sin(yaw) * lean * h);
    const mid = new Vector3(x, 0, z).lerp(tip, 0.5);
    b.tube([new Vector3(x, 0, z), mid, tip], 0.012, 0.008, 3, stem, 0.8);
    // The plume: a soft drooping feather to one side of the top.
    const py = tip.y;
    const dx = Math.cos(yaw + 0.6) * 0.25;
    const dz = Math.sin(yaw + 0.6) * 0.25;
    const p0 = b.vertex(tip.x - 0.04, py - 0.05, tip.z, plume, 0.85);
    const p1 = b.vertex(tip.x + 0.04, py - 0.05, tip.z, plume, 0.85);
    const p2 = b.vertex(tip.x + dx - 0.05, py + 0.08, tip.z + dz, plume, 1.1);
    const p3 = b.vertex(tip.x + dx + 0.05, py + 0.08, tip.z + dz, plume, 1.1);
    const p4 = b.vertex(tip.x + dx * 1.9, py - 0.12, tip.z + dz * 1.9, plume, 1.2);
    b.quad(p0, p1, p2, p3);
    b.tri(p2, p3, p4);
    // Two long leaves off the stem, arching out.
    for (let k = 0; k < 2; k++) {
      const a = yaw + (k ? 2.2 : -2.2);
      const base = new Vector3(x, 0, z).lerp(tip, 0.25 + k * 0.2);
      const out = new Vector3(Math.cos(a), 0, Math.sin(a));
      const w = new Vector3(-out.z, 0, out.x).multiplyScalar(0.03);
      const m = base
        .clone()
        .addScaledVector(out, 0.45)
        .setY(base.y + 0.35);
      const e = base
        .clone()
        .addScaledVector(out, 0.9)
        .setY(base.y + 0.1);
      const l0 = b.vertex(base.x - w.x, base.y, base.z - w.z, leaf, 0.8);
      const l1 = b.vertex(base.x + w.x, base.y, base.z + w.z, leaf, 0.8);
      const l2 = b.vertex(m.x - w.x, m.y, m.z - w.z, leaf, 1.05);
      const l3 = b.vertex(m.x + w.x, m.y, m.z + w.z, leaf, 1.05);
      const l4 = b.vertex(e.x, e.y, e.z, leaf, 1.1);
      b.quad(l0, l1, l2, l3);
      b.tri(l2, l3, l4);
    }
  }
  return b.geometry();
}

/** Water lilies: round pads with a notch lying on the water, a white or pink flower on some. */
export function lilyGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const pad: RGB = [0.3, 0.52, 0.2];
  const padLight: RGB = [0.42, 0.62, 0.26];
  for (let i = 0; i < 7; i++) {
    const a = hash2(seed, i) * Math.PI * 2;
    const r = Math.sqrt(hash2(seed, i + 20)) * 1.6;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.35 + hash2(seed, i + 40) * 0.25;
    const notch = hash2(seed, i + 60) * Math.PI * 2;
    const c = b.vertex(x, 0.04, z, padLight, 1);
    const ring: number[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = notch + 0.35 + (k / 10) * (Math.PI * 2 - 0.7);
      ring.push(b.vertex(x + Math.cos(t) * s, 0.035, z + Math.sin(t) * s, pad, 0.9));
    }
    for (let k = 0; k < 10; k++) b.tri(c, ring[k + 1] ?? 0, ring[k] ?? 0);
    if (i % 3 === 0) {
      const petal: RGB = i % 2 ? [0.98, 0.96, 0.92] : [0.98, 0.72, 0.82];
      const heart: RGB = [0.98, 0.82, 0.3];
      const top = b.vertex(x, 0.14, z, heart, 1.1);
      for (let p = 0; p < 8; p++) {
        const t = (p / 8) * Math.PI * 2;
        const t1 = t + 0.4;
        const v0 = b.vertex(
          x + Math.cos(t - 0.2) * 0.04,
          0.08,
          z + Math.sin(t - 0.2) * 0.04,
          petal,
          0.85,
        );
        const v1 = b.vertex(x + Math.cos(t1) * 0.14, 0.17, z + Math.sin(t1) * 0.14, petal, 1.15);
        const v2 = b.vertex(
          x + Math.cos(t + 0.6) * 0.04,
          0.08,
          z + Math.sin(t + 0.6) * 0.04,
          petal,
          0.85,
        );
        b.tri(top, v1, v0);
        b.tri(top, v2, v1);
      }
    }
  }
  return b.geometry(false);
}

/**
 * A weeping willow 1 m tall: a leaning trunk and a rounded top from which long thin strands
 * of leaves hang down nearly to the ground, like a curtain.
 */
export function willowGeometry(strands: number, segments: number): BufferGeometry {
  const trunk = tinted(trunkGeometry(7, 2), [0.95, 0.9, 0.82]);
  trunk.scale(0.09, 0.55, 0.09);
  const top = tinted(crownGeometry(7, 1, 0), [0.56, 0.72, 0.34]);
  top.scale(0.62, 0.42, 0.62);
  top.translate(0, 0.7, 0);
  const b = new Builder();
  const hi: RGB = [0.62, 0.78, 0.36];
  const lo: RGB = [0.5, 0.66, 0.28];
  for (let i = 0; i < strands; i++) {
    const a = (i / strands) * Math.PI * 2 + hash2(i, 1, 33) * 0.5;
    // From the dome's surface: low and wide at its rim, higher nearer its middle.
    const r0 = 0.08 + hash2(i, 2, 33) * 0.24;
    const y0 = 0.62 + 0.28 * (1 - r0 / 0.32) ** 2;
    const fall = 0.3 + hash2(i, 4, 33) * 0.45 + (y0 - 0.62) * 0.8;
    const out = new Vector3(Math.cos(a), 0, Math.sin(a));
    const w = new Vector3(-out.z, 0, out.x).multiplyScalar(0.012);
    const tone = 0.85 + hash2(i, 5, 33) * 0.3;
    let prev: [number, number] | null = null;
    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      // Out and over first, then hanging straight down.
      const rr = r0 + 0.1 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5);
      const y = y0 + 0.04 * Math.sin(t * Math.PI * 0.6) - fall * t * t;
      const c = t < 0.4 ? hi : lo;
      const sh = (1 - t * 0.3) * tone;
      const v0 = b.vertex(out.x * rr - w.x, y, out.z * rr - w.z, c, sh);
      const v1 = b.vertex(out.x * rr + w.x, y, out.z * rr + w.z, c, sh);
      if (prev) b.quad(prev[0], prev[1], v0, v1);
      prev = [v0, v1];
    }
  }
  const hang = b.geometry();
  const out = mergeGeometries([trunk, top, hang]);
  trunk.dispose();
  top.dispose();
  hang.dispose();
  return out;
}

/** Reeds along the shore, water lilies on the water, weeping willows on the banks. */
export function lakeKinds(): KindDraw[] {
  return [
    {
      name: 'reeds',
      role: 'under',
      parts: [
        {
          look: { key: 'lake-reeds', wind: 0.16, windHeight: 2.5, shrink: true, doubleSide: true },
          steps: [
            { geometry: lakeReedGeometry(2, 14), far: 100, look: { fadeOut: 12 } },
            { geometry: lakeReedGeometry(6, 5), near: 90, far: 240, look: { fadeIn: 12 } },
          ],
        },
      ],
    },
    {
      name: 'lilies',
      role: 'cover',
      parts: [
        {
          look: { key: 'lake-lilies', wind: 0, windHeight: 1, shrink: true, canopy: false },
          steps: [{ geometry: lilyGeometry(4), far: 140 }],
        },
      ],
    },
    {
      name: 'willow',
      role: 'tall',
      parts: [
        {
          look: { key: 'lake-willow', wind: 0.35, windHeight: 12, doubleSide: true, canopy: false },
          scale: [16, 14, 16],
          steps: [
            { geometry: willowGeometry(220, 6), far: 140, look: { fadeOut: 15 } },
            { geometry: willowGeometry(70, 3), near: 125, far: 900, look: { fadeIn: 15 } },
          ],
        },
      ],
    },
  ];
}

/** The tree the long-necks eat from: a willow's rounded top. */
export const willowTopFeed = (): BufferGeometry =>
  tinted(crownGeometry(9, 2, 0), [0.62, 0.78, 0.4]);
