import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { hash2 } from '@/components/jungle/noise';
import { Builder, crownGeometry, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

import { tinted } from './common';

/** Reeds: a clump of tall thin stalks and blades, some with a brown cattail head, ~2 m. */
export function reedGeometry(seed: number, stalks: number): BufferGeometry {
  const b = new Builder();
  const low: RGB = [0.42, 0.48, 0.22];
  const high: RGB = [0.7, 0.68, 0.36];
  const head: RGB = [0.42, 0.26, 0.14];
  for (let i = 0; i < stalks; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const r = hash2(seed, i + 5) * 0.35;
    const lean = 0.08 + hash2(seed, i + 9) * 0.2;
    const h = 1.5 + hash2(seed, i + 11) * 0.8;
    const x = Math.cos(yaw) * r;
    const z = Math.sin(yaw) * r;
    const tip = new Vector3(x + Math.cos(yaw) * lean * h, h, z + Math.sin(yaw) * lean * h);
    if (i % 3 === 0) {
      b.tube(
        [new Vector3(x, 0, z), new Vector3((x + tip.x) / 2, h / 2, (z + tip.z) / 2), tip],
        0.012,
        0.01,
        3,
        low,
        0.8,
      );
      // The cattail: a fat brown spindle near the top.
      const a = tip.clone().lerp(new Vector3(x, 0, z), 0.2);
      b.tube([a, a.clone().lerp(tip, 0.6)], 0.045, 0.04, 5, head, 0.85);
    } else {
      // A flat blade, bending out.
      const sx = -Math.sin(yaw) * 0.03;
      const sz = Math.cos(yaw) * 0.03;
      const m = new Vector3(x, 0, z).lerp(tip, 0.55);
      m.y = h * 0.6;
      const p0 = b.vertex(x - sx, 0, z - sz, low, 0.7);
      const p1 = b.vertex(x + sx, 0, z + sz, low, 0.7);
      const p2 = b.vertex(m.x - sx * 0.7, m.y, m.z - sz * 0.7, high, 0.95);
      const p3 = b.vertex(m.x + sx * 0.7, m.y, m.z + sz * 0.7, high, 0.95);
      const p4 = b.vertex(tip.x * 1.15, h * 0.95, tip.z * 1.15, high, 1.1);
      b.quad(p0, p1, p2, p3);
      b.tri(p2, p3, p4);
    }
  }
  return b.geometry();
}

/** Duckweed: a raft of tiny round leaves lying on the water, ~2 m across. */
export function duckweedGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const c0: RGB = [0.46, 0.66, 0.18];
  const c1: RGB = [0.6, 0.78, 0.24];
  for (let i = 0; i < 46; i++) {
    const a = hash2(seed, i) * Math.PI * 2;
    const r = Math.sqrt(hash2(seed, i + 50)) * 1.1;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.05 + hash2(seed, i + 90) * 0.08;
    const c = i % 2 ? c0 : c1;
    const m = b.vertex(x, 0.03, z, c, 1.05);
    const ring: number[] = [];
    for (let k = 0; k < 5; k++) {
      const t = (k / 5) * Math.PI * 2;
      ring.push(b.vertex(x + Math.cos(t) * s, 0.03, z + Math.sin(t) * s, c, 0.95));
    }
    for (let k = 0; k < 5; k++) b.tri(m, ring[(k + 1) % 5] ?? 0, ring[k] ?? 0);
  }
  return b.geometry(false);
}

