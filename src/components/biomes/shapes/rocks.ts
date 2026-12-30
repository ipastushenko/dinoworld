import type { Vector3, BufferGeometry } from 'three';

import { fbm, hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

/** A tuft of mountain grass: short stiff golden-green blades, ~0.4 m. */
export function mountainGrassGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const low: RGB = [0.46, 0.5, 0.26];
  const high: RGB = [0.78, 0.74, 0.42];
  for (let i = 0; i < 18; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const h = 0.25 + hash2(seed, i + 5) * 0.25;
    const lean = 0.2 + hash2(seed, i + 9) * 0.35;
    const ox = (hash2(seed, i + 13) - 0.5) * 0.25;
    const oz = (hash2(seed, i + 17) - 0.5) * 0.25;
    const sx = -Math.sin(yaw) * 0.015;
    const sz = Math.cos(yaw) * 0.015;
    const p0 = b.vertex(ox - sx, 0, oz - sz, low, 0.75);
    const p1 = b.vertex(ox + sx, 0, oz + sz, low, 0.75);
    const p2 = b.vertex(ox + Math.cos(yaw) * lean * h, h, oz + Math.sin(yaw) * lean * h, high, 1.1);
    b.tri(p0, p1, p2);
  }
  return b.geometry();
}

/** Lichen: a crust of round blotches flat on the ground, orange, yellow-green and grey. */
export function lichenGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const tones: readonly RGB[] = [
    [0.9, 0.56, 0.2],
    [0.74, 0.76, 0.36],
    [0.7, 0.7, 0.64],
  ];
  for (let i = 0; i < 9; i++) {
    const a = hash2(seed, i) * Math.PI * 2;
    const r = Math.sqrt(hash2(seed, i + 30)) * 0.8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const s = 0.1 + hash2(seed, i + 60) * 0.2;
    const c = tones[i % 3] ?? [0.8, 0.6, 0.3];
    const m = b.vertex(x, 0.03, z, c, 1);
    const ring: number[] = [];
    for (let k = 0; k < 7; k++) {
      const t = (k / 7) * Math.PI * 2;
      const rr = s * (0.75 + 0.25 * Math.sin(t * 3 + i));
      ring.push(b.vertex(x + Math.cos(t) * rr, 0.02, z + Math.sin(t) * rr, c, 0.85));
    }
    for (let k = 0; k < 7; k++) b.tri(m, ring[(k + 1) % 7] ?? 0, ring[k] ?? 0);
  }
  return b.geometry(false);
}

const STONE: readonly RGB[] = [
  [0.62, 0.6, 0.58],
  [0.54, 0.53, 0.52],
  [0.7, 0.66, 0.6],
];
const TOP_GREEN: RGB = [0.4, 0.52, 0.28];

/**
 * A stone pillar in place: a tall faceted column, a little narrower up high, with ledges and
 * cracks; a cap of green (grass and dwarf shrubs) on its flat top.
 */
export function pillar(b: Builder, at: Vector3, r: number, height: number, seed: number): number {
  const sides = 9;
  const rings = 12;
  const base = b.pos.length / 3;
  let topY = at.y;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const y = at.y - 4 + t * (height + 4);
    topY = y;
    const ledge = i % 4 === 3 ? 0.9 : 1;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + seed;
      const rough = 1 + 0.18 * fbm(k * 1.3 + seed, i * 0.5, 2, 9);
      const rr = r * (1.15 - 0.3 * t) * rough * ledge;
      const c = STONE[(i + k + Math.floor(seed)) % 3] ?? [0.6, 0.6, 0.6];
      const top = i === rings ? TOP_GREEN : c;
      b.vertex(
        at.x + Math.cos(a) * rr,
        y,
        at.z + Math.sin(a) * rr,
        top,
        0.7 + 0.35 * (k % 3 === 0 ? 1 : 0.6),
      );
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, c, a + sides, c + sides);
    }
  }
  // The green top: a low dome.
  const mid = b.vertex(at.x, topY + r * 0.25, at.z, TOP_GREEN, 1.1);
  for (let k = 0; k < sides; k++)
    b.tri(mid, base + rings * sides + ((k + 1) % sides), base + rings * sides + k);
  return topY + r * 0.12;
}

/** Mountain grass and lichen. */
export function rocksKinds(): KindDraw[] {
  return [
    {
      name: 'grass',
      role: 'cover',
      parts: [
        {
          look: {
            key: 'rocks-grass',
            wind: 0.06,
            windHeight: 0.5,
            gusts: 0.08,
            shrink: true,
            doubleSide: true,
          },
          steps: [{ geometry: mountainGrassGeometry(3), far: 100 }],
        },
      ],
    },
    {
      name: 'lichen',
      role: 'cover',
      parts: [
        {
          look: { key: 'rocks-lichen', wind: 0, windHeight: 1, shrink: true, canopy: false },
          steps: [{ geometry: lichenGeometry(5), far: 90 }],
        },
      ],
    },
  ];
}

/** The tree the long-necks eat from here: a wind-bent mountain pine, its crown flat. */
export const mountainPineFeed = (): BufferGeometry => {
  const b = new Builder();
  const needles: RGB = [0.28, 0.42, 0.26];
  // Flat layered pads of needles, like a bonsai.
  for (let p = 0; p < 5; p++) {
    const a = hash2(p, 1, 55) * Math.PI * 2;
    const r = p === 0 ? 0 : 0.22;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const cy = -0.1 + hash2(p, 2, 55) * 0.25;
    const s = 0.28 + hash2(p, 3, 55) * 0.1;
    const m = b.vertex(cx, cy + 0.08, cz, needles, 1.1);
    const ring: number[] = [];
    for (let k = 0; k < 10; k++) {
      const t = (k / 10) * Math.PI * 2;
      ring.push(b.vertex(cx + Math.cos(t) * s, cy - 0.03, cz + Math.sin(t) * s, needles, 0.8));
    }
    const under = b.vertex(cx, cy - 0.07, cz, needles, 0.5);
    for (let k = 0; k < 10; k++) {
      b.tri(m, ring[(k + 1) % 10] ?? 0, ring[k] ?? 0);
      b.tri(under, ring[k] ?? 0, ring[(k + 1) % 10] ?? 0);
    }
  }
  return b.geometry();
};
