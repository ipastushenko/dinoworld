import type { Vector3, BufferGeometry } from 'three';

import { fbm, hash2 } from '@/components/jungle/noise';
import { Builder, lin, type RGB } from '@/components/jungle/plantShapes';

import type { KindDraw } from '../plantField';

import { spruceGeometry } from './taiga';

/** Whitens a shape where it faces up (snow lying on it). */
function snowOnTop(g: BufferGeometry, from: number, to: number): BufferGeometry {
  const n = g.getAttribute('normal');
  const c = g.getAttribute('color');
  const white = lin(0.95);
  for (let i = 0; i < n.count; i++) {
    const up = Math.min(1, Math.max(0, (n.getY(i) - from) / (to - from)));
    c.setXYZ(
      i,
      c.getX(i) + (white - c.getX(i)) * up,
      c.getY(i) + (white - c.getY(i)) * up,
      c.getZ(i) + (lin(0.98) - c.getZ(i)) * up,
    );
  }
  c.needsUpdate = true;
  return g;
}

/** A spruce under snow: the same tiers as the pine forest's, white on top. */
export const snowySpruceGeometry = (tiers: number, sides: number): BufferGeometry =>
  snowOnTop(spruceGeometry(tiers, sides, 2), 0.05, 0.45);

/** Dry grass poking out of the snow: thin pale-gold stalks, a few bent. */
export function dryGrassGeometry(seed: number): BufferGeometry {
  const b = new Builder();
  const low: RGB = [0.58, 0.5, 0.36];
  const high: RGB = [0.86, 0.76, 0.52];
  for (let i = 0; i < 12; i++) {
    const yaw = hash2(seed, i) * Math.PI * 2;
    const h = 0.3 + hash2(seed, i + 3) * 0.4;
    const bend = hash2(seed, i + 6) < 0.3 ? 0.6 : 0.15;
    const ox = (hash2(seed, i + 9) - 0.5) * 0.3;
    const oz = (hash2(seed, i + 12) - 0.5) * 0.3;
    const sx = -Math.sin(yaw) * 0.012;
    const sz = Math.cos(yaw) * 0.012;
    const p0 = b.vertex(ox - sx, 0, oz - sz, low, 0.8);
    const p1 = b.vertex(ox + sx, 0, oz + sz, low, 0.8);
    const p2 = b.vertex(ox + Math.cos(yaw) * bend * h, h, oz + Math.sin(yaw) * bend * h, high, 1.1);
    b.tri(p0, p1, p2);
  }
  return b.geometry();
}

const STONE: RGB = [0.5, 0.52, 0.58];
const SNOW: RGB = [0.95, 0.96, 0.99];

/**
 * A snowy rock in place: a rough lumpy dome or crag, grey on its sides with snow lying thick on
 * everything that faces up. `r` across, `h` high; `sharp` makes it a jagged crag (or a peak).
 */
export function snowyRock(
  b: Builder,
  at: Vector3,
  r: number,
  h: number,
  seed: number,
  sharp = 0.5,
): void {
  const rings = 6;
  const sides = 9;
  const base = b.pos.length / 3;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const lat = (t * Math.PI) / 2;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const n = fbm(Math.cos(a) * 2 + seed, Math.sin(a) * 2 + t * 3, 3, 13);
      const crag = 1 + n * (0.35 + sharp * 0.4);
      const rr = Math.cos(lat) ** (1 + sharp) * r * crag;
      const y = Math.sin(lat) ** (1 - sharp * 0.5) * h * (0.85 + 0.3 * n) - r * 0.08;
      const facing = t > 0.2 ? Math.min(1, (t - 0.2) * 2.2 + n * 0.8) : 0;
      const c: RGB = facing > 0.5 ? SNOW : STONE;
      b.vertex(
        at.x + Math.cos(a) * rr,
        at.y + y,
        at.z + Math.sin(a) * rr,
        c,
        facing > 0.5 ? 1 : 0.7 + 0.2 * t,
      );
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, a + sides, c, c + sides);
    }
  }
}

/** Snowy spruces and dry grass. */
export function snowKinds(): KindDraw[] {
  return [
    {
      name: 'spruce',
      role: 'tall',
      parts: [
        {
          look: { key: 'snow-spruce', wind: 0.08, windHeight: 18 },
          scale: [12, 20, 12],
          steps: [
            { geometry: snowySpruceGeometry(8, 12), far: 110, look: { fadeOut: 15 } },
            {
              geometry: snowySpruceGeometry(5, 8),
              near: 95,
              far: 300,
              look: { fadeIn: 15, fadeOut: 20 },
            },
            { geometry: snowySpruceGeometry(3, 6), near: 280, far: 900, look: { fadeIn: 20 } },
          ],
        },
      ],
    },
    {
      name: 'drygrass',
      role: 'cover',
      parts: [
        {
          look: {
            key: 'snow-drygrass',
            wind: 0.08,
            windHeight: 0.6,
            shrink: true,
            doubleSide: true,
          },
          steps: [{ geometry: dryGrassGeometry(5), far: 90 }],
        },
      ],
    },
  ];
}

/** The tree the long-necks eat from here: a snowy spruce top. */
export const snowFeed = (): BufferGeometry => {
  const g = snowySpruceGeometry(6, 10);
  g.scale(2.4, 2.2, 2.4);
  g.translate(0, -1.1, 0);
  return g;
};

/**
 * A mountain peak in place: a cone with ridges running down from a sharp top, bare grey rock
 * low down and on the steep ridges, snow above the snow line.
 */
export function peak(b: Builder, at: Vector3, r: number, h: number, seed: number): void {
  const rings = 16;
  const sides = 28;
  const base = b.pos.length / 3;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const ridge = Math.abs(Math.sin(a * 3.5 + seed)) ** 3;
      const n = fbm(Math.cos(a) * 3 + seed, t * 4, 3, 17);
      const rr = r * (1 - t) ** 1.15 * (0.8 + 0.3 * ridge + 0.25 * n);
      const y = t * h * (1 + 0.08 * n);
      const snowy = t > 0.32 + 0.18 * n - 0.12 * ridge;
      b.vertex(
        at.x + Math.cos(a) * rr,
        at.y + y,
        at.z + Math.sin(a) * rr,
        snowy ? SNOW : STONE,
        snowy ? 1 : 0.65 + 0.3 * t,
      );
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k;
      const c = base + i * sides + ((k + 1) % sides);
      b.quad(a, a + sides, c, c + sides);
    }
  }
}