/** A hummock: a low round tussock of earth and moss with a tuft of sedge on top. */
export function hummockGeometry(seed: number): BufferGeometry {
  const mound = tinted(crownGeometry(5, 1, 0), [0.46, 0.48, 0.24]);
  mound.scale(0.9, 0.6, 0.9);
  mound.translate(0, 0.1, 0);
  const b = new Builder();
  const sedge: RGB = [0.62, 0.66, 0.3];
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2 + hash2(seed, i) * 0.6;
    const h = 0.5 + hash2(seed, i + 20) * 0.4;
    const x = Math.cos(yaw) * 0.12;
    const z = Math.sin(yaw) * 0.12;
    const sx = -Math.sin(yaw) * 0.02;
    const sz = Math.cos(yaw) * 0.02;
    const p0 = b.vertex(x - sx, 0.3, z - sz, sedge, 0.75);
    const p1 = b.vertex(x + sx, 0.3, z + sz, sedge, 0.75);
    const p2 = b.vertex(
      x + Math.cos(yaw) * h * 0.7,
      0.3 + h,
      z + Math.sin(yaw) * h * 0.7,
      sedge,
      1.1,
    );
    b.tri(p0, p1, p2);
  }
  const tuft = b.geometry();
  const out = mergeGeometries([mound, tuft]);
  mound.dispose();
  tuft.dispose();
  return out;
}

/** One dead tree, at a place in the world: a crooked grey trunk and a few bare twisted limbs. */
export function deadTree(b: Builder, at: Vector3, height: number, seed: number): void {
  const grey: RGB = [0.56, 0.54, 0.48];
  const lean = hash2(seed, 1) * Math.PI * 2;
  const trunk: Vector3[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const wob = Math.sin(t * 5 + seed) * 0.6 * t;
    trunk.push(
      new Vector3(
        at.x + Math.cos(lean) * (t * t * height * 0.18 + wob),
        at.y - 0.5 + t * height,
        at.z + Math.sin(lean) * (t * t * height * 0.18) + Math.cos(t * 4 + seed) * 0.5 * t,
      ),
    );
  }
  b.tube(trunk, height * 0.05, height * 0.012, 8, grey, 0.55);
  const limbs = 4 + Math.floor(hash2(seed, 2) * 3);
  for (let l = 0; l < limbs; l++) {
    const from = trunk[3 + Math.floor(hash2(seed, l + 10) * 5)] ?? at;
    const a = hash2(seed, l + 20) * Math.PI * 2;
    const len = height * (0.25 + hash2(seed, l + 30) * 0.25);
    const pts: Vector3[] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const bend = Math.sin(t * 3 + l) * 0.8;
      pts.push(
        new Vector3(
          from.x + Math.cos(a + bend * 0.3) * len * t,
          from.y + len * t * (0.5 + 0.3 * Math.sin(l)) - t * t * len * 0.15,
          from.z + Math.sin(a + bend * 0.3) * len * t,
        ),
      );
    }
    b.tube(pts, height * 0.018, height * 0.004, 5, grey, 0.75);
  }
}

/** Reeds by the water and in it, duckweed on the water, hummocks between. */
export function swampKinds(): KindDraw[] {
  return [
    {
      name: 'reeds',
      role: 'under',
      parts: [
        {
          look: { key: 'swamp-reeds', wind: 0.12, windHeight: 2, shrink: true, doubleSide: true },
          steps: [
            { geometry: reedGeometry(3, 18), far: 90, look: { fadeOut: 12 } },
            { geometry: reedGeometry(4, 7), near: 80, far: 220, look: { fadeIn: 12 } },
          ],
        },
      ],
    },
    {
      name: 'duckweed',
      role: 'cover',
      parts: [
        {
          look: { key: 'swamp-duckweed', wind: 0, windHeight: 1, shrink: true, canopy: false },
          steps: [{ geometry: duckweedGeometry(5), far: 120 }],
        },
      ],
    },
    {
      name: 'hummock',
      role: 'under',
      parts: [
        {
          look: { key: 'swamp-hummock', wind: 0.04, windHeight: 1, shrink: true },
          steps: [{ geometry: hummockGeometry(7), far: 110 }],
        },
      ],
    },
  ];
}

/** The tree the long-necks eat from: a swamp willow, its crown a dull yellow-green. */
export const willowFeed = (): BufferGeometry => tinted(crownGeometry(8, 2, 1), [0.66, 0.74, 0.36]);
